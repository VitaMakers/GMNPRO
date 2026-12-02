-- Idempotência dos webhooks do Stripe: cada event.id é processado uma vez só.
-- A Stripe reentrega eventos (entrega "at-least-once"); sem isto, o mesmo evento
-- podia, por exemplo, incrementar assentos (extra_seats) mais de uma vez.
create table if not exists public.processed_webhook_events (
  event_id text primary key,
  type text,
  processed_at timestamptz not null default now()
);

alter table public.processed_webhook_events enable row level security;
-- Sem política: a tabela é acessível só pelo service_role (o webhook). Nenhum
-- usuário autenticado lê ou escreve aqui.
