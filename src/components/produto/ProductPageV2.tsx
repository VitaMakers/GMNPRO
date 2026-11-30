import Link from "next/link";
import MarketingHeader from "@/components/MarketingHeader";
import SiteFooter from "@/components/SiteFooter";

export interface Block {
  eyebrow: string;
  title: React.ReactNode; // use <br/> para quebrar
  lead: string;
  primary?: string; // texto do botão verde (1º bloco)
  ghost?: string; // link secundário
  mock: React.ReactNode;
  reverse?: boolean;
}
export interface FeatureItem {
  icon: React.ReactNode;
  title: string;
  desc: string;
}
export interface ProductV2 {
  slug: string;
  metaTitle: string;
  metaDesc: string;
  blocks: Block[];
  features?: FeatureItem[];
  endTitle: string;
  endLead: string;
}

function BlockView({ b }: { b: Block }) {
  const txt = (
    <div className={b.reverse ? "lg:order-2" : ""}>
      <div className="mb-6 flex items-center gap-2.5 text-sm text-muted">
        <span className="inline-block h-4 w-[3px] rounded-sm bg-brand" />
        {b.eyebrow}
      </div>
      <h2 className="font-display text-[34px] font-extrabold leading-[1.03] tracking-tight text-navy sm:text-[46px]">
        {b.title}
      </h2>
      <p className="mt-5 max-w-md text-[17px] leading-relaxed text-muted">{b.lead}</p>
      {(b.primary || b.ghost) && (
        <div className="mt-8 flex flex-wrap items-center gap-6">
          {b.primary && (
            <Link href="/entrar?signup=1" className="inline-flex items-center gap-2 rounded-full bg-lime px-6 py-3.5 text-[15px] font-bold text-white transition hover:brightness-95">
              {b.primary} <span aria-hidden>→</span>
            </Link>
          )}
          {b.ghost && <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-navy">{b.ghost} <span aria-hidden>↓</span></span>}
        </div>
      )}
    </div>
  );
  const art = (
    <div className={b.reverse ? "lg:order-1" : ""}>
      <div className="rounded-[26px] bg-surface-2 p-6 sm:p-8">{b.mock}</div>
    </div>
  );
  return (
    <div className="grid items-center gap-12 py-16 sm:py-20 lg:grid-cols-2 lg:gap-16">
      {txt}
      {art}
    </div>
  );
}

export default function ProductPageV2({ p }: { p: ProductV2 }) {
  return (
    <div className="min-h-screen">
      <MarketingHeader />
      <div className="mx-auto max-w-6xl px-6">
        {p.blocks.map((b, i) => (
          <div key={i}>
            {i > 0 && <hr className="border-border" />}
            <BlockView b={b} />
          </div>
        ))}

        {p.features && p.features.length > 0 && (
          <div className="border-t border-border py-16">
            <div className="grid gap-y-8 sm:grid-cols-2 lg:grid-cols-5 lg:divide-x lg:divide-border">
              {p.features.map((f) => (
                <div key={f.title} className="lg:px-6 lg:first:pl-0">
                  <div className="mb-3.5 text-muted">{f.icon}</div>
                  <h3 className="text-[15px] font-semibold">{f.title}</h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mb-14 rounded-[28px] bg-navy px-6 py-16 text-center text-white sm:py-20">
          <h2 className="font-display text-[30px] font-extrabold tracking-tight sm:text-[38px]">{p.endTitle}</h2>
          <p className="mx-auto mt-3 max-w-xl text-white/70">{p.endLead}</p>
          <Link href="/entrar?signup=1" className="mt-8 inline-flex items-center gap-2 rounded-full bg-lime px-7 py-3.5 text-sm font-bold text-white transition hover:brightness-95">
            Começar grátis <span aria-hidden>→</span>
          </Link>
        </div>
      </div>
      <SiteFooter />
    </div>
  );
}
