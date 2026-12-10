import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { runAutoReplies } from "@/lib/autoReply";
import { cronAuthorized } from "@/lib/cronAuth";
import { getValidAccessToken } from "@/lib/google/token";
import { fetchReviewDistribution } from "@/lib/google/reviews";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Varredura de segurança (a cada 2h): confere TODOS os perfis com resposta
// automática ligada, mesmo os já vistos no ciclo de 15 min. Garante que
// nenhuma avaliação fique sem resposta se o ciclo frequente tiver pulado
// algum perfil (ex.: muitos perfis, erro momentâneo do Google).
export async function GET(request: Request) {
  if (!cronAuthorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const ranAt = new Date().toISOString();
  // Recuperação pontual (backfill): ?backfillDays=14&positives=1[&dry=1]
  //   - backfillDays/days : quantos dias olhar para trás (ignora a linha de corte)
  //   - positives/positivas=1 : responde só avaliações positivas (4–5★)
  //   - dry=1 : teste a seco (conta quantas seriam respondidas, não posta nada)
  // Sem backfillDays, mantém a varredura completa normal (rede de segurança 2h).
  const sp = new URL(request.url).searchParams;

  // ?counts=1[&loc=<trecho do location_name ou titulo>] : contagem autoritativa
  // do Google (total, respondidas, sem resposta) por perfil. Não posta nada.
  if (sp.get("counts") === "1") {
    const locFilter = (sp.get("loc") ?? "").toLowerCase();
    const { data: list } = await admin
      .from("review_settings")
      .select("user_id, location_name")
      .eq("auto_reply", true)
      .limit(1000);
    const rows = (list as { user_id: string; location_name: string }[]) ?? [];
    const out: Record<string, unknown>[] = [];
    for (const r of rows) {
      const { data: loc } = await admin
        .from("gmb_locations")
        .select("title")
        .eq("location_name", r.location_name)
        .maybeSingle();
      const title = (loc as { title: string | null } | null)?.title ?? null;
      if (locFilter && !r.location_name.toLowerCase().includes(locFilter) && !(title ?? "").toLowerCase().includes(locFilter)) {
        continue;
      }
      try {
        const token = await getValidAccessToken(admin, r.user_id);
        const dist = await fetchReviewDistribution(token, r.location_name);
        out.push({
          title,
          location_name: r.location_name,
          total: dist.total,
          respondidas: dist.total - dist.unanswered,
          sem_resposta: dist.unanswered,
          media: dist.average,
          por_estrela: dist.counts,
        });
      } catch (e) {
        out.push({ title, location_name: r.location_name, erro: e instanceof Error ? e.message : "erro" });
      }
      if (out.length >= 8) break; // evita estourar o tempo
    }
    return NextResponse.json({ ok: true, mode: "counts", profiles: out, ranAt });
  }

  // ?drain=1[&positives=0][&limit=N][&loc=<trecho>] : modo FILA. Varre todo o
  // histórico só das NÃO respondidas e posta um lote por disparo, até zerar o
  // acúmulo antigo. Não mexe na linha de corte nem no ciclo normal; nunca
  // responde avaliação já respondida. positives padrão = 1 (só 4–5★); limit
  // padrão = 15 por disparo; loc filtra por ficha (location_name ou título).
  if (sp.get("drain") === "1") {
    const positivesOnly = sp.get("positives") !== "0";
    const maxReplies = Math.max(1, Math.min(200, Number(sp.get("limit") ?? 15) || 15));
    const locFilter = sp.get("loc") ?? "";
    try {
      const result = await runAutoReplies(admin, { deep: true, positivesOnly, maxReplies, locFilter });
      return NextResponse.json({ ok: true, mode: "drain", positivesOnly, limit: maxReplies, loc: locFilter, sweep: result, ranAt });
    } catch (e) {
      console.error("[cron/review-sweep drain] falha:", e instanceof Error ? e.message : e);
      return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "erro", ranAt }, { status: 500 });
    }
  }

  // ?reviewscheck=1&loc=<trecho> : DIAGNÓSTICO (read-only). Mostra o que o Google
  // realmente devolve de avaliações para a(s) ficha(s): total, quantas vieram na
  // 1ª página, e as 5 mais recentes (createTime/updateTime/respondida). Serve
  // para achar ficha duplicada/antiga ou dado desatualizado. Não posta nada.
  if (sp.get("reviewscheck") === "1") {
    const locFilter = (sp.get("loc") ?? "").toLowerCase();
    const { data: list } = await admin
      .from("gmb_locations")
      .select("user_id, location_name, title")
      .limit(2000);
    const rows = (list as { user_id: string; location_name: string; title: string | null }[] | null) ?? [];
    const match = rows.filter(
      (r) =>
        !locFilter ||
        r.location_name.toLowerCase().includes(locFilter) ||
        (r.title ?? "").toLowerCase().includes(locFilter),
    );
    const out: Record<string, unknown>[] = [];
    for (const r of match.slice(0, 6)) {
      try {
        const token = await getValidAccessToken(admin, r.user_id);
        // placeId + link da ficha conectada (para abrir e comparar com a pública).
        let placeId: string | null = null;
        try {
          const locId = (r.location_name.match(/locations\/[^/]+/) ?? [r.location_name])[0];
          const detRes = await fetch(`https://mybusinessbusinessinformation.googleapis.com/v1/${locId}?readMask=metadata`, { headers: { Authorization: `Bearer ${token}` } });
          const det = (await detRes.json()) as { metadata?: { placeId?: string } };
          placeId = det.metadata?.placeId ?? null;
        } catch { /* ignora */ }
        const url = `https://mybusiness.googleapis.com/v4/${r.location_name}/reviews?pageSize=50&orderBy=updateTime%20desc`;
        const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
        const text = await res.text();
        let total: number | null = null;
        let fetched = 0;
        let recentes: Record<string, unknown>[] = [];
        let ultimaRegraAntiga: number | null = null; // só createTime
        let ultimaRegraNova: number | null = null; // max(createTime, updateTime) = o que o Google exibe
        try {
          const j = JSON.parse(text) as {
            reviews?: { starRating?: string; createTime?: string; updateTime?: string; reviewReply?: { comment?: string }; reviewer?: { displayName?: string } }[];
            totalReviewCount?: number;
          };
          total = j.totalReviewCount ?? null;
          const revs = j.reviews ?? [];
          fetched = revs.length;
          const dias = (ms: number) => Math.floor((Date.now() - ms) / 86400000);
          const createMs = revs.map((rv) => (rv.createTime ? new Date(rv.createTime).getTime() : NaN)).filter((n) => Number.isFinite(n));
          const dispMs = revs
            .map((rv) => Math.max(rv.createTime ? new Date(rv.createTime).getTime() : -Infinity, rv.updateTime ? new Date(rv.updateTime).getTime() : -Infinity))
            .filter((n) => Number.isFinite(n));
          if (createMs.length) ultimaRegraAntiga = Math.min(...createMs.map(dias));
          if (dispMs.length) ultimaRegraNova = Math.min(...dispMs.map(dias));
          recentes = [...revs]
            .sort((a, b) => Math.max(new Date(b.createTime ?? 0).getTime(), new Date(b.updateTime ?? 0).getTime()) - Math.max(new Date(a.createTime ?? 0).getTime(), new Date(a.updateTime ?? 0).getTime()))
            .slice(0, 5)
            .map((rv) => ({
              autor: rv.reviewer?.displayName ?? "?",
              estrelas: rv.starRating,
              criada: rv.createTime,
              atualizada: rv.updateTime,
              respondida: !!rv.reviewReply?.comment,
            }));
        } catch { /* corpo não-JSON (erro do Google) */ }
        out.push({
          ficha: r.title ?? r.location_name,
          location_name: r.location_name,
          http: res.status,
          placeId,
          ver_no_google: placeId ? `https://search.google.com/local/reviews?placeid=${placeId}` : null,
          maps: placeId ? `https://www.google.com/maps/place/?q=place_id:${placeId}` : null,
          total_no_google: total,
          vieram_na_1a_pagina: fetched,
          ultima_avaliacao_dias_REGRA_ANTIGA: ultimaRegraAntiga,
          ultima_avaliacao_dias_REGRA_NOVA: ultimaRegraNova,
          mais_recentes: recentes.length ? recentes : text.slice(0, 200),
        });
      } catch (e) {
        out.push({ ficha: r.title ?? r.location_name, location_name: r.location_name, erro: e instanceof Error ? e.message : "erro" });
      }
    }
    return NextResponse.json({ ok: true, mode: "reviewscheck", loc: locFilter, achou: match.length, perfis: out, ranAt });
  }

  const backfillDays = Math.max(0, Math.min(90, Number(sp.get("backfillDays") ?? sp.get("days") ?? 0) || 0));
  const positivesOnly = sp.get("positives") === "1" || sp.get("positivas") === "1";
  const dryRun = sp.get("dry") === "1";
  // ?limit=N : posta no máximo N respostas neste disparo (lotes). 0 = sem limite.
  const maxReplies = Math.max(0, Math.min(500, Number(sp.get("limit") ?? 0) || 0));
  try {
    const result =
      backfillDays > 0
        ? await runAutoReplies(admin, { backfillDays, positivesOnly, dryRun, maxReplies })
        : await runAutoReplies(admin, { full: true });
    const mode = backfillDays > 0 ? (dryRun ? "backfill-dry" : "backfill") : "sweep";
    return NextResponse.json({ ok: true, mode, backfillDays, positivesOnly, limit: maxReplies, sweep: result, ranAt });
  } catch (e) {
    console.error("[cron/review-sweep] falha:", e instanceof Error ? e.message : e);
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "erro", ranAt }, { status: 500 });
  }
}
