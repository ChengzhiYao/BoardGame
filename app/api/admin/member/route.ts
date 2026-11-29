// 站长专用:按邮箱给玩家开 / 延长会员(合作方、测试账号用)。只有 ADMIN_EMAIL 登录时能用。
import { NextResponse } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';
export const dynamic = 'force-dynamic';

async function owner() {
  const { data: { user } } = await createServerClient().auth.getUser();
  const adminEmail = (process.env.ADMIN_EMAIL || 'yxhzdm@gmail.com').toLowerCase();
  return !!user?.email && user.email.toLowerCase() === adminEmail;
}

async function findUser(admin: any, email: string): Promise<{ id: string; email: string } | null> {
  const { data } = await admin.from('users').select('id, email').eq('email', email).limit(1);
  if (data?.[0]) return data[0];
  // users 表里没有的(刚注册还没打开过主页),去登录系统里找
  for (let page = 1; page <= 20; page++) {
    const { data: l } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    const hit = (l?.users || []).find((u: any) => String(u.email || '').toLowerCase() === email);
    if (hit) return { id: hit.id, email: hit.email };
    if (!l?.users?.length || l.users.length < 200) break;
  }
  return null;
}

// GET ?emails=a,b → 查这些人现在的会员到期时间
export async function GET(req: Request) {
  if (!(await owner())) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const admin = createAdminClient();
  const emails = (new URL(req.url).searchParams.get('emails') || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean).slice(0, 20);
  const out = [];
  for (const e of emails) {
    const u = await findUser(admin, e);
    if (!u) { out.push({ email: e, found: false }); continue; }
    const { data: p } = await admin.from('profiles').select('member_until').eq('user_id', u.id).maybeSingle();
    out.push({ email: e, found: true, member_until: p?.member_until || null });
  }
  return NextResponse.json({ ok: true, users: out });
}

// POST {emails:[...], days} → 在现有到期时间(或现在)基础上加 days 天
export async function POST(req: Request) {
  if (!(await owner())) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const days = Math.max(1, Math.min(3650, Math.round(Number(body.days) || 0)));
  const emails: string[] = (Array.isArray(body.emails) ? body.emails : []).map((s: any) => String(s).trim().toLowerCase()).filter(Boolean).slice(0, 20);
  if (!emails.length || !days) return NextResponse.json({ error: 'emails and days required' }, { status: 400 });
  const admin = createAdminClient();
  const out = [];
  for (const e of emails) {
    let u = await findUser(admin, e);
    let pre = false;
    if (!u) {
      // 还没注册:先替他建好账号(已验证邮箱,不发任何邮件)。他以后用这个邮箱的验证码或同邮箱的 Google 登录,进的就是这个账号,会员已经在了
      const { data: c, error: ce } = await admin.auth.admin.createUser({ email: e, email_confirm: true });
      if (ce || !c?.user) { out.push({ email: e, ok: false, reason: 'not_found' }); continue; }
      u = { id: c.user.id, email: e }; pre = true;
      try { await admin.from('users').upsert({ id: c.user.id, email: e }, { onConflict: 'id' }); } catch {}
    }
    const { data: p } = await admin.from('profiles').select('member_until').eq('user_id', u.id).maybeSingle();
    const base = p?.member_until && new Date(p.member_until) > new Date() ? new Date(p.member_until) : new Date();
    const until = new Date(base.getTime() + days * 86400000).toISOString();
    const { error } = await admin.from('profiles').upsert({ user_id: u.id, member_until: until }, { onConflict: 'user_id' });
    out.push(error ? { email: e, ok: false, reason: error.message } : { email: e, ok: true, member_until: until, pre_created: pre });
  }
  return NextResponse.json({ ok: true, results: out });
}
