import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { HomeActivity, HomeData, HomeHealth, HomePost } from "@/components/v2/inicio/types";

export const dynamic = "force-dynamic";

/**
 * Resumo do Início (visual novo) — SOMENTE LEITURA, só tabelas do Supabase
 * (nenhuma chamada ao Google). Usa o cliente da sessão: o RLS garante que a
 * pessoa só enxerga os dados da própria conta (ou da conta da equipe dela,
 * nas tabelas que já liberam leitura para a equipe).
 *
 * - health:   última nota de cada perfil (score_history + audit_snapshots)
 * - posts:    posts da semana atual e dos próximos dias (agendados/publicados/com erro)
 * - activity: posts publicados ou com erro, alterações detectadas pela Proteção,
 *             análises de ranking e mudanças de nota, dos últimos 30 dias
 * - google:   se a conta Google está conectada
 */

const DAY = 24 * 60 * 60 * 1000;

interface PostRow { id: string; location_name: string; summary: string | null; kind: string | null; status: HomePost["status"]; scheduled_at: string; published_at: string | null; error: string | null; updated_at: string | null }
interface ScoreRow { location_name: string; score: number; analyzed_at: string }
interface RankRow { id: string; location_name: string; keyword: string; avg_rank: number | null; top3_pct: number | null; created_at: string }
interface ProtRow { location_name: string; changes: { at?: string; reverted?: boolean; manual?: boolean; fields?: { key: string; label: string }[] }[] | null }

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "nao_autenticado" }, { status: 401 });

  const now = Date.now();
  const since30 = new Date(now - 30 * DAY).toISOString();
  const since8 = new Date(now - 8 * DAY).toISOString();
  const until21 = new Date(now + 21 * DAY).toISOString();

  // Tudo em paralelo; tabela que não existir (migração não rodada) vira lista vazia.
  const [locsR, connR, scoreR, snapR, postsR, actPostsR, rankR, protR] = await Promise.all([
    supabase.from("gmb_locations").select("location_name, title"),
    supabase.from("google_connections").select("google_email, access_token").maybeSingle(),
    supabase.from("score_history").select("location_name, score, analyzed_at").order("analyzed_at", { ascending: false }).limit(600),
    supabase.from("audit_snapshots").select("location_name, score, analyzed_at"),
    supabase.from("scheduled_posts").select("id, location_name, summary, kind, status, scheduled_at, published_at, error, updated_at")
      .gte("scheduled_at", since8).lte("scheduled_at", until21).neq("status", "draft").order("scheduled_at", { ascending: true }).limit(200),
    supabase.from("scheduled_posts").select("id, location_name, summary, kind, status, scheduled_at, published_at, error, updated_at")
      .in("status", ["published", "failed"]).gte("updated_at", since30).order("updated_at", { ascending: false }).limit(40),
    supabase.from("ranking_runs").select("id, location_name, keyword, avg_rank, top3_pct, created_at").gte("created_at", since30).order("created_at", { ascending: false }).limit(20),
    supabase.from("profile_protection").select("location_name, changes"),
  ]);

  const titles = new Map<string, string>();
  for (const l of (locsR.data ?? []) as { location_name: string; title: string | null }[]) titles.set(l.location_name, l.title ?? l.location_name);
  const nome = (loc: string) => titles.get(loc) ?? "Perfil";

  // Saúde: nota mais recente de cada perfil ainda existente na conta.
  const scores = [...((scoreR.data ?? []) as ScoreRow[]), ...((snapR.data ?? []) as ScoreRow[])]
    .filter((s) => typeof s.score === "number" && s.analyzed_at)
    .sort((a, b) => Date.parse(b.analyzed_at) - Date.parse(a.analyzed_at));
  const latest = new Map<string, HomeHealth>();
  const previous = new Map<string, ScoreRow>();
  for (const s of scores) {
    if (!titles.has(s.location_name)) continue;
    const cur = latest.get(s.location_name);
    if (!cur) latest.set(s.location_name, { location_name: s.location_name, score: s.score, analyzed_at: s.analyzed_at });
    else if (!previous.has(s.location_name) && s.analyzed_at.slice(0, 16) !== cur.analyzed_at.slice(0, 16)) previous.set(s.location_name, s);
  }

  const posts: HomePost[] = ((postsR.data ?? []) as PostRow[]).map((p) => ({
    id: p.id,
    location_name: p.location_name,
    perfil: nome(p.location_name),
    resumo: cut((p.summary ?? "").replace(/\s+/g, " ").trim(), 70),
    kind: p.kind ?? "post",
    status: p.status,
    scheduled_at: p.scheduled_at,
  }));

  const activity: HomeActivity[] = [];
  for (const p of (actPostsR.data ?? []) as PostRow[]) {
    const perfil = nome(p.location_name);
    const resumo = cut((p.summary ?? "").replace(/\s+/g, " ").trim(), 60);
    const oQue = p.kind === "media" || p.kind === "photo" ? "Foto" : "Post";
    if (p.status === "published") {
      activity.push({ id: `po-${p.id}`, type: "post_ok", location_name: p.location_name, perfil, titulo: `${oQue} publicado`, texto: `em ${perfil}${resumo ? ` · ${resumo}` : ""}`, at: p.published_at ?? p.updated_at ?? p.scheduled_at, tom: "", href: "/agendamento" });
    } else {
      activity.push({ id: `pe-${p.id}`, type: "post_err", location_name: p.location_name, perfil, titulo: `${oQue} com erro`, texto: `em ${perfil}${resumo ? ` · ${resumo}` : ""}`, detalhe: p.error ? cut(p.error, 90) : undefined, at: p.updated_at ?? p.scheduled_at, tom: "a", href: "/agendamento" });
    }
  }
  for (const r of (protR.data ?? []) as ProtRow[]) {
    const perfil = nome(r.location_name);
    for (const c of Array.isArray(r.changes) ? r.changes.slice(0, 10) : []) {
      if (!c?.at || !(Date.parse(c.at) >= now - 30 * DAY)) continue;
      const campos = (c.fields ?? []).map((f) => f.label).filter(Boolean);
      const lista = campos.length ? cut(campos.join(", ").toLowerCase(), 60) : "dados do perfil";
      activity.push({
        id: `pr-${r.location_name}-${c.at}`, type: "protecao", location_name: r.location_name, perfil,
        titulo: c.manual ? "Proteção:" : "Alteração no perfil:",
        texto: `${lista} de ${perfil}${c.reverted ? " — revertido" : c.manual ? " — atualizado por você" : " — aguardando revisão"}`,
        at: c.at, tom: c.reverted || c.manual ? "" : "a", href: "/protecao",
      });
    }
  }
  for (const r of (rankR.data ?? []) as RankRow[]) {
    const perfil = nome(r.location_name);
    const media = typeof r.avg_rank === "number" || (typeof r.avg_rank === "string" && r.avg_rank !== "") ? Number(r.avg_rank) : null;
    activity.push({
      id: `rk-${r.id}`, type: "ranking", location_name: r.location_name, perfil,
      titulo: "Análise de ranking",
      texto: `de ${perfil} em “${cut(r.keyword, 40)}”${media !== null && Number.isFinite(media) ? `: posição média ${media.toFixed(1).replace(".", ",")}` : ": fora do top 20"}`,
      detalhe: typeof r.top3_pct === "number" ? `${r.top3_pct}% dos pontos no top 3` : undefined,
      at: r.created_at, tom: media !== null && media <= 3 ? "p" : "", href: "/ranking",
    });
  }
  for (const h of latest.values()) {
    if (!(Date.parse(h.analyzed_at) >= now - 30 * DAY)) continue;
    const perfil = nome(h.location_name);
    const prev = previous.get(h.location_name);
    if (prev && prev.score !== h.score) {
      const subiu = h.score > prev.score;
      activity.push({ id: `nt-${h.location_name}-${h.analyzed_at}`, type: "nota", location_name: h.location_name, perfil, titulo: perfil, texto: `${subiu ? "subiu" : "caiu"} de ${prev.score} para ${h.score} na saúde do perfil`, at: h.analyzed_at, tom: subiu ? "p" : "a", href: "/checklist" });
    } else {
      activity.push({ id: `nt-${h.location_name}-${h.analyzed_at}`, type: "nota", location_name: h.location_name, perfil, titulo: "Análise completa", texto: `de ${perfil}: saúde ${h.score}`, at: h.analyzed_at, tom: "", href: "/checklist" });
    }
  }
  activity.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

  const conn = connR.data as { google_email?: string | null; access_token?: string | null } | null;
  const body: HomeData = {
    health: [...latest.values()],
    posts,
    activity: activity.slice(0, 40),
    google: { connected: !!conn?.access_token, email: conn?.google_email ?? null },
  };
  return NextResponse.json(body);
}
