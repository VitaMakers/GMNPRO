import Link from "next/link";

export default function ClosingCta() {
  return (
    <section className="px-4 py-16 sm:py-20">
      <div className="mx-auto max-w-5xl overflow-hidden rounded-3xl bg-gradient-to-br from-brand to-brand-2 px-6 py-14 text-center text-white sm:px-10">
        <h2 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
          Comece hoje, de graça.
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-white/90">
          Prospecte, analise o ranking, responda avaliações com IA e acompanhe o desempenho — tudo em um só lugar.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/entrar?signup=1"
            className="rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-brand-2 transition hover:opacity-90"
          >
            Começar grátis
          </Link>
          <Link
            href="/planos"
            className="rounded-full border border-white/50 px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            Ver planos
          </Link>
        </div>
        <p className="mt-5 text-sm text-white/80">Sem cartão de crédito para começar • Cancele quando quiser</p>
      </div>
    </section>
  );
}
