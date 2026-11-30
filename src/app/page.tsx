import Link from "next/link";
import MarketingHeader from "@/components/MarketingHeader";
import SiteFooter from "@/components/SiteFooter";
import CtaSection from "@/components/CtaSection";
import { BenefitsGrid } from "@/components/Showcase";
import HeroShowcase from "@/components/landing/HeroShowcase";
import { GoogleApiBadge } from "@/components/GoogleBadge";
import SocialProof from "@/components/landing/SocialProof";
import MockProfiles from "@/components/landing/MockProfiles";
import MockReviewAI from "@/components/landing/MockReviewAI";
import MockPerformance from "@/components/landing/MockPerformance";
import MockProtection from "@/components/landing/MockProtection";
import Highlights from "@/components/landing/Highlights";
import Faq from "@/components/landing/Faq";
import ClosingCta from "@/components/landing/ClosingCta";
import FeatureList from "@/components/landing/FeatureList";
import Clients from "@/components/landing/Clients";

// Principais funções da plataforma, em pílulas com ícone (hero).
const FUNCS: { label: string; icon: React.ReactNode }[] = [
  { label: "Prospectar", icon: (<><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></>) },
  { label: "Vender", icon: (<><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z" /><circle cx="7" cy="7" r="1.3" /></>) },
  { label: "Gerenciar", icon: (<><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /></>) },
  { label: "Analisar", icon: (<><path d="M3 3v18h18" /><path d="M7 15l3-3 3 2 4-5" /></>) },
  { label: "Agendar posts", icon: (<><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>) },
  { label: "Responder avaliações automáticas", icon: (<><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.2A8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5z" /></>) },
  { label: "Acompanhar desempenho", icon: (<><path d="M23 6l-9.5 9.5-5-5L1 18" /><path d="M17 6h6v6" /></>) },
];

function Feature({
  eyebrow,
  title,
  desc,
  chips,
  highlight,
  reverse,
  children,
}: {
  eyebrow: string;
  title: string;
  desc: string;
  chips?: string[];
  highlight?: string;
  reverse?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-14 sm:py-20">
      <div className="grid items-center gap-10 md:grid-cols-2">
        <div className={reverse ? "md:order-2" : ""}>
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-brand-2">{eyebrow}</p>
          <h2 className="mt-3 font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
            {title}
          </h2>
          <p className="mt-4 max-w-md text-lg text-muted">{desc}</p>
          {chips && (
            <div className="mt-5 flex flex-wrap gap-2">
              {chips.map((c) => (
                <span
                  key={c}
                  className="rounded-full border border-border bg-white px-3.5 py-1.5 text-sm font-medium"
                >
                  {c}
                </span>
              ))}
            </div>
          )}
          {highlight && (
            <div className="mt-5 flex items-start gap-2 rounded-xl border-l-4 border-brand bg-brand/5 px-4 py-3 text-sm text-foreground">
              <svg className="mt-0.5 h-4 w-4 shrink-0 text-brand-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M20 6 9 17l-5-5" />
              </svg>
              <span>{highlight}</span>
            </div>
          )}
          <Link
            href="/entrar?signup=1"
            className="mt-7 inline-flex rounded-full bg-foreground px-6 py-3 text-sm font-semibold text-white transition hover:opacity-90"
          >
            Começar teste grátis
          </Link>
        </div>
        <div className={reverse ? "md:order-1" : ""}>{children}</div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <div className="min-h-screen">
      <MarketingHeader />

      {/* Hero */}
      <section className="px-4 pb-8 pt-16 sm:pt-24">
        <div className="mx-auto max-w-4xl text-center">
          <span className="mb-6 inline-flex items-center rounded-full border border-brand/30 bg-brand/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-brand-2">
            Central de controle para o Google Meu Negócio
          </span>
          <h1 className="font-display text-5xl font-extrabold leading-[1.02] tracking-tight sm:text-7xl">
            Tudo do seu{" "}
            <span className="bg-gradient-to-r from-brand-bright via-brand to-brand-2 bg-clip-text text-transparent">
              Google Meu Negócio
            </span>{" "}
            num só lugar.
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-muted sm:text-xl">
            Para agências, consultores e donos de empresa.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
            {FUNCS.map((f) => (
              <span
                key={f.label}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-white px-4 py-2 text-sm font-medium text-foreground shadow-sm"
              >
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand/10 text-brand-2">
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    {f.icon}
                  </svg>
                </span>
                {f.label}
              </span>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/entrar?signup=1"
              className="rounded-full bg-foreground px-7 py-3.5 text-sm font-semibold text-white transition hover:opacity-90"
            >
              Começar grátis
            </Link>
            <Link
              href="/recursos"
              className="inline-flex items-center gap-2 text-sm font-semibold transition hover:text-brand-2"
            >
              Ver o que faz <span>→</span>
            </Link>
          </div>
          <GoogleApiBadge className="mt-8" />
        </div>
        <div className="mx-auto mt-14 max-w-5xl">
          <HeroShowcase />
          <SocialProof />
        </div>
      </section>

      <Highlights />

      <Feature
        eyebrow="Clientes"
        title="Todos os seus clientes em um só lugar."
        desc="Conecte quantos perfis do Google quiser e gerencie todos na mesma conta — ideal para quem cuida de vários clientes."
        chips={["Vários clientes", "Uma conta", "Zero bagunça"]}
        highlight="Conexão oficial com o Google — conecte e gerencie sem planilha."
        reverse
      >
        <MockProfiles />
      </Feature>

      <Feature
        eyebrow="Avaliações"
        title="Responda avaliações sem perder tempo."
        desc="A IA escreve respostas no seu tom, citando o nome da pessoa. Você só revisa e envia — ou deixa no automático."
        chips={["No seu tom", "Até as negativas", "Automático opcional"]}
        highlight="A IA responde no seu tom, citando o nome de quem avaliou."
      >
        <MockReviewAI />
      </Feature>

      <Feature
        eyebrow="Desempenho"
        title="Acompanhe seu crescimento de perto."
        desc="Visualizações, contatos, rotas e avaliações — com comparação de evolução por período, do jeito que o Google mostra."
        chips={["Visualizações", "Contatos e rotas", "Avaliações"]}
        highlight="Comparação por período, do jeitinho que o Google mostra."
        reverse
      >
        <MockPerformance />
      </Feature>

      <Feature
        eyebrow="Proteção"
        title="Proteja seu perfil contra alterações indesejadas."
        desc="Qualquer pessoa pode sugerir mudanças no seu perfil do Google — e muitas entram sozinhas. A gente guarda o estado correto, verifica todo dia e reverte o que não foi você."
        chips={["Monitoramento diário", "Reversão automática", "Alerta por e-mail"]}
        highlight="Proteção contra sugestões de terceiros e edições de outros administradores."
      >
        <MockProtection />
      </Feature>

      <FeatureList />

      <Clients />

      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-center font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
          Tudo o que você precisa, num lugar só
        </h2>
        <p className="mx-auto mb-10 mt-3 max-w-2xl text-center text-muted">
          Uma plataforma para todas as frentes do Google Meu Negócio.
        </p>
        <BenefitsGrid />
        <CtaSection />
      </section>

      <Faq />

      <ClosingCta />

      <SiteFooter />
    </div>
  );
}
