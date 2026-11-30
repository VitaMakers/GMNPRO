import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProductPageV2 from "@/components/produto/ProductPageV2";
import { PRODUTOS, PRODUTO_SLUGS } from "@/lib/produtos";

export function generateStaticParams() {
  return PRODUTO_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = PRODUTOS[slug];
  if (!p) return {};
  return { title: p.metaTitle, description: p.metaDesc, openGraph: { title: p.metaTitle, description: p.metaDesc } };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = PRODUTOS[slug];
  if (!p) notFound();
  return <ProductPageV2 p={p} />;
}
