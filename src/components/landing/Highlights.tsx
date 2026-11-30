// Destaques HONESTOS e verificáveis — não são métricas de uso inventadas.
const ITEMS: { big: string; label: string }[] = [
  { big: "10+", label: "ferramentas em um só lugar" },
  { big: "4 em 1", label: "prospectar, analisar, gerenciar e relatar" },
  { big: "Vários", label: "perfis do Google numa conta só" },
  { big: "IA", label: "responde avaliações no seu tom" },
];

export default function Highlights() {
  return (
    <section className="border-y border-border bg-surface-2/50">
      <div className="mx-auto grid max-w-5xl grid-cols-2 gap-8 px-4 py-12 md:grid-cols-4">
        {ITEMS.map((i) => (
          <div key={i.label} className="text-center">
            <p className="font-display text-3xl font-extrabold text-brand-2 sm:text-4xl">{i.big}</p>
            <p className="mt-1 text-sm text-muted">{i.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
