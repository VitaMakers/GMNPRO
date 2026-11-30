import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";
import { getValidAccessToken } from "@/lib/google/token";
import { getReviewLink } from "@/lib/google/business";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "nao_autenticado" }, { status: 401 });
  const access = await getAccess(supabase, user.id, user.email, { meta: user.user_metadata });
  if (!access.allowed) return NextResponse.json({ error: "sem_acesso" }, { status: 403 });

  const location = new URL(request.url).searchParams.get("location");
  if (!location) return NextResponse.json({ error: "sem_local" }, { status: 400 });
  try {
    const token = await getValidAccessToken(supabase, user.id);
    const link = await getReviewLink(token, location);
    return NextResponse.json({ link });
  } catch {
    return NextResponse.json({ link: null });
  }
}
