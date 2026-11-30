import MarketingHeader from "@/components/MarketingHeader";
import SiteFooter from "@/components/SiteFooter";
import Link from "next/link";

export const metadata = { title: "Blog — GMN Profile" };

export default function BlogPage() {
  return (
    <div className="min-h-screen">
      <MarketingHeader />
      <section className="mx-auto max-w-3xl px-4 py-24 text-center">
        <span className="inline-flex items-center rounded-full border border-brand/30 bg-brand/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-brand-2">
          Blog
        </span>
        <h1 className="mt-5 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
          Conteúdo para crescer no Google Meu Negócio
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-muted">
          Estamos preparando guias práticos sobre ranqueamento local, avaliações, postagens e prospecção.
          Em breve, novidades por aqui.
        </p>
        <Link
          href="/entrar?signup=1"
          className="mt-8 inline-flex rounded-full bg-foreground px-6 py-3 text-sm font-semibold text-white transition hover:opacity-90"
        >
          Começar grátis
        </Link>
      </section>
      <SiteFooter />
    </div>
  );
}
