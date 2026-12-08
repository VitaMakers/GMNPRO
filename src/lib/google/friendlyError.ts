// Traduz um erro técnico do Google (ou da rede) para uma frase amigável em
// português, pronta para aparecer na tela. O motivo técnico continua indo
// para o console (console.error) para diagnóstico — só o que o cliente vê
// é suavizado. Usado por todas as rotas que consultam o Google.
export function friendlyGoogleError(e: unknown): string {
  const raw = (e instanceof Error ? e.message : String(e ?? "")).toLowerCase();

  // Cota / limite momentâneo (o mais comum): o Google responde 429.
  if (/\b429\b|resource_exhausted|rate limit|quota|too many requests/.test(raw)) {
    return "O Google limitou as consultas por alguns instantes. Aguarde cerca de 1 minuto e tente de novo.";
  }
  // Conexão expirada / token inválido: precisa reconectar o Google.
  if (/\b401\b|invalid_grant|unauthorized|invalid credentials|token/.test(raw)) {
    return "A conexão com o Google expirou. Reconecte sua conta do Google nas configurações e tente de novo.";
  }
  // Escopo/permissão insuficiente.
  if (/\b403\b|permission_denied|insufficient|scope/.test(raw)) {
    return "O Google negou o acesso a esses dados. Confirme que a ficha está verificada e conectada à conta certa.";
  }
  // Ficha/recurso não encontrado.
  if (/\b404\b|not_found|notfound/.test(raw)) {
    return "O Google não encontrou esses dados para esta ficha. Pode ser uma ficha antiga ou ainda não verificada.";
  }
  // Instabilidade do Google ou da rede (5xx, timeout, conexão).
  if (/\b5\d\d\b|unavailable|timeout|timed out|fetch failed|econn|network|socket|aborted/.test(raw)) {
    return "O Google está instável no momento. Tente novamente em instantes — nada foi perdido.";
  }
  // Genérico.
  return "Não foi possível consultar o Google agora. Tente novamente em instantes.";
}
