import { NextResponse } from "next/server";
import { friendlyGoogleError } from "@/lib/google/friendlyError";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";
import { getValidAccessToken } from "@/lib/google/token";
import { searchCategories } from "@/lib/google/categories";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "nao_autenticado" }, { status: 401 });
  const access = await getAccess(supabase, user.id, user.email, { meta: user.user_metadata });
  if (!access.allowed) return NextResponse.json({ error: "sem_acesso" }, { status: 403 });

  const q = new URL(request.url).searchParams.get("q") ?? "";
  if (q.trim().length < 2) return NextResponse.json({ categories: [] });
  try {
    const token = await getValidAccessToken(supabase, user.id);
    const categories = await searchCategories(token, q);
    return NextResponse.json({ categories });
  } catch (e) {
    console.error("[categorias] falha:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "falhou", detail: friendlyGoogleError(e) }, { status: 502 });
  }
}
