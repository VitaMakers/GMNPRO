import { redirect } from "next/navigation";
import AppHeader from "@/components/AppHeader";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";
import CardsTool from "@/components/CardsTool";
import ShellV2, { ProfileChip } from "@/components/v2/ShellV2";
import { PageHead } from "@/components/v2/ui";
import { isUiV2, shellProps } from "@/lib/uiV2";

export const metadata = { title: "Cards de Avaliação — GMN Profile" };

export default async function CardsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  const access = await getAccess(supabase, user.id, user.email, { meta: user.user_metadata });
  if (!access.allowed) redirect("/assinar");

  const { data: locs } = await supabase.from("gmb_locations").select("location_name, title").order("title");
  if (isUiV2(access)) {
    return (
      <ShellV2 {...shellProps(access, user)}>
        <PageHead
          title="Cards de Avaliação"
          titleExtra={<ProfileChip />}
          sub="Cartão com QR Code para o cliente avaliar o perfil no Google. Imprima para o balcão ou envie no WhatsApp."
        />
        <CardsTool locations={(locs as { location_name: string; title: string | null }[]) ?? []} v2 />
      </ShellV2>
    );
  }

  return (
    <div className="min-h-screen">
      <AppHeader isAgency={access.entitlements.isAgency} isAdmin={access.status === "admin"} trial={access.trial ? { daysLeft: access.daysLeft } : null} />
      <main className="page-enter mx-auto max-w-5xl px-4 py-8">
        <div className="mb-6">
          <h1 className="font-display text-2xl font-bold tracking-tight">Cards de Avaliação</h1>
          <p className="mt-1 text-sm text-muted">Gere um cartão com QR Code para o cliente avaliar o seu perfil no Google. Imprima para o balcão ou envie no WhatsApp.</p>
        </div>
        <CardsTool locations={(locs as { location_name: string; title: string | null }[]) ?? []} />
      </main>
    </div>
  );
}
