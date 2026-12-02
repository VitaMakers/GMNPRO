import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";
import ShellV2 from "@/components/v2/ShellV2";
import InicioV2 from "@/components/v2/InicioV2";
import { isUiV2, shellProps } from "@/lib/uiV2";

export const metadata = { title: "Início — GMN Profile" };

/** Tela inicial do visual novo. Quem ainda não vê o visual novo segue para o Desempenho. */
export default async function InicioPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");

  const access = await getAccess(supabase, user.id, user.email, { meta: user.user_metadata });
  if (!access.allowed) redirect("/assinar");
  if (!isUiV2(access)) redirect("/desempenho");

  return (
    <ShellV2 {...shellProps(access, user)}>
      <InicioV2 isAgency={access.entitlements.isAgency} />
    </ShellV2>
  );
}
