-- Proteção do Perfil: guarda o "estado correto" do perfil e detecta/reverte
-- alterações não autorizadas (de terceiros ou de outros administradores).

create table if not exists profile_protection (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  location_name text not null,
  enabled boolean not null default true,
  auto_revert boolean not null default false,
  baseline jsonb,              -- estado protegido (correto)
  current jsonb,               -- último snapshot lido
  changes jsonb not null default '[]'::jsonb,  -- histórico (mais recente primeiro)
  last_checked timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, location_name)
);

alter table profile_protection enable row level security;

drop policy if exists "own profile_protection" on profile_protection;
create policy "own profile_protection" on profile_protection
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create index if not exists profile_protection_enabled_idx
  on profile_protection (enabled) where enabled = true;
