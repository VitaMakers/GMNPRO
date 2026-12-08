// Autenticação dos endpoints de cron. Aceita a chave de duas formas, para
// funcionar tanto com o cron da Vercel / GitHub Actions (cabeçalho) quanto
// com agendadores externos que passam a chave na URL (ex.: cron-job.org):
//   - Cabeçalho:  Authorization: Bearer <CRON_SECRET>
//   - Query:      ?secret=<CRON_SECRET>  ou  ?key=<CRON_SECRET>
export function cronAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  if (request.headers.get("authorization") === `Bearer ${secret}`) return true;
  const sp = new URL(request.url).searchParams;
  return sp.get("secret") === secret || sp.get("key") === secret;
}
