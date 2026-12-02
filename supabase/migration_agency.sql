-- 侦探社：每个用户一行，整个事务所存在 state(jsonb) 里。只由服务端（service role）读写。
create table if not exists public.agencies (
  user_id uuid primary key,
  state jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.agencies enable row level security;
