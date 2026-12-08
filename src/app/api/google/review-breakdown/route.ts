import { NextResponse } from "next/server";
import { friendlyGoogleError } from "@/lib/google/friendlyError";
import { reportAuth } from "@/lib/reportAuth";
import { getValidAccessToken } from "@/lib/google/token";
import { fetchReviewDistribution } from "@/lib/google/reviews";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Distribuição por estrela (5★/4★/3★/2★/1★) do perfil conectado — para a aba
 * de Avaliações. Pagina todas as avaliações e conta por nota (o Google não
 * expõe o histograma pronto). Carregado sob demanda quando a aba abre.
 */
export async function GET(request: Request) {
  const auth = await reportAuth(request);
  if ("error" in auth) return auth.error;
  const { supabase, userId } = auth;

  const location = new URL(request.url).searchParams.get("location");
  if (!location) return NextResponse.json({ error: "sem_local" }, { status: 400 });

  try {
    const token = await getValidAccessToken(supabase, userId);
    const dist = await fetchReviewDistribution(token, location);
    return NextResponse.json({ ok: true, ...dist });
  } catch (e) {
    console.error("[google/review-breakdown] falha:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: friendlyGoogleError(e) }, { status: 502 });
  }
}
