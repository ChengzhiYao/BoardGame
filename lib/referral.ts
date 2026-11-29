// 合作推广链接(邀请制,不公开):只有站长在 /partner/admin 手动加的合作方才有专属链接(mystnight.com/?ref=代码),别人通过它注册、之后付款,合作方拿分成。
// - 点链接:记一次点击,浏览器记 30 天(第一次点的那个推广人算数)
// - 30 天内注册的新用户 → 记到这个推广人名下(自己推荐自己不算)
// - 这个用户前 N 个月(默认 3)的每一笔付款(会员月费/年费、会员卡、派对包、单局、畅玩卡、定制剧本)→ 按比例(默认 40%)记一笔分成,状态"待付"
// - 退款的那笔分成自动作废;站长每月看待付金额,手动打款(PayPal / Wise 等)后标"已付"。没有最低打款门槛。
// - 达标奖励(可选,按合作方单独设,ref_partners.bonus):从某天(比如影片上线日)起 N 天内,通过链接注册并付费的玩家达到 X 人 → 自动记一笔奖励到「待付」并邮件通知。
export const REF_COOKIE = 'mn_ref';
export const MIN_PAYOUT_USD = 0;
const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.mystnight.com';

export function newCode(): string {
  const a = 'abcdefghjkmnpqrstuvwxyz23456789';
  let s = ''; for (let i = 0; i < 7; i++) s += a[Math.floor(Math.random() * a.length)];
  return s;
}
export const cleanCode = (c: any) => String(c || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 24);

// 用户登录后:如果浏览器里有推广代码,把这个新用户记到推广人名下
export async function claimReferral(admin: any, user: any, code: string) {
  code = cleanCode(code); if (!code || !user?.id) return;
  try {
    const created = new Date(user.created_at || 0).getTime();
    if (Date.now() - created > 30 * 86400000) return; // 老用户不算
    const { data: p } = await admin.from('ref_partners').select('code, user_id, email').eq('code', code).maybeSingle();
    if (!p || p.user_id === user.id || (p.email && String(p.email).toLowerCase() === String(user.email || '').toLowerCase())) return;
    await admin.from('ref_signups').insert({ user_id: user.id, code });
  } catch {}
}

// 一笔付款成功:被推荐用户在窗口期内的付款记分成。key = Stripe 的 checkout session / invoice id(同一笔只记一次)
export async function recordCommission(admin: any, o: { key: string; userId: string | null; amount: number; currency?: string; paymentIntent?: string | null; invoice?: string | null; what?: string }) {
  try {
    const amount = Math.round(Number(o.amount || 0));
    if (!o.userId || !amount || !o.key) return;
    const { data: s } = await admin.from('ref_signups').select('code, created_at').eq('user_id', o.userId).maybeSingle();
    if (!s) return;
    const { data: p } = await admin.from('ref_partners').select('*').eq('code', s.code).maybeSingle();
    if (!p) return;
    const windowEnd = new Date(s.created_at).getTime() + (Number(p.months) || 3) * 31 * 86400000;
    if (Date.now() > windowEnd) return;
    const rate = Number(p.rate) || 0.4;
    const commission = Math.round(amount * rate);
    const { error } = await admin.from('ref_commissions').insert({ invoice_id: o.key, code: p.code, referred_user_id: o.userId, amount_cents: amount, commission_cents: commission, currency: (o.currency || 'usd').toLowerCase(), payment_intent: o.paymentIntent || null, stripe_invoice: o.invoice || null, what: o.what || null });
    if (error) return; // 同一笔已经记过
    await awardBonus(admin, p, o.userId);
    try {
      const { sendMail } = await import('@/lib/mail');
      const $ = (c: number) => `$${(c / 100).toFixed(2)}`;
      if (p.email) await sendMail({ to: p.email, subject: `你推薦的玩家付款了,你獲得 ${$(commission)} 分潤 · MystNight`, html: `<div style="font-family:-apple-system,Arial,sans-serif;font-size:15px;line-height:1.7;color:#1f2937">你推薦的玩家剛剛在謎夜 MystNight 付款了。<br/>你獲得 <b>${$(commission)}</b>(${$(amount)} 的 ${Math.round(rate * 100)}%)。<br/><br/>查看收入:<a href="${SITE}/partner">${SITE.replace(/^https?:\/\//, '')}/partner</a><br/><br/><span style="color:#6b7280">Someone you referred just paid on MystNight. You earned ${$(commission)} (${Math.round(rate * 100)}% of ${$(amount)}).</span></div>`, text: `你獲得 ${$(commission)} 分潤 / You earned ${$(commission)} from a MystNight referral. ${SITE}/partner` });
    } catch {}
  } catch (e) { console.error('[ref commission]', e); }
}

// 退款:对应的分成作废
export async function reverseCommission(admin: any, paymentIntent?: string | null, invoice?: string | null) {
  try {
    if (paymentIntent) await admin.from('ref_commissions').update({ status: 'reversed' }).eq('payment_intent', paymentIntent).neq('status', 'paid');
    if (invoice) await admin.from('ref_commissions').update({ status: 'reversed' }).eq('stripe_invoice', invoice).neq('status', 'paid');
  } catch {}
}

export async function partnerStats(admin: any, code: string) {
  const [{ count: signups }, { data: comm }] = await Promise.all([
    admin.from('ref_signups').select('user_id', { count: 'exact', head: true }).eq('code', code),
    admin.from('ref_commissions').select('referred_user_id, commission_cents, status, amount_cents, created_at, what').eq('code', code).order('created_at', { ascending: false }),
  ]);
  const rows = comm || [];
  const sum = (f: (r: any) => boolean) => rows.filter(f).reduce((a: number, r: any) => a + r.commission_cents, 0);
  return {
    signups: signups || 0, paying: new Set(rows.map((r: any) => r.referred_user_id)).size,
    earned: sum((r) => r.status !== 'reversed'), pending: sum((r) => r.status === 'pending'), paid: sum((r) => r.status === 'paid'),
    recent: rows.slice(0, 20).map((r: any) => ({ at: r.created_at, amount: r.amount_cents, commission: r.commission_cents, status: r.status, what: r.what })),
  };
}

// ---------- 达标奖励 ----------
// ref_partners.bonus(jsonb,可空)= { start: '2026-12-12', days: 90, minUsd: 10, tiers: [{ users: 50, usd: 50 }, { users: 100, usd: 100 }] }
// 计数:start 当天起 days 天内,通过链接注册、并且在这段时间内累计付费(不含退款)满 minUsd 的玩家人数。
// minUsd 防止「50 个人各买一局 $1」也算达标。奖励不会因为之后的退款收回。
export type BonusTier = { users: number; usd: number };
export type Bonus = { start: string; days: number; minUsd: number; tiers: BonusTier[] };
const DAY = 86400000;
export function cleanBonus(b: any): Bonus | null {
  if (!b || typeof b !== 'object') return null;
  const start = String(b.start || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || isNaN(Date.parse(start + 'T00:00:00Z'))) return null;
  const days = Math.min(365, Math.max(1, Math.round(Number(b.days) || 90)));
  const tiers = (Array.isArray(b.tiers) ? b.tiers : [])
    .map((t: any) => ({ users: Math.round(Number(t?.users)), usd: Math.round(Number(t?.usd) * 100) / 100 }))
    .filter((t: BonusTier) => t.users > 0 && t.usd > 0)
    .sort((a: BonusTier, b: BonusTier) => a.users - b.users)
    .slice(0, 10);
  const minUsd = Math.min(10000, Math.max(0, Math.round(Number(b.minUsd ?? 10) * 100) / 100));
  return tiers.length ? { start, days, minUsd, tiers } : null;
}
const bonusKey = (code: string, t: BonusTier) => `bonus:${code}:${t.users}`;

export async function bonusProgress(admin: any, p: any) {
  const b = cleanBonus(p?.bonus); if (!b) return null;
  const from = new Date(b.start + 'T00:00:00Z'); const to = new Date(from.getTime() + b.days * DAY);
  const [{ data: sg }, { data: cm }, { data: got }] = await Promise.all([
    admin.from('ref_signups').select('user_id').eq('code', p.code).gte('created_at', from.toISOString()).lt('created_at', to.toISOString()),
    admin.from('ref_commissions').select('referred_user_id, what, amount_cents').eq('code', p.code).neq('status', 'reversed').gte('created_at', from.toISOString()).lt('created_at', to.toISOString()),
    admin.from('ref_commissions').select('invoice_id').eq('code', p.code).like('invoice_id', `bonus:${p.code}:%`),
  ]);
  const signed = new Set((sg || []).map((r: any) => r.user_id));
  const spent = new Map<string, number>(); // 每个被推荐玩家在窗口内累计付了多少(美分)
  for (const r of cm || []) { if (String(r.what || '').startsWith('bonus_') || !signed.has(r.referred_user_id)) continue; spent.set(r.referred_user_id, (spent.get(r.referred_user_id) || 0) + (Number(r.amount_cents) || 0)); }
  const need = Math.round(b.minUsd * 100);
  const paid = new Set([...spent].filter(([, c]) => c > 0 && c >= need).map(([u]) => u));
  const awarded = new Set((got || []).map((r: any) => r.invoice_id));
  return { start: b.start, end: to.toISOString().slice(0, 10), days: b.days, minUsd: b.minUsd, count: paid.size, active: Date.now() < to.getTime(),
    tiers: b.tiers.map((t) => ({ ...t, reached: paid.size >= t.users, awarded: awarded.has(bonusKey(p.code, t)) })) };
}

// 每记一笔分成后检查一次:达到新档位就记一笔奖励(同一档只记一次)
export async function awardBonus(admin: any, p: any, userId: string) {
  try {
    const pr = await bonusProgress(admin, p); if (!pr) return;
    for (const t of pr.tiers) {
      if (!t.reached || t.awarded) continue;
      const cents = Math.round(t.usd * 100);
      const { error } = await admin.from('ref_commissions').insert({ invoice_id: bonusKey(p.code, t), code: p.code, referred_user_id: userId, amount_cents: 0, commission_cents: cents, currency: 'usd', payment_intent: null, stripe_invoice: null, what: `bonus_${t.users}` });
      if (error) { console.error('[ref bonus]', error.message); continue; }
      try {
        const { sendMail } = await import('@/lib/mail');
        const $ = `$${t.usd.toFixed(2)}`;
        if (p.email) await sendMail({ to: p.email, subject: `達標獎勵 ${$}:你推薦的付費玩家達到 ${t.users} 人 · MystNight`, html: `<div style="font-family:-apple-system,Arial,sans-serif;font-size:15px;line-height:1.7;color:#1f2937">恭喜!${pr.start} 起透過你的連結註冊並累計付費滿 $${pr.minUsd} 的玩家已經達到 <b>${t.users} 人</b>。<br/>達標獎勵 <b>${$}</b> 已經記入待結算,會和分潤一起付給你。<br/><br/>查看:<a href="${SITE}/partner">${SITE.replace(/^https?:\/\//, '')}/partner</a><br/><br/><span style="color:#6b7280">Congrats! ${t.users} players have signed up through your link and paid at least $${pr.minUsd} since ${pr.start}. A ${$} bonus has been added to your pending balance.</span></div>`, text: `達標獎勵 ${$} / Bonus ${$}: ${t.users} paying players. ${SITE}/partner` });
        await sendMail({ to: process.env.ADMIN_EMAIL || 'yxhzdm@gmail.com', subject: `合作方 ${p.name || p.code} 达到 ${t.users} 人,奖励 ${$} 已记入待付`, text: `${p.name || p.code} (${p.email}) 从 ${pr.start} 起付费玩家 ${pr.count} 人,达到 ${t.users} 人档位,奖励 ${$} 已记入待付。${SITE}/partner/admin` });
      } catch {}
    }
  } catch (e) { console.error('[ref bonus]', e); }
}
