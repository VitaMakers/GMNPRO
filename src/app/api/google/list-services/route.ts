import { NextResponse } from "next/server";
import { friendlyGoogleError } from "@/lib/google/friendlyError";
import { reportAuth } from "@/lib/reportAuth";
import { getValidAccessToken } from "@/lib/google/token";
import { getServiceItems } from "@/lib/google/business";

export const dynamic = "force-dynamic";

/** Serviços do perfil (serviceItems) — para o relatório. */
export async function GET(request: Request) {
  const auth = await reportAuth(request);
  if ("error" in auth) return auth.error;
  const { supabase, userId } = auth;

  const { searchParams } = new URL(request.url);
  const location = searchParams.get("location");
  if (!location) return NextResponse.json({ error: "sem_local" }, { status: 400 });

  try {
    const accessToken = await getValidAccessToken(supabase, userId);
    const services = await getServiceItems(accessToken, location);
    return NextResponse.json({ ok: true, total: services.length, items: services });
  } catch (e) {
    console.error("[google/list-services] falha:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: friendlyGoogleError(e) }, { status: 502 });
  }
}
