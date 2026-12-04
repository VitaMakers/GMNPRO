import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";
import ShellV2 from "@/components/v2/ShellV2";
import SolucoesV2 from "@/components/v2/SolucoesV2";
import { isUiV2, shellProps } from "@/lib/uiV2";

export const metadata = { title: "Soluções de parceiro — GMN Profile" };

/**
 * Soluções de parceiro (Signa: contratos e assinaturas). Módulo novo: existe
 * apenas no visual v2; quem ainda não vê o v2 volta para o Desempenho.
 */
export default async function SolucoesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");

  const access = await getAccess(supabase, user.id, user.email, { meta: user.user_metadata });
  if (!access.allowed) redirect("/assinar");
  if (!isUiV2(access)) redirect("/desempenho");

  // A solução de Contratos e assinaturas (Signa) ainda está em testes: só o
  // admin e a conta de teste conseguem abrir. Para todos os demais a solução
  // aparece como "Em breve" e não pode ser acessada.
  const email = (user.email ?? "").toLowerCase();
  const signaAllowed = access.status === "admin" || email === "vitabranding.co@gmail.com";

  const shell = shellProps(access, user);
  return (
    <ShellV2 {...shell}>
      <SolucoesV2 agencyName={shell.userName} isAdmin={shell.isAdmin} unlocked={signaAllowed} comingSoon={!signaAllowed} />
    </ShellV2>
  );
}
