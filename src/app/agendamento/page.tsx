import { redirect } from "next/navigation";
import AppHeader from "@/components/AppHeader";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";
import AgendamentoDashboard from "@/components/AgendamentoDashboard";
import ShellV2 from "@/components/v2/ShellV2";
import { isUiV2, shellProps } from "@/lib/uiV2";
import { hasFeature } from "@/lib/features";

export const metadata = {
  title: "Agendamento de Postagens — GMN Profile",
};

export default async function AgendamentoPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/entrar");

  // Acesso e conexão do Google são independentes → busca em paralelo.
  const [access, connRes] = await Promise.all([
    getAccess(supabase, user.id, user.email, { meta: user.user_metadata }),
    supabase.from("google_connections").select("google_email, access_token").maybeSingle(),
  ]);
  if (!access.allowed) redirect("/assinar");
  const connection = connRes.data;
  const connected = !!connection?.access_token;

  if (isUiV2(access)) {
    return (
      <ShellV2 {...shellProps(access, user)}>
        <AgendamentoDashboard userEmail={user.email ?? ""} googleEmail={connection?.google_email ?? null} connected={connected} v2 iaPosts={hasFeature(user.email, "ia_posts")} />
      </ShellV2>
    );
  }

  return (
    <div className="min-h-screen">
      <AppHeader isAgency={access.entitlements.isAgency} isAdmin={access.status === "admin"} trial={access.trial ? { daysLeft: access.daysLeft } : null} />
      <main className="page-enter mx-auto max-w-5xl px-4 py-8">
        <div className="mb-8 flex items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Agendamento de Postagens</h1>
            <p className="mt-1 text-sm text-muted">
              Monte suas postagens, programe a data e deixe a publicação automática
              cuidar do resto.
            </p>
          </div>
        </div>
        <AgendamentoDashboard
          userEmail={user.email ?? ""}
          googleEmail={connection?.google_email ?? null}
          connected={connected}
        />
      </main>
    </div>
  );
}
