import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ADMIN_EMAILS } from "@/lib/stripe";

export const dynamic = "force-dynamic";

/**
 * Diagnóstico (SÓ ADMIN): confere se as credenciais do DataForSEO na Vercel
 * estão válidas e qual o saldo/estado da conta. Usa o endpoint gratuito
 * /v3/appendix/user_data (não consome créditos). Serve para distinguir
 * rapidamente: credencial errada (401) x saldo zerado x conta não verificada.
 */
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email || !ADMIN_EMAILS.includes(user.email.toLowerCase())) {
    return NextResponse.json({ error: "nao_autorizado" }, { status: 403 });
  }

  const login = process.env.DATAFORSEO_LOGIN ?? "";
  const pass = process.env.DATAFORSEO_PASSWORD ?? "";
  if (!login || !pass) {
    return NextResponse.json({
      configured: false,
      hint: "DATAFORSEO_LOGIN e/ou DATAFORSEO_PASSWORD não estão definidos na Vercel.",
    });
  }

  // Mostra o formato do login SEM revelar a senha: ajuda a flagrar o erro
  // clássico de ter posto o e-mail no lugar do Login da API.
  const loginLooksLikeEmail = login.includes("@");

  try {
    const res = await fetch("https://api.dataforseo.com/v3/appendix/user_data", {
      method: "GET",
      headers: { Authorization: "Basic " + Buffer.from(`${login}:${pass}`).toString("base64") },
      cache: "no-store",
    });
    const httpStatus = res.status;
    const json = (await res.json().catch(() => ({}))) as {
      status_code?: number;
      status_message?: string;
      tasks?: { status_code?: number; status_message?: string; result?: Array<{ money?: { balance?: number; total?: number }; limits?: unknown; rates?: unknown }> }[];
    };
    const task = json.tasks?.[0];
    const money = task?.result?.[0]?.money;

    let diagnostico = "desconhecido";
    if (httpStatus === 401 || json.status_code === 40100 || json.status_code === 40101) {
      diagnostico = "CREDENCIAL INVÁLIDA (401): login/senha da API errados. Confirme que DATAFORSEO_LOGIN é o Login da API (não o e-mail) e que a senha é a senha da API (ícone do olho), e que houve redeploy.";
    } else if (httpStatus === 200 && (json.status_code === 20000 || task?.status_code === 20000)) {
      const bal = money?.balance ?? money?.total ?? 0;
      diagnostico = bal > 0
        ? `OK: credenciais válidas, saldo disponível (~US$ ${bal}). Se as buscas ainda falham, pode ser conta não verificada — confira o painel do DataForSEO.`
        : "Credenciais válidas, mas SALDO ZERO. Adicione saldo no DataForSEO (ou verifique a conta nova).";
    } else {
      diagnostico = `Resposta inesperada do DataForSEO (http ${httpStatus}, status_code ${json.status_code ?? "?"}). Veja a mensagem abaixo.`;
    }

    return NextResponse.json({
      configured: true,
      loginLooksLikeEmail,
      httpStatus,
      status_code: json.status_code ?? null,
      status_message: json.status_message ?? null,
      task_status_code: task?.status_code ?? null,
      task_status_message: task?.status_message ?? null,
      balance: money?.balance ?? null,
      total: money?.total ?? null,
      diagnostico,
    });
  } catch (e) {
    return NextResponse.json({
      configured: true,
      loginLooksLikeEmail,
      error: "falha_conexao",
      detail: e instanceof Error ? e.message : String(e),
      diagnostico: "Não consegui nem conectar ao DataForSEO. Pode ser rede/proxy ou host bloqueado.",
    }, { status: 502 });
  }
}
