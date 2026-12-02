import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Visão da carteira (visual novo) — SOMENTE LEITURA e só de tabelas do Supabase
 * (nenhuma chamada ao Google aqui). Para o usuário logado devolve, por perfil:
 * nota da última Análise Completa, histórico de notas, postagens agendadas /
 * publicadas / com falha, últimas análises de ranking e alterações detectadas
 * pela Proteção do Perfil.
 *
 * Usa o cliente da sessão (RLS) e ainda restringe cada consulta aos perfis que
 * o usuário enxerga em `gmb_locations`. Tabela ausente ou erro de leitura em um
 * bloco → aquele bloco volta vazio (os demais seguem).
 */

interface LocRow { location_name: string; title: string | null; photo_url?: string | null }
interface SnapRow { location_name: string; score: number | null; fraco: number | null; razoavel: number | null; bom: number | null; analyzed_at: string | null }
interface ScoreRow { location_name: string; score: number; analyzed_at: string }
interface PostRow {
  id: string;
  location_name: string;
  kind: string | null;
  topic: string | null;
  summary: string | null;
  event_title: string | null;
  scheduled_at: string;
  status: string;
  published_at: string | null;
  error: string | null;
}
interface RankRow {
  location_name: string;
  keyword: string;
  grid_size: number;
  avg_rank: number | string | null;
  top3_pct: number | null;
  top10_pct: number | null;
  created_at: string;
}
interface ProtRow {
  location_name: string;
  enabled: boolean | null;
  auto_revert: boolean | null;
  last_checked: string | null;
  changes: unknown;
}

function clip(s: string | null | undefined, n = 90): string {
  const t = (s ?? "").replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
}

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "nao_autenticado" }, { status: 401 });

  // Perfis que o usuário enxerga (mesma leitura da tela de Desempenho).
  let locs: LocRow[] = [];
  {
    const withPhoto = await supabase.from("gmb_locations").select("location_name, title, photo_url").order("title", { ascending: true });
    if (withPhoto.error) {
      const base = await supabase.from("gmb_locations").select("location_name, title").order("title", { ascending: true });
      locs = (base.data as LocRow[] | null) ?? [];
    } else {
      locs = (withPhoto.data as LocRow[] | null) ?? [];
    }
  }
  const names = locs.map((l) => l.location_name);
  if (names.length === 0) {
    return NextResponse.json({ ok: true, profiles: [], scores: [], posts: { upcoming: [], recent: [], failed: [], published: {} }, ranking: [], protection: [] });
  }

  const nowIso = new Date().toISOString();
  const since = new Date(Date.now() - 400 * 86400000).toISOString();

  const [snapsRes, scoresRes, upcomingRes, pastRes, rankRes, protRes] = await Promise.all([
    supabase.from("audit_snapshots").select("location_name, score, fraco, razoavel, bom, analyzed_at").in("location_name", names),
    supabase.from("score_history").select("location_name, score, analyzed_at").in("location_name", names).order("analyzed_at", { ascending: false }).limit(400),
    supabase
      .from("scheduled_posts")
      .select("id, location_name, kind, topic, summary, event_title, scheduled_at, status, published_at, error")
      .in("location_name", names)
      .eq("status", "scheduled")
      .gte("scheduled_at", nowIso)
      .order("scheduled_at", { ascending: true })
      .limit(12),
    supabase
      .from("scheduled_posts")
      .select("id, location_name, kind, topic, summary, event_title, scheduled_at, status, published_at, error")
      .in("location_name", names)
      .in("status", ["published", "failed"])
      .gte("scheduled_at", since)
      .order("scheduled_at", { ascending: false })
      .limit(600),
    supabase
      .from("ranking_runs")
      .select("location_name, keyword, grid_size, avg_rank, top3_pct, top10_pct, created_at")
      .in("location_name", names)
      .order("created_at", { ascending: false })
      .limit(300),
    supabase.from("profile_protection").select("location_name, enabled, auto_revert, last_checked, changes").in("location_name", names),
  ]);

  const snaps = new Map<string, SnapRow>(((snapsRes.data as SnapRow[] | null) ?? []).map((s) => [s.location_name, s]));
  const scores = ((scoresRes.data as ScoreRow[] | null) ?? []).map((s) => ({ location_name: s.location_name, score: s.score, analyzed_at: s.analyzed_at }));

  const profiles = locs.map((l) => {
    const s = snaps.get(l.location_name);
    return {
      location_name: l.location_name,
      title: l.title,
      photoUrl: l.photo_url && l.photo_url.length > 0 ? l.photo_url : null,
      score: s?.score ?? null,
      bom: s?.bom ?? 0,
      razoavel: s?.razoavel ?? 0,
      fraco: s?.fraco ?? 0,
      analyzed_at: s?.analyzed_at ?? null,
    };
  });

  const slim = (p: PostRow) => ({
    id: p.id,
    location_name: p.location_name,
    kind: p.kind ?? "post",
    topic: p.topic ?? "STANDARD",
    summary: clip(p.event_title || p.summary),
    scheduled_at: p.scheduled_at,
    published_at: p.published_at,
  });
  const upcoming = ((upcomingRes.data as PostRow[] | null) ?? []).map(slim);
  const past = (pastRes.data as PostRow[] | null) ?? [];
  // Publicados por perfil (contagem) + datas, para o "efeito dos posts" e a atividade.
  const published: Record<string, { count: number; last: string | null; dates: string[] }> = {};
  for (const p of past) {
    if (p.status !== "published") continue;
    const when = p.published_at ?? p.scheduled_at;
    const e = (published[p.location_name] ??= { count: 0, last: null, dates: [] });
    e.count += 1;
    if (!e.last || when > e.last) e.last = when;
    if (e.dates.length < 120) e.dates.push(when);
  }
  const recent = past.filter((p) => p.status === "published").slice(0, 12).map(slim);
  const failed = past
    .filter((p) => p.status === "failed")
    .slice(0, 8)
    .map((p) => ({ ...slim(p), error: clip(p.error, 120) }));

  const ranking = ((rankRes.data as RankRow[] | null) ?? []).map((r) => ({
    location_name: r.location_name,
    keyword: r.keyword,
    grid_size: r.grid_size,
    avg_rank: r.avg_rank == null ? null : Number(r.avg_rank),
    top3_pct: r.top3_pct,
    top10_pct: r.top10_pct,
    created_at: r.created_at,
  }));

  const protection = ((protRes.data as ProtRow[] | null) ?? []).map((r) => {
    const raw = Array.isArray(r.changes) ? (r.changes as { at?: unknown; reverted?: unknown; manual?: unknown; fields?: unknown }[]) : [];
    return {
      location_name: r.location_name,
      enabled: !!r.enabled,
      auto_revert: !!r.auto_revert,
      last_checked: r.last_checked,
      changes: raw.slice(0, 5).map((c) => ({
        at: typeof c.at === "string" ? c.at : "",
        reverted: !!c.reverted,
        manual: !!c.manual,
        fields: Array.isArray(c.fields)
          ? (c.fields as { label?: unknown }[]).map((f) => (typeof f?.label === "string" ? f.label : "")).filter(Boolean)
          : [],
      })),
    };
  });

  return NextResponse.json({ ok: true, profiles, scores, posts: { upcoming, recent, failed, published }, ranking, protection });
}
