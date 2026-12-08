// Autenticação dos endpoints de cron. Aceita a chave de duas formas, para
// funcionar tanto com o cron da Vercel / GitHub Actions (cabeçalho) quanto
// com agendadores externos que passam a chave na URL (ex.: cron-job.org):
//   - Cabeçalho:  Authorization: Bearer <CRON_SECRET>
//   - Query:      ?secret=<CRON_SECRET>  ou  ?key=<CRON_SECRET>
export function cronAuthorized(request: Request): boolean {
  // .trim() evita falha de 401 por espaço/quebra de linha acidental colado
  // junto da chave (no Vercel, no GitHub ou na URL do agendador externo).
  const secret = (process.env.CRON_SECRET ?? "").trim();
  if (!secret) return false;
  const header = (request.headers.get("authorization") ?? "").trim();
  if (header === `Bearer ${secret}`) return true;
  const sp = new URL(request.url).searchParams;
  return (sp.get("secret") ?? "").trim() === secret || (sp.get("key") ?? "").trim() === secret;
}
