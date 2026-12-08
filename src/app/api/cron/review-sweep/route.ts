import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { runAutoReplies } from "@/lib/autoReply";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

// Varredura de segurança (a cada 2h): confere TODOS os perfis com resposta
// automática ligada, mesmo os já vistos no ciclo de 15 min. Garante que
// nenhuma avaliação fique sem resposta se o ciclo frequente tiver pulado
// algum perfil (ex.: muitos perfis, erro momentâneo do Google).
export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const ranAt = new Date().toISOString();
  try {
    const result = await runAutoReplies(admin, { full: true });
    return NextResponse.json({ ok: true, sweep: result, ranAt });
  } catch (e) {
    console.error("[cron/review-sweep] falha:", e instanceof Error ? e.message : e);
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "erro", ranAt }, { status: 500 });
  }
}
