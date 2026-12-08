import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ADMIN_EMAILS } from "@/lib/stripe";
import { getValidAccessToken } from "@/lib/google/token";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const BUSINESS_INFO = "https://mybusinessbusinessinformation.googleapis.com/v1";
const LEGACY_V4 = "https://mybusiness.googleapis.com/v4";

/** Converte accounts/{a}/locations/{l} em locations/{l}. */
function toLocationId(accountLocation: string): string {
  const m = accountLocation.match(/locations\/[^/]+/);
  return m ? m[0] : accountLocation;
}

async function probe(url: string, token: string) {
  try {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    const text = await res.text();
    let count: number | null = null;
    try {
      const j = JSON.parse(text) as Record<string, unknown>;
      for (const k of ["mediaItems", "localPosts", "reviews"]) {
        if (Array.isArray(j[k])) { count = (j[k] as unknown[]).length; break; }
      }
    } catch { /* corpo não-JSON */ }
    return { httpStatus: res.status, ok: res.ok, count, body: text.slice(0, 300) };
  } catch (e) {
    return { httpStatus: 0, ok: false, count: null, body: e instanceof Error ? e.message : String(e) };
  }
}

/**
 * Diagnóstico (SÓ ADMIN) da Análise Completa: por que os blocos de fotos,
 * postagens e avaliações falham. Sem ?location=, lista as fichas conectadas.
 * Com ?location=accounts/.../locations/..., testa cada endpoint do Google e
 * mostra o código HTTP + início do corpo do erro (cota, acesso, verificação).
 */
export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email || !ADMIN_EMAILS.includes(user.email.toLowerCase())) {
    return NextResponse.json({ error: "nao_autorizado" }, { status: 403 });
  }

  let token: string;
  try {
    token = await getValidAccessToken(supabase, user.id);
  } catch (e) {
    return NextResponse.json({ error: "sem_conexao_google", detail: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }

  const location = new URL(request.url).searchParams.get("location");

  // Sem localização: lista as fichas conectadas para o admin escolher.
  if (!location) {
    const { data } = await supabase
      .from("gmb_locations")
      .select("location_name, title")
      .eq("user_id", user.id);
    return NextResponse.json({
      instrucao: "Copie um location_name e chame de novo com ?location=<valor> para testar os blocos.",
      fichas: data ?? [],
    });
  }

  // Detalhes (API nova) — título + verificação.
  const detRes = await probe(`${BUSINESS_INFO}/${toLocationId(location)}?readMask=title,metadata,openInfo`, token);
  let title: string | null = null;
  let hasVoiceOfMerchant: boolean | null = null;
  let openStatus: string | null = null;
  try {
    const d = JSON.parse(detRes.body) as { title?: string; metadata?: { hasVoiceOfMerchant?: boolean }; openInfo?: { status?: string } };
    title = d.title ?? null;
    hasVoiceOfMerchant = d.metadata?.hasVoiceOfMerchant ?? null;
    openStatus = d.openInfo?.status ?? null;
  } catch { /* corpo não-JSON (erro) */ }

  // Blocos v4 (API legada) — os que estavam falhando.
  const [media, posts, reviews] = await Promise.all([
    probe(`${LEGACY_V4}/${location}/media?pageSize=10`, token),
    probe(`${LEGACY_V4}/${location}/localPosts?pageSize=10`, token),
    probe(`${LEGACY_V4}/${location}/reviews?pageSize=10&orderBy=updateTime%20desc`, token),
  ]);

  const anyV4Fail = !media.ok || !posts.ok || !reviews.ok;
  const sample = [media, posts, reviews].find((b) => !b.ok);
  let diagnostico = "OK: os blocos responderam.";
  if (anyV4Fail && sample) {
    if (sample.httpStatus === 429) diagnostico = "LIMITE/COTA do Google (429): a cota da API v4 esgotou. Resolve com o tempo ou pedindo aumento de cota no Google Cloud.";
    else if (sample.httpStatus === 403) diagnostico = "ACESSO NEGADO (403): o projeto do Google Cloud não tem acesso à API v4 (Business Profile) ou ela não está habilitada. Veja o corpo do erro.";
    else if (sample.httpStatus === 404) diagnostico = "NÃO ENCONTRADO (404): esse location_name pode estar errado/ser uma ficha diferente da que você gerencia.";
    else if (sample.httpStatus === 401) diagnostico = "TOKEN inválido (401): a conexão com o Google precisa ser refeita (reconectar o Google no sistema).";
    else diagnostico = `Falha http ${sample.httpStatus}. Veja o corpo do erro abaixo.`;
  }

  return NextResponse.json({
    location,
    title,
    verificado_api: hasVoiceOfMerchant,
    openStatus,
    detalhes_http: detRes.httpStatus,
    blocos: {
      fotos: { http: media.httpStatus, ok: media.ok, qtd: media.count, erro: media.ok ? null : media.body },
      postagens: { http: posts.httpStatus, ok: posts.ok, qtd: posts.count, erro: posts.ok ? null : posts.body },
      avaliacoes: { http: reviews.httpStatus, ok: reviews.ok, qtd: reviews.count, erro: reviews.ok ? null : reviews.body },
    },
    diagnostico,
  });
}
