-- Visual novo (v2): armazenamento genérico dos módulos novos
-- (Pipeline/negócios, leads, financeiro, contratos, tarefas, preferências).
-- Cada linha é um registro de um "tipo" (kind) com os dados em JSON.
-- Só o próprio dono enxerga e altera as suas linhas.
create table if not exists public.v2_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists v2_records_user_kind_idx on public.v2_records (user_id, kind, created_at);

alter table public.v2_records enable row level security;

drop policy if exists "own v2 records" on public.v2_records;
create policy "own v2 records" on public.v2_records
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
