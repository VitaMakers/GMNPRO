import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { runAutoReplies } from "@/lib/autoReply";
import { cronAuthorized } from "@/lib/cronAuth";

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
