-- 合作方达标奖励(按合作方单独设置)。在谜夜的 Supabase → SQL Editor 跑一次即可,可重复跑。
-- 格式:{ "start": "2026-12-12", "days": 90, "tiers": [ { "users": 50, "usd": 50 }, { "users": 100, "usd": 100 } ] }
-- 奖励发放时会在 ref_commissions 里记一行:invoice_id = 'bonus:<code>:<人数>', what = 'bonus_<人数>', amount_cents = 0。
alter table public.ref_partners add column if not exists bonus jsonb;
