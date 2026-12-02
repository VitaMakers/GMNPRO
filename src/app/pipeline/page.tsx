import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";
import ShellV2 from "@/components/v2/ShellV2";
import { isUiV2, shellProps } from "@/lib/uiV2";
import PipelineV2 from "@/components/v2/PipelineV2";
import type { Deal } from "@/lib/v2types";

export const metadata = { title: "Pipeline — GMN Profile" };

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.slice(0, 200) || undefined;

export default async function PipelinePage({ searchParams }: { searchParams: Promise<SP> }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");

  const access = await getAccess(supabase, user.id, user.email, { meta: user.user_metadata });
  if (!access.allowed) redirect("/assinar");
  // Módulo novo: só existe no visual v2.
  if (!isUiV2(access)) redirect("/desempenho");

  const sp = await searchParams;
  const novo = one(sp.novo) === "1";
  // Outras telas (Prospecção, Pré-análise) podem mandar o negócio já preenchido.
  const prefill: Partial<Deal> = {};
  if (novo) {
    const nota = Number(one(sp.nota));
    const valor = Number(one(sp.valor));
    if (one(sp.empresa)) prefill.empresa = one(sp.empresa);
    if (one(sp.contato)) prefill.contato = one(sp.contato);
    if (one(sp.telefone)) prefill.telefone = one(sp.telefone);
    if (one(sp.email)) prefill.email = one(sp.email);
    if (one(sp.origem)) prefill.origem = one(sp.origem);
    if (one(sp.placeId)) prefill.placeId = one(sp.placeId);
    if (one(sp.nota) && Number.isFinite(nota)) {
      prefill.nota = Math.max(0, Math.min(100, Math.round(nota)));
      prefill.notaFonte = one(sp.notaFonte) ?? one(sp.origem);
    }
    if (Number.isFinite(valor) && valor > 0) prefill.valor = valor;
  }

  return (
    <ShellV2 {...shellProps(access, user)}>
      <PipelineV2 initialNew={novo} initialDealId={one(sp.deal)} initialTab={one(sp.tab) === "leads" ? "l" : "k"} prefill={prefill} />
    </ShellV2>
  );
}
