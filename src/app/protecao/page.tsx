import { redirect } from "next/navigation";
import AppHeader from "@/components/AppHeader";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";
import ProtectionTool from "@/components/ProtectionTool";
import ProtectionV2 from "@/components/v2/ProtectionV2";
import ShellV2 from "@/components/v2/ShellV2";
import { isUiV2, shellProps } from "@/lib/uiV2";

export const metadata = { title: "Proteção do Perfil — GMN Profile" };

export default async function ProtecaoPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");

  const access = await getAccess(supabase, user.id, user.email, { meta: user.user_metadata });
  if (!access.allowed) redirect("/assinar");

  if (isUiV2(access)) {
    return (
      <ShellV2 {...shellProps(access, user)}>
        <ProtectionV2 />
      </ShellV2>
    );
  }

  return (
    <div className="min-h-screen">
      <AppHeader isAgency={access.entitlements.isAgency} isAdmin={access.status === "admin"} trial={access.trial ? { daysLeft: access.daysLeft } : null} />
      <main className="page-enter mx-auto max-w-4xl px-4 py-8">
        <div className="mb-6">
          <h1 className="font-display text-2xl font-bold tracking-tight">Proteção do Perfil</h1>
          <p className="mt-1 text-sm text-muted">
            Qualquer pessoa pode sugerir alterações no seu perfil do Google — e muitas são aprovadas
            sozinhas. A proteção guarda o estado correto, verifica o perfil todo dia e avisa (ou
            reverte) quando algo muda.
          </p>
        </div>
        <ProtectionTool />
      </main>
    </div>
  );
}
