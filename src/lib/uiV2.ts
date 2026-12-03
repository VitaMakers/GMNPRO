import type { Access } from "./access";

/**
 * Visual novo (v2): quem enxerga.
 * Hoje só a conta de teste (admin). Para liberar para todo mundo depois do
 * teste, basta trocar esta função para `return true`.
 */
export function isUiV2(access: Pick<Access, "status" | "uiV2">): boolean {
  return access.uiV2 === true || access.status === "admin";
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
