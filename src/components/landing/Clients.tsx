// Prova social honesta: logos de clientes reais que já temos.
const LOGOS = [
  { src: "/clients/janoski.jpg", bg: "bg-white", alt: "Janoski Lagos & Carpas" },
  { src: "/clients/espetinhos-zan.png", bg: "bg-white", alt: "Espetinhos do Zan" },
  { src: "/clients/horse-bbq.jpg", bg: "bg-white", alt: "Horse BBQ" },
  { src: "/clients/facilitoy.png", bg: "bg-[#0b1220]", alt: "Facilitoy Sorocaba" },
];

export default function Clients() {
  return (
    <section className="border-y border-border bg-surface-2/40">
      <div className="mx-auto max-w-5xl px-4 py-12 text-center">
        <p className="text-sm font-semibold text-muted">
          Empresas de vários segmentos já usam o <span className="text-foreground">GMN Profile</span>
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-5">
          {LOGOS.map((l) => (
            <span
              key={l.src}
              className={`grid h-16 w-16 place-items-center overflow-hidden rounded-2xl border border-border ${l.bg}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={l.src} alt={l.alt} className="h-full w-full object-contain p-1.5" />
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
