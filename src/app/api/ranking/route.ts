import { NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { reportAuth } from "@/lib/reportAuth";
import { getAccess } from "@/lib/access";
import { getValidAccessToken } from "@/lib/google/token";
import { dataForSeoConfigured } from "@/lib/dataforseo";
import { gridCredits, GRID_SIZES } from "@/lib/geogrid";
import { executeRanking, isPlaceLocation } from "@/lib/rankingRun";
import { monthUsage } from "@/lib/rankingUsage";
import { getCredits, spendCredits, refundCredits } from "@/lib/credits";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Histórico de análises do perfil. */
export async function GET(request: Request) {
  const auth = await reportAuth(request);
  if ("error" in auth) return auth.error;
  const { supabase, userId } = auth;

  const { searchParams } = new URL(request.url);
  const location = searchParams.get("location");
  if (!location) return NextResponse.json({ error: "sem_local" }, { status: 400 });

  const { data, error } = await supabase
    .from("ranking_runs")
    .select("id, keyword, grid_size, spacing_km, center_lat, center_lng, points, avg_rank, top3_pct, top10_pct, credits_used, created_at")
    .eq("user_id", userId)
    .eq("location_name", location)
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) return NextResponse.json({ runs: [] });
  return NextResponse.json({ runs: data ?? [] });
}

/** Roda uma análise de geo-grid. */
export async function POST(request: Request) {
  const supabase = await createClient();
  // Créditos ficam em subscriptions, agora só-leitura para o usuário (0034).
  // O débito/recarga passa pelo service_role, sempre escopado a user.id.
  const adminDb = createAdminClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "nao_autenticado" }, { status: 401 });

  const access = await getAccess(supabase, user.id, user.email);
  if (!access.allowed) return NextResponse.json({ error: "sem_acesso" }, { status: 403 });
  if (!access.entitlements.geoGrid) {
    return NextResponse.json({ error: "recurso_de_agencia", detail: "Disponível nos planos Agência." }, { status: 403 });
  }
  if (!dataForSeoConfigured()) {
    return NextResponse.json(
      { error: "not_configured", detail: "DATAFORSEO_LOGIN / DATAFORSEO_PASSWORD não configurados." },
      { status: 503 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    location?: string;
    keyword?: string;
    grid?: number;
    spacingKm?: number;
  };
  const location = body.location?.trim();
  const keyword = body.keyword?.trim();
  const grid = Number(body.grid ?? 7);
  const spacingKm = Math.min(10, Math.max(0.25, Number(body.spacingKm ?? 1)));
  if (!location || !keyword) return NextResponse.json({ error: "dados_incompletos" }, { status: 400 });
  if (!(GRID_SIZES as readonly number[]).includes(grid)) {
    return NextResponse.json({ error: "grade_invalida" }, { status: 400 });
  }

  const need = gridCredits(grid);

  // Teto mensal por perfil (opcional): protege o saldo da agência.
  try {
    const { data: loc } = await supabase.from("gmb_locations").select("credit_cap").eq("user_id", user.id).eq("location_name", location).maybeSingle();
    const cap = (loc as { credit_cap?: number | null } | null)?.credit_cap;
    if (typeof cap === "number" && cap > 0) {
      const used = await monthUsage(supabase, user.id, location);
      if (used + need > cap) {
        return NextResponse.json({ error: "limite_do_perfil", detail: `Este perfil tem limite de ${cap} créditos/mês. Já usou ${used}.` }, { status: 402 });
      }
    }
  } catch { /* coluna ausente: ignora */ }

  const credits = await getCredits(adminDb, user.id, access);
  if (credits < need) {
    return NextResponse.json(
      { error: "sem_creditos", detail: `Esta grade usa ${need} créditos; você tem ${credits}.`, credits },
      { status: 402 },
    );
  }

  // Cobra ANTES de rodar (débito atômico) e estorna se a análise falhar.
  if (!(await spendCredits(adminDb, user.id, need))) {
    return NextResponse.json(
      { error: "sem_creditos", detail: `Esta grade usa ${need} créditos e seu saldo não é suficiente.`, credits },
      { status: 402 },
    );
  }
  try {
    // Empresa de terceiros (place:<id>) não usa a conexão com o Google do usuário.
    const token = isPlaceLocation(location) ? null : await getValidAccessToken(supabase, user.id);
    const run = await executeRanking(supabase, user.id, token, { location, keyword, grid, spacingKm });
    const remaining = Math.max(0, credits - need);

    return NextResponse.json({ ok: true, run, credits: remaining, title: run.title });
  } catch (e) {
    await refundCredits(adminDb, user.id, need);
    const msg = e instanceof Error ? e.message : "erro ao analisar";
    if (msg === "sem_coordenadas") {
      return NextResponse.json({ error: "sem_coordenadas", detail: "Não foi possível localizar esta empresa no mapa. Tente buscar de novo pelo nome com a cidade." }, { status: 422 });
    }
    // Loga o erro técnico real no servidor, mas nunca mostra o detalhe cru do
    // provedor para o cliente. Créditos já estornados acima.
    console.error("[ranking] falha na analise DataForSEO:", msg);
    const semSaldo = /\b402\b|40200|payment required|insufficient|balance/i.test(msg);
    const detail = semSaldo
      ? "A análise de ranking está temporariamente indisponível. Tente novamente em alguns minutos. Nenhum crédito foi cobrado."
      : "Não foi possível concluir a análise agora. Tente novamente em instantes. Nenhum crédito foi cobrado.";
    return NextResponse.json({ error: "falha", detail, credits }, { status: 502 });
  }
}
