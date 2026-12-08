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

  // Sem localização: testa TODAS as fichas conectadas automaticamente e já
  // escreve o resultado em português (basta abrir o link e mandar o print).
  if (!location) {
    const { data } = await supabase
      .from("gmb_locations")
      .select("location_name, title")
      .eq("user_id", user.id)
      .limit(5);
    const fichas = data ?? [];
    if (fichas.length === 0) {
      return NextResponse.json({ resumo: "Nenhuma ficha do Google está conectada a esta conta. Conecte o Google no sistema primeiro." });
    }
    const resultados = await Promise.all(
      fichas.map(async (f) => diagnose(f.location_name as string, (f.title as string) ?? null, token)),
    );
    return NextResponse.json({
      quantas_fichas: fichas.length,
      resultados,
    });
  }

  const title0 = null;
  const unico = await diagnose(location, title0, token);
  return NextResponse.json(unico);
}

/** Testa uma ficha e devolve um resultado legível em português. */
async function diagnose(location: string, titleHint: string | null, token: string) {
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
  let resultado: string;
  if (!anyV4Fail) {
    resultado = `✅ TUDO CERTO. O Google respondeu fotos (${media.count}), postagens (${posts.count}) e avaliações (${reviews.count}).`;
  } else if (sample?.httpStatus === 403) {
    resultado = "❌ ACESSO NEGADO (403). O projeto no Google Cloud não tem acesso à API de Perfil de Empresa (v4), ou ela não está habilitada. É preciso habilitar/solicitar acesso a essa API no Google Cloud.";
  } else if (sample?.httpStatus === 429) {
    resultado = "⏳ COTA DO GOOGLE ESGOTADA (429). Espere algumas horas e tente de novo, ou peça aumento de cota no Google Cloud.";
  } else if (sample?.httpStatus === 404) {
    resultado = "❌ FICHA NÃO ENCONTRADA (404). Esta ficha conectada não bate com a que você gerencia — provável ficha antiga/duplicada. Reconecte a ficha certa.";
  } else if (sample?.httpStatus === 401) {
    resultado = "🔑 CONEXÃO EXPIROU (401). Reconecte o Google no sistema (desconectar e conectar de novo).";
  } else {
    resultado = `❌ Falha http ${sample?.httpStatus}. Erro do Google: ${sample?.body ?? ""}`;
  }

  return {
    ficha: titleHint ?? title ?? location,
    verificada_no_google: hasVoiceOfMerchant === true ? "sim" : hasVoiceOfMerchant === false ? "não" : "não sei",
    resultado,
    detalhe_tecnico: {
      fotos_http: media.httpStatus,
      postagens_http: posts.httpStatus,
      avaliacoes_http: reviews.httpStatus,
      erro: sample?.body ?? null,
      location_name: location,
    },
  };
}
