-- Fecha a escrita direta do usuário na própria assinatura.
--
-- Antes, a política "own subscription" (0009_subscriptions.sql) era FOR ALL:
-- o usuário autenticado podia escrever QUALQUER coluna da própria linha pelo
-- navegador (anon key + RLS), inclusive status, tier e credits. Isso permitia
-- se dar acesso pago (status='active'), elevar o plano (tier='agencia4') e se
-- conceder créditos (credits=...) sem passar pelo Stripe.
--
-- Agora o usuário SÓ LÊ a própria assinatura. Toda escrita passa pelo servidor
-- com service_role (webhook do Stripe, crons e rotas de servidor), que ignora
-- RLS. As rotas que o usuário dispara (plan/select, team/seat, checkout) e o
-- débito de créditos foram migradas para o cliente admin no mesmo deploy.

drop policy if exists "own subscription" on public.subscriptions;

create policy "read own subscription" on public.subscriptions
  for select using (auth.uid() = user_id);
