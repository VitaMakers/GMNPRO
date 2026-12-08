import { redirect } from "next/navigation";
import AppHeader from "@/components/AppHeader";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";
import DesempenhoDashboard from "@/components/DesempenhoDashboard";
import SyncProfilesButton from "@/components/SyncProfilesButton";
import ShellV2 from "@/components/v2/ShellV2";
import DesempenhoV2 from "@/components/v2/DesempenhoV2";
import { isUiV2, shellProps } from "@/lib/uiV2";

export const metadata = { title: "Desempenho — GMN Profile" };

export default async function DesempenhoPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");

  // Acesso e lista de locais são independentes → busca em paralelo (1 ida em vez de 2).
  const [access, locsRes] = await Promise.all([
    getAccess(supabase, user.id, user.email, { meta: user.user_metadata }),
    supabase.from("gmb_locations").select("location_name, title").order("title", { ascending: true }),
  ]);
  if (!access.allowed) redirect("/assinar");
  const locations = (locsRes.data as { location_name: string; title: string | null }[]) ?? [];

  if (isUiV2(access)) {
    return (
      <ShellV2 {...shellProps(access, user)}>
        {locations.length === 0 ? (
          <>
            <div className="ph">
              <div>
                <h2>Desempenho</h2>
                <p>Resultados dos perfis no Google</p>
              </div>
              <SyncProfilesButton variant="v2" />
            </div>
            <div className="g" style={{ fontSize: 13 }}>
              Conecte o Google e sincronize seus locais (em Agendamentos) para ver o desempenho.
            </div>
          </>
        ) : (
          <>
            <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 10 }}>
              <SyncProfilesButton variant="v2" />
            </div>
            <DesempenhoV2 locations={locations} isAgency={access.entitlements.isAgency} />
          </>
        )}
      </ShellV2>
    );
  }

  return (
    <div className="min-h-screen">
      <AppHeader isAgency={access.entitlements.isAgency} isAdmin={access.status === "admin"} trial={access.trial ? { daysLeft: access.daysLeft } : null} />
      <main className="page-enter mx-auto max-w-6xl px-4 py-8">
        <div className="mb-6 flex items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Desempenho</h1>
            <p className="mt-1 text-sm text-muted">
              Como seu perfil do Google vem crescendo — visualizações, ações e avaliações.
            </p>
          </div>
          <SyncProfilesButton variant="legacy" />
        </div>
        {locations.length === 0 ? (
          <div className="rounded-2xl border border-accent/40 bg-accent/10 p-5 text-sm text-muted">
            Conecte o Google e sincronize seus locais (em Agendamentos) para ver o desempenho.
          </div>
        ) : (
          <DesempenhoDashboard locations={locations} isAgency={access.entitlements.isAgency} />
        )}
      </main>
    </div>
  );
}
