/**
 * Funções em teste: quem enxerga cada uma.
 * Cada função tem a sua variável (lista de e-mails separada por vírgula):
 *   - sem a variável: só a conta de teste padrão;
 *   - "off" (ou vazia): ninguém;
 *   - "*": todas as contas.
 * A checagem vale na tela E na rota da API — esconder o botão não basta.
 */
const TEST_ACCOUNT = "vitabranding.co@gmail.com";

const FEATURE_EMAILS = {
  ia_posts: process.env.FEATURE_IA_POSTS_EMAILS,
} as const;

export type Feature = keyof typeof FEATURE_EMAILS;

export function emailInList(email: string | null | undefined, raw: string | undefined): boolean {
  const list = (raw ?? TEST_ACCOUNT).split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (list.includes("off")) return false;
  if (list.includes("*")) return true;
  return !!email && list.includes(email.trim().toLowerCase());
}

export function hasFeature(email: string | null | undefined, feature: Feature): boolean {
  return emailInList(email, FEATURE_EMAILS[feature]);
}
