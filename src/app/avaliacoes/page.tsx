import { redirect } from "next/navigation";
import AppHeader from "@/components/AppHeader";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";
import AvaliacoesDashboard, { AvaliacoesEmptyV2 } from "@/components/AvaliacoesDashboard";
import SyncProfilesButton from "@/components/SyncProfilesButton";
import ShellV2 from "@/components/v2/ShellV2";
import { isUiV2, shellProps } from "@/lib/uiV2";

export const metadata = { title: "Avaliações — GMN Profile" };

export default async function AvaliacoesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");

  // Acesso, conexão do Google e locais são independentes → tudo em paralelo.
  const [access, connRes, locsRes] = await Promise.all([
    getAccess(supabase, user.id, user.email, { meta: user.user_metadata }),
    supabase.from("google_connections").select("access_token").maybeSingle(),
    supabase.from("gmb_locations").select("location_name, title").order("title", { ascending: true }),
  ]);
  if (!access.allowed) redirect("/assinar");
  const connected = !!connRes.data?.access_token;
  const locations = (locsRes.data as { location_name: string; title: string | null }[]) ?? [];

  if (isUiV2(access)) {
    return (
      <ShellV2 {...shellProps(access, user)}>
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 10 }}>
          <SyncProfilesButton variant="v2" />
        </div>
        {!connected || locations.length === 0 ? <AvaliacoesEmptyV2 /> : <AvaliacoesDashboard locations={locations} v2 />}
      </ShellV2>
    );
  }

  return (
    <div className="min-h-screen">
      <AppHeader isAgency={access.entitlements.isAgency} isAdmin={access.status === "admin"} trial={access.trial ? { daysLeft: access.daysLeft } : null} />
      <main className="page-enter mx-auto max-w-4xl px-4 py-8">
        <div className="mb-8 flex items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Avaliações com IA</h1>
            <p className="mt-1 text-sm text-muted">
              A IA gera respostas personalizadas para as avaliações do seu Google — citando o
              nome da pessoa e usando as palavras-chave do seu negócio. Você revisa e envia.
              Avaliações negativas vêm só como sugestão, para você aprovar.
            </p>
          </div>
          <SyncProfilesButton variant="legacy" />
        </div>
        {!connected || locations.length === 0 ? (
          <div className="rounded-2xl border border-accent/40 bg-accent/10 p-5 text-sm text-muted">
            Conecte o Google e sincronize seus perfis (na aba <span className="font-medium text-foreground">Agendamentos</span>)
            para responder as avaliações.
          </div>
        ) : (
          <AvaliacoesDashboard locations={locations} />
        )}
      </main>
    </div>
  );
}
