import { redirect } from "next/navigation";
import AppHeader from "@/components/AppHeader";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";
import CategoriaTool from "@/components/CategoriaTool";
import CategoriaV2, { type ProfileCats } from "@/components/v2/CategoriaV2";
import ShellV2 from "@/components/v2/ShellV2";
import { isUiV2, shellProps } from "@/lib/uiV2";

export const metadata = { title: "Pesquisar Categoria — GMN Profile" };

export default async function PesquisarCategoriaPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  const access = await getAccess(supabase, user.id, user.email, { meta: user.user_metadata });
  if (!access.allowed) redirect("/assinar");
  if (isUiV2(access)) {
    // Categorias atuais de cada perfil, lidas da última Análise Completa (sem chamar o Google de novo).
    const profileCats: Record<string, ProfileCats> = {};
    const snaps = await supabase.from("audit_snapshots").select("location_name, profile, analyzed_at").eq("user_id", user.id);
    for (const r of (snaps.data ?? []) as { location_name: string; profile: unknown; analyzed_at: string | null }[]) {
      const p = (r.profile ?? {}) as { category?: unknown; secondaryCategories?: unknown };
      profileCats[r.location_name] = {
        category: typeof p.category === "string" ? p.category : "",
        secondary: Array.isArray(p.secondaryCategories) ? p.secondaryCategories.filter((c): c is string => typeof c === "string") : [],
        analyzedAt: r.analyzed_at ?? null,
      };
    }
    return (
      <ShellV2 {...shellProps(access, user)}>
        <CategoriaV2 profileCats={profileCats} />
      </ShellV2>
    );
  }

  return (
    <div className="min-h-screen">
      <AppHeader isAgency={access.entitlements.isAgency} isAdmin={access.status === "admin"} trial={access.trial ? { daysLeft: access.daysLeft } : null} />
      <main className="page-enter mx-auto max-w-4xl px-4 py-8">
        <div className="mb-6 text-center">
          <h1 className="font-display text-2xl font-bold tracking-tight">Pesquisar Categoria</h1>
          <p className="mx-auto mt-1 max-w-lg text-sm text-muted">Encontre a categoria oficial do Google para cada tipo de negócio. A categoria certa é um dos fatores de maior peso para aparecer nas buscas.</p>
        </div>
        <CategoriaTool />
      </main>
    </div>
  );
}
