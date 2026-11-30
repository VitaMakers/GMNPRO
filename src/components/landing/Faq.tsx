const FAQS: { q: string; a: string }[] = [
  {
    q: "O que é o GMN Profile?",
    a: "É uma plataforma para gerenciar e crescer perfis do Google Meu Negócio em um só lugar: agendamento de posts, respostas de avaliações com IA, análise de ranking no mapa, prospecção de clientes, relatórios e mais.",
  },
  {
    q: "O GMN Profile substitui o Google Meu Negócio?",
    a: "Não. Ele trabalha junto com o seu perfil do Google, deixando a gestão mais rápida e completa — tudo num painel só, sem ficar entrando e saindo do Google.",
  },
  {
    q: "Para quantos perfis funciona?",
    a: "Você conecta vários perfis na mesma conta e gerencia todos juntos — ideal para quem cuida de vários clientes, mas funciona igual para quem tem só um negócio.",
  },
  {
    q: "Preciso de acesso ao perfil do cliente para usar?",
    a: "Para gerenciar (agendar posts, responder avaliações, ver desempenho), você conecta o perfil pelo Google. Mas para analisar o ranking e prospectar, dá para analisar qualquer empresa do Google Maps mesmo sem ser administrador dela.",
  },
  {
    q: "Serve para agências ou também para autônomos?",
    a: "Os dois. Agências e consultores usam para prospectar, analisar e entregar relatórios com a própria marca. Donos de empresa usam para cuidar do próprio perfil sem complicação.",
  },
  {
    q: "Preciso de cartão de crédito para conhecer?",
    a: "Você pode começar e conhecer a plataforma antes de assinar. Sem compromisso e sem cartão para dar o primeiro passo.",
  },
];

export default function Faq() {
  return (
    <section className="mx-auto max-w-3xl px-4 py-16 sm:py-24">
      <h2 className="text-center font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
        Perguntas frequentes
      </h2>
      <p className="mx-auto mb-10 mt-3 max-w-xl text-center text-muted">
        Tudo o que você precisa saber antes de começar.
      </p>
      <div className="space-y-3">
        {FAQS.map((f) => (
          <details
            key={f.q}
            className="group rounded-2xl border border-border bg-white px-5 py-4 [&_summary::-webkit-details-marker]:hidden"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
              {f.q}
              <svg
                className="h-5 w-5 shrink-0 text-brand-2 transition-transform group-open:rotate-180"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-muted">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
