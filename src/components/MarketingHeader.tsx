import Link from "next/link";
import { BrandMark } from "@/components/BrandLogo";

export default function MarketingHeader() {
  return (
    <header className="sticky top-3 z-40 px-3">
      <div className="mx-auto flex max-w-6xl items-center justify-between rounded-full bg-navy py-2.5 pl-6 pr-2.5 shadow-lg shadow-navy/20">
        {/* Logo + tagline */}
        <Link href="/" className="flex items-center gap-2.5 text-white" aria-label="GMN Profile">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-white">
            <BrandMark className="h-5 w-auto" />
          </span>
          <span className="leading-none">
            <span className="block font-display text-[17px] font-bold">GMN Profile</span>
            <span className="mt-1 block text-[8.5px] font-medium uppercase tracking-[0.16em] text-white/60">Google Meu Negócio</span>
          </span>
        </Link>

        {/* Menu */}
        <nav className="hidden items-center gap-7 text-sm font-medium text-white md:flex">
          <Link href="/recursos" className="transition hover:text-lime">Produto</Link>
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
            className="inline-flex items-center gap-3 rounded-full bg-lime py-1.5 pl-5 pr-1.5 text-[15px] font-bold text-navy transition hover:brightness-95"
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
