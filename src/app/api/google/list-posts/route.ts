import { NextResponse } from "next/server";
import { friendlyGoogleError } from "@/lib/google/friendlyError";
import { reportAuth } from "@/lib/reportAuth";
import { getValidAccessToken } from "@/lib/google/token";
import { listLocalPosts } from "@/lib/google/business";

export const dynamic = "force-dynamic";

/** Postagens (localPosts) já publicadas no perfil — para o relatório. */
export async function GET(request: Request) {
  const auth = await reportAuth(request);
  if ("error" in auth) return auth.error;
  const { supabase, userId } = auth;

  const { searchParams } = new URL(request.url);
  const location = searchParams.get("location");
  if (!location) return NextResponse.json({ error: "sem_local" }, { status: 400 });

  try {
    const accessToken = await getValidAccessToken(supabase, userId);
    const posts = await listLocalPosts(accessToken, location);
    return NextResponse.json({
      ok: true,
      total: posts.length,
      items: posts.slice(0, 24),
    });
  } catch (e) {
    console.error("[google/list-posts] falha:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: friendlyGoogleError(e) }, { status: 502 });
  }
}
