// Inventário honesto de recursos reais da plataforma, em 3 grupos.
const GROUPS: { title: string; items: string[] }[] = [
  {
    title: "Prospecção e Vendas",
    items: [
      "Buscar leads por segmento e cidade",
      "Explorar negócios no mapa",
      "Ver contatos (telefone e site)",
      "Análise de concorrentes",
      "Atalho direto para o ranking",
    ],
  },
  {
    title: "Análise e Diagnóstico",
    items: [
      "Pré-análise sem precisar de acesso",
      "Análise de ranking no mapa de calor",
      "Análise de avaliações",
      "Palavras-chave nas avaliações",
      "Checklist de otimização do perfil",
      "Proteção do perfil (reverte alterações)",
    ],
  },
  {
    title: "Gestão e Métricas",
    items: [
      "Agendamento de posts",
      "Respostas de avaliações com IA",
      "Desempenho (Busca vs Maps)",
      "Relatório com a sua marca",
      "Geotag de fotos e vários perfis",
    ],
  },
];

export default function FeatureList() {
  return (
    <section className="bg-surface-2/40">
      <div className="mx-auto max-w-5xl px-4 py-16 sm:py-20">
        <h2 className="text-center font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
          +15 recursos para prospectar, vender e gerenciar
        </h2>
        <p className="mx-auto mb-10 mt-3 max-w-2xl text-center text-muted">
          Uma plataforma completa: da prospecção ao relatório, tudo em um só lugar.
        </p>
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {GROUPS.map((g) => (
            <div key={g.title}>
              <h3 className="border-b border-border pb-2 text-sm font-bold uppercase tracking-wide text-foreground">
                {g.title}
              </h3>
              <ul className="mt-4 space-y-2.5">
                {g.items.map((it) => (
                  <li key={it} className="flex items-start gap-2 text-sm text-muted">
                    <svg className="mt-0.5 h-4 w-4 shrink-0 text-brand-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                    {it}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
