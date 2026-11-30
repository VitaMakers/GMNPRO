import { redirect } from "next/navigation";
import AppHeader from "@/components/AppHeader";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";
import CategoriaTool from "@/components/CategoriaTool";

export const metadata = { title: "Pesquisar Categoria — GMN Profile" };

export default async function PesquisarCategoriaPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  const access = await getAccess(supabase, user.id, user.email, { meta: user.user_metadata });
  if (!access.allowed) redirect("/assinar");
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
