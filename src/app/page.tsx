import Link from "next/link";
import MarketingHeader from "@/components/MarketingHeader";
import SiteFooter from "@/components/SiteFooter";
import CtaSection from "@/components/CtaSection";
import { BenefitsGrid } from "@/components/Showcase";
import MockProfiles from "@/components/landing/MockProfiles";
import MockReviewAI from "@/components/landing/MockReviewAI";
import MockPerformance from "@/components/landing/MockPerformance";
import MockProtection from "@/components/landing/MockProtection";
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

// Dados da lateral do hero (honestos; entram com animação 3D).
const STATS: { big?: string; label: string; avatars?: boolean }[] = [
  { avatars: true, label: "Clientes atendidos" },
  { big: "20+", label: "Recursos em um só lugar" },
  { big: "100%", label: "Conexão oficial com o Google" },
  { big: "IA", label: "Respostas automáticas de avaliações" },
];
const CLIENT_AVATARS = [
  { src: "/clients/janoski.jpg", bg: "bg-white", alt: "Janoski Lagos & Carpas" },
  { src: "/clients/espetinhos-zan.png", bg: "bg-white", alt: "Espetinhos do Zan" },
  { src: "/clients/horse-bbq.jpg", bg: "bg-white", alt: "Horse BBQ" },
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
      <section className="px-4 pb-10 pt-12 sm:pt-16">
        <div className="mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-[0.9fr_1.2fr_0.55fr]">
          {/* Esquerda */}
          <div>
            <span className="mb-5 inline-flex items-center rounded-full border border-brand/30 bg-brand/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-brand-2">
              Central de controle para o Google Meu Negócio
            </span>
            <h1 className="font-display text-[34px] font-extrabold leading-[1.05] tracking-tight sm:text-[40px]">
              A plataforma completa{" "}
              <span className="text-[#9aa3b2]">para gerenciar o perfil do Google Meu Negócio</span>
            </h1>
            <p className="mt-5 max-w-md text-base text-muted sm:text-lg">
              Para agências, consultores e donos de empresa.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-5">
              <Link
                href="/entrar?signup=1"
                className="inline-flex items-center gap-2 rounded-full bg-lime px-6 py-3 text-sm font-bold text-white transition hover:brightness-95"
              >
                Começar grátis <span aria-hidden>→</span>
              </Link>
              <a href="#recursos" className="inline-flex items-center gap-2 text-sm font-semibold transition hover:text-brand-2">
                Entenda tudo sobre o GMN Profile <span aria-hidden>↓</span>
              </a>
            </div>
          </div>

          {/* Centro: perfil do Google (imagem) */}
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/hero-perfil.webp"
              alt="Exemplo de perfil da empresa no Google gerenciado pelo GMN Profile"
              width={1536}
              height={1024}
              className="w-full rounded-2xl shadow-[0_40px_70px_-26px_rgba(10,33,73,0.35)]"
            />
          </div>

          {/* Direita: dados (entram em 3D) */}
          <div className="flex flex-col">
            {STATS.map((st, i) => (
              <div
                key={st.label}
                className="stat-3d border-b border-border py-3 first:pt-0 last:border-b-0"
                style={{ "--i": i } as React.CSSProperties}
              >
                {st.avatars ? (
                  <div className="flex items-center">
                    {CLIENT_AVATARS.map((a, j) => (
                      <span key={a.src} className={`grid h-7 w-7 place-items-center overflow-hidden rounded-full ring-2 ring-white ${a.bg} ${j ? "-ml-2" : ""}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={a.src} alt={a.alt} className="h-full w-full object-contain p-0.5" />
                      </span>
                    ))}
                    <span className="-ml-2 grid h-7 w-7 place-items-center rounded-full bg-brand text-[11px] font-bold text-white ring-2 ring-white">+50</span>
                  </div>
                ) : (
                  <p className="font-display text-2xl font-extrabold tracking-tight">{st.big}</p>
                )}
                <p className="mt-0.5 text-[13px] text-muted">{st.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Recursos que fazem a diferença */}
        <div className="mx-auto mt-14 max-w-4xl text-center">
          <p className="mb-4 text-xs font-bold uppercase tracking-[0.08em] text-muted">Recursos que fazem a diferença</p>
          <div className="flex flex-wrap justify-center gap-2.5">
            {FUNCS.map((f) => (
              <span
                key={f.label}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-white px-4 py-2.5 text-sm font-medium text-foreground shadow-sm"
              >
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand/10 text-brand-2">
                  <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    {f.icon}
                  </svg>
                </span>
                {f.label}
              </span>
            ))}
          </div>
        </div>
      </section>

      <div id="recursos" className="scroll-mt-24" />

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
          Tudo o que você precisa, em um lugar só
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
