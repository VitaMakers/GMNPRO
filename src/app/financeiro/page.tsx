import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";
import ShellV2 from "@/components/v2/ShellV2";
import FinanceiroV2 from "@/components/v2/FinanceiroV2";
import { isUiV2, shellProps } from "@/lib/uiV2";

export const metadata = { title: "Financeiro — GMN Profile" };

export default async function FinanceiroPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");

  const access = await getAccess(supabase, user.id, user.email, { meta: user.user_metadata });
  if (!access.allowed) redirect("/assinar");
  // Módulo novo: só existe no visual v2.
  if (!isUiV2(access)) redirect("/desempenho");

  return (
    <ShellV2 {...shellProps(access, user)}>
      <FinanceiroV2 />
    </ShellV2>
  );
}
