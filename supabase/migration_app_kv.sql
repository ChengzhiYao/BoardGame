-- 通用键值表(12/2 发现线上库里没有这张表:皮肤设置、群聊禁言、汤配音额度、访客设备记录都写不进去)
-- 在 Supabase 后台 SQL Editor 里运行一次即可
create table if not exists public.app_kv (
  key text primary key,
  value jsonb,
  updated_at timestamptz not null default now()
);
alter table public.app_kv enable row level security; -- 不建策略:只有服务端 service_role 读写
