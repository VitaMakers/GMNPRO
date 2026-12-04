import type { Access } from "./access";

/**
 * Visual novo (v2): quem enxerga.
 * Liberado para TODAS as contas. O gate por conta (access.uiV2 / admin) fica
 * aqui caso seja preciso restringir de novo no futuro — basta voltar a função
 * para `return access.uiV2 === true || access.status === "admin";`.
 */
export function isUiV2(_access: Pick<Access, "status" | "uiV2">): boolean {
  return true;
}

export interface ShellV2Props {
  isAgency: boolean;
  isAdmin: boolean;
  trial: { daysLeft: number } | null;
  userName: string;
}

/** Props do ShellV2 a partir do acesso e do usuário logado. */
export function shellProps(
  access: Access,
  user: { email?: string | null; user_metadata?: Record<string, unknown> | null },
): ShellV2Props {
  const meta = user.user_metadata ?? {};
  const raw =
    (typeof meta.full_name === "string" && meta.full_name) ||
    (typeof meta.name === "string" && meta.name) ||
    (user.email ? user.email.split("@")[0] : "") ||
    "";
  return {
    isAgency: access.entitlements.isAgency,
    isAdmin: access.status === "admin",
    trial: access.trial ? { daysLeft: access.daysLeft } : null,
    userName: raw,
  };
}
