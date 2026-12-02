import { redirect } from "next/navigation";
import AppHeader from "@/components/AppHeader";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";
import PropostaTool from "@/components/PropostaTool";
import ShellV2 from "@/components/v2/ShellV2";
import PropostaV2 from "@/components/v2/PropostaV2";
import { isUiV2, shellProps } from "@/lib/uiV2";

export const metadata = { title: "Criar Propostas — GMN Profile" };

export default async function PropostasPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  const access = await getAccess(supabase, user.id, user.email, { meta: user.user_metadata });
  if (!access.allowed) redirect("/assinar");

  const { data: branding } = await supabase.from("agency_branding").select("name, logo_url, color, phone, site").eq("user_id", user.id).maybeSingle();

  if (isUiV2(access)) {
    return (
      <ShellV2 {...shellProps(access, user)}>
        <PropostaV2 branding={(branding as { name: string | null; logo_url: string | null; color: string | null; phone: string | null; site: string | null } | null) ?? { name: null, logo_url: null, color: null, phone: null, site: null }} />
      </ShellV2>
    );
  }

  return (
    <div className="min-h-screen">
      <AppHeader isAgency={access.entitlements.isAgency} isAdmin={access.status === "admin"} trial={access.trial ? { daysLeft: access.daysLeft } : null} />
      <main className="page-enter mx-auto max-w-5xl px-4 py-8">
        <div className="mb-6">
          <h1 className="font-display text-2xl font-bold tracking-tight">Criar Propostas</h1>
          <p className="mt-1 text-sm text-muted">Monte uma proposta comercial profissional com a sua marca e baixe em PDF para enviar ao cliente.</p>
        </div>
        <PropostaTool branding={(branding as { name: string | null; logo_url: string | null; color: string | null; phone: string | null; site: string | null } | null) ?? { name: null, logo_url: null, color: null, phone: null, site: null }} />
      </main>
    </div>
  );
}
