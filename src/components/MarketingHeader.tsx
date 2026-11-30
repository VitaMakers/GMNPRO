import Link from "next/link";

const PRODUTO: { title: string; desc: string; links: { label: string; href: string }[] }[] = [
  {
    title: "Análise de Saúde",
    desc: "Diagnóstico completo do perfil: o que falta para ranquear e converter.",
    links: [
      { label: "Análise Completa", href: "/produto/auditoria" },
      { label: "Análise Manual", href: "/produto/analise-manual" },
      { label: "Análise de Avaliações", href: "/produto/analise-avaliacoes" },
      { label: "Análise de Categorias", href: "/produto/categorias" },
    ],
  },
  {
    title: "Extensão Chrome",
    desc: "Analise qualquer empresa direto no Google e no Maps, sem acesso.",
    links: [
      { label: "Extensão de Pré-análise", href: "/produto/extensao" },
      { label: "Explorar Negócios", href: "/produto/explorar" },
      { label: "Análise de Concorrentes", href: "/produto/concorrentes" },
    ],
  },
  {
    title: "Métricas",
    desc: "Acompanhe visualizações, contatos e a evolução do seu ranqueamento local.",
    links: [
      { label: "Desempenho", href: "/produto/desempenho" },
      { label: "Palavras-chave", href: "/produto/palavras-chave" },
      { label: "Evolução da análise", href: "/produto/evolucao" },
    ],
  },
  {
    title: "Gerenciador",
    desc: "Responda, publique e proteja o perfil — com IA e no automático.",
    links: [
      { label: "Avaliações com IA", href: "/produto/avaliacoes" },
      { label: "Postagens", href: "/produto/agendamento" },
      { label: "Proteção do Perfil", href: "/produto/protecao" },
      { label: "Cards de Avaliação", href: "/produto/cards-avaliacao" },
    ],
  },
  {
    title: "Ferramentas",
    desc: "Prospecte, meça o ranking e entregue relatórios com a sua marca.",
    links: [
      { label: "Análise de Ranking", href: "/produto/ranking" },
      { label: "Buscar Leads", href: "/produto/prospeccao" },
      { label: "Relatório com sua marca", href: "/produto/relatorio" },
      { label: "Criar Propostas", href: "/produto/propostas" },
      { label: "Geotag de fotos", href: "/produto/geotag" },
      { label: "Gestão de Locais", href: "/produto/locais" },
      { label: "Pesquisar Categoria", href: "/produto/pesquisar-categoria" },
      { label: "Estatísticas de Uso", href: "/produto/estatisticas" },
    ],
  },
];

function WhitePin({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 36" className={className} fill="#fff" aria-hidden="true">
      <path d="M14 0C6.3 0 0 6.3 0 14c0 9.8 12.6 21.1 13.1 21.6.5.5 1.3.5 1.8 0C15.4 35.1 28 23.8 28 14 28 6.3 21.7 0 14 0z" />
      <circle cx="14" cy="14" r="5.2" fill="#0a2149" />
    </svg>
  );
}

export default function MarketingHeader() {
  return (
    <header className="sticky top-3 z-40 px-3">
      <div className="mx-auto flex max-w-6xl items-center justify-between rounded-full bg-navy py-2.5 pl-6 pr-2.5 shadow-lg shadow-navy/20">
        {/* Logo + tagline */}
        <Link href="/" className="flex items-center gap-2.5 text-white" aria-label="GMN Profile">
          <WhitePin className="h-8 w-auto" />
          <span className="leading-none">
            <span className="block font-display text-[17px] font-bold">GMN Profile</span>
            <span className="mt-1 block text-[8.5px] font-medium uppercase tracking-[0.16em] text-white/60">Google Meu Negócio</span>
          </span>
        </Link>

        {/* Menu */}
        <nav className="hidden items-center gap-7 text-sm font-medium text-white md:flex">
          {/* Produto — mega-menu */}
          <div className="group relative">
            <button className="inline-flex items-center gap-1.5 transition group-hover:text-lime">
              Produto
              <svg className="h-3.5 w-3.5 transition group-hover:rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M6 9l6 6 6-6" /></svg>
            </button>
            <div className="invisible absolute left-1/2 top-full z-50 w-[62rem] max-w-[90vw] -translate-x-1/2 pt-4 opacity-0 transition group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
              <div className="grid grid-cols-5 gap-5 rounded-3xl border border-border bg-white p-7 text-foreground shadow-2xl shadow-navy/20">
                {PRODUTO.map((col) => (
                  <div key={col.title}>
                    <p className="text-[11px] font-bold uppercase tracking-wide text-brand-2">{col.title}</p>
                    <p className="mt-1 min-h-[46px] border-b border-border pb-2.5 text-[11.5px] leading-snug text-muted">{col.desc}</p>
                    <ul className="mt-2.5 space-y-0.5">
                      {col.links.map((l) => (
                        <li key={l.label + l.href}>
                          <Link href={l.href} className="block rounded-md py-1.5 text-[13.5px] font-medium text-[#324063] transition hover:text-brand-2">{l.label}</Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <Link href="/planos" className="transition hover:text-lime">Planos</Link>
          <Link href="/blog" className="transition hover:text-lime">Blog</Link>
          <Link href="/suporte" className="transition hover:text-lime">Suporte</Link>
        </nav>

        {/* Ações */}
        <div className="flex items-center gap-4">
          <Link href="/entrar" className="hidden text-sm font-medium text-white/80 transition hover:text-white sm:inline">
            Ir para o app
          </Link>
          <Link
            href="/entrar?signup=1"
            className="inline-flex items-center gap-3 rounded-full bg-lime py-1.5 pl-5 pr-1.5 text-[15px] font-bold text-white transition hover:brightness-95"
          >
            Teste grátis
            <span className="grid h-8 w-8 place-items-center rounded-full bg-navy text-white">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}
