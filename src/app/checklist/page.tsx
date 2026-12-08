import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AppHeader from "@/components/AppHeader";
import SiteFooter from "@/components/SiteFooter";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";
import ChecklistTool from "@/components/ChecklistTool";
import SyncProfilesButton from "@/components/SyncProfilesButton";
import DescriptionTool from "@/components/DescriptionTool";
import CtaSection from "@/components/CtaSection";
import Faq from "@/components/Faq";
import ShellV2, { ProfileChip } from "@/components/v2/ShellV2";
import { PageHead } from "@/components/v2/ui";
import ChecklistFaqV2 from "@/components/v2/ChecklistFaqV2";
import { isUiV2, shellProps } from "@/lib/uiV2";

export const metadata: Metadata = {
  title: "Análise Completa do Google Meu Negócio — GMN Profile",
  description:
    "Análise completa e automática do seu perfil do Google Meu Negócio: nota de 0 a 100, mapa de locais, card detalhado e as prioridades do que melhorar.",
};

const faq = [
  {
    q: "Como funciona a análise automática?",
    a: "Escolha um perfil conectado e o sistema lê o seu Google Meu Negócio (informações, fotos, postagens e avaliações) e marca sozinho os itens que já estão feitos, com a nota e o que falta.",
  },
  {
    q: "Como a nota é calculada?",
    a: "Cada item tem um peso conforme o impacto no ranqueamento local. A nota é a soma dos itens concluídos em relação ao total.",
  },
  {
    q: "Todos os itens são automáticos?",
    a: "A maioria sim. Alguns dependem de hábito (como pedir avaliações) ou não são expostos pela API do Google e continuam manuais — estão sem o selo ⚡ auto.",
  },
  {
    q: "O que fazer depois?",
    a: "Comece pela lista 'O que falta para concluir' — são os itens de maior impacto que ainda faltam no seu perfil.",
  },
];

export default async function ChecklistPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");

  // Acesso, conexão e locais são independentes → tudo em paralelo.
  const [access, connRes, withCoords] = await Promise.all([
    getAccess(supabase, user.id, user.email, { meta: user.user_metadata }),
    supabase.from("google_connections").select("access_token").maybeSingle(),
    supabase.from("gmb_locations").select("location_name, title, lat, lng").order("title", { ascending: true }),
  ]);
  if (!access.allowed) redirect("/assinar");
  const connected = !!connRes.data?.access_token;

  // Tenta trazer coordenadas (migração 0016); cai para o básico se a coluna não existir.
  let locations: { location_name: string; title: string | null; lat?: number | null; lng?: number | null }[] = [];
  if (withCoords.error) {
    const base = await supabase
      .from("gmb_locations")
      .select("location_name, title")
      .order("title", { ascending: true });
    locations = (base.data as typeof locations) ?? [];
  } else {
    locations = (withCoords.data as typeof locations) ?? [];
  }

  if (isUiV2(access)) {
    return (
      <ShellV2 {...shellProps(access, user)}>
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 10 }}>
          <SyncProfilesButton variant="v2" />
        </div>
        <PageHead
          title="Análise Completa"
          titleExtra={connected && locations.length > 0 ? <ProfileChip /> : null}
          sub="O sistema lê o perfil do Google em tempo real, dá a nota de 0 a 100, mostra o mapa de locais e o que falta para concluir a otimização."
        />
        <ChecklistTool locations={locations} connected={connected} v2 />
        {connected && locations.length > 0 && <DescriptionTool locations={locations} v2 />}
        <ChecklistFaqV2 items={faq.map((f) => ({ q: f.q, a: f.a.replace(" ⚡ auto", " “auto”") }))} />
      </ShellV2>
    );
  }

  return (
    <div className="min-h-screen">
      <AppHeader isAgency={access.entitlements.isAgency} isAdmin={access.status === "admin"} trial={access.trial ? { daysLeft: access.daysLeft } : null} />
      <main className="page-enter mx-auto max-w-6xl px-4 py-8">
        <div className="mb-8 flex items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">
              Análise Completa
            </h1>
            <p className="mt-1 text-sm text-muted">
              O sistema lê o seu perfil do Google em tempo real, dá a nota de 0 a 100, mostra o
              mapa de locais e o que falta para concluir a otimização — sem extensão do Chrome.
            </p>
          </div>
          <SyncProfilesButton variant="legacy" />
        </div>
        <ChecklistTool locations={locations} connected={connected} />
        {connected && locations.length > 0 && (
          <div className="mt-8">
            <DescriptionTool locations={locations} />
          </div>
        )}
        <CtaSection />
        <Faq items={faq} />
      </main>
      <SiteFooter />
    </div>
  );
}
