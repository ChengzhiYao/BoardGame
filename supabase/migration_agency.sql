-- 侦探社：每个用户一行，整个事务所存在 state(jsonb) 里。只由服务端（service role）读写。
create table if not exists public.agencies (
  user_id uuid primary key,
  state jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.agencies enable row level security;

-- 提醒邮件用
alter table public.agencies add column if not exists next_done timestamptz;
alter table public.agencies add column if not exists seen_at timestamptz;
alter table public.agencies add column if not exists mailed_at timestamptz;
alter table public.agencies add column if not exists no_mail boolean not null default false;
create index if not exists agencies_next_done_idx on public.agencies(next_done) where next_done is not null;
