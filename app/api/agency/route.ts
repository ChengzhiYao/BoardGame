// 侦探社：GET 打开（补算离线进度 + 扫玩过的局入账 + 生成新侦探人设），POST 玩家操作。
// 整个事务所存成 agencies 表里的一行 jsonb；写回时比对 updated_at，防两个标签页互相覆盖。
import { NextResponse } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';
import * as E from '@/lib/agency/engine';
import { scanCredits } from '@/lib/agency/credits';
import { makePersona } from '@/lib/agency/persona';
import { advanceTrail, fightBoss, inspire, gateEta } from '@/lib/agency/trail';
import type { Fac } from '@/lib/agency/data';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

async function load(admin: any, userId: string, en: boolean) {
  const { data } = await admin.from('agencies').select('state, updated_at').eq('user_id', userId).maybeSingle();
  if (data?.state) return { A: data.state as E.Agency, stamp: data.updated_at as string, fresh: false };
  return { A: E.newAgency(en, Date.now()), stamp: null as string | null, fresh: true };
}
async function save(admin: any, userId: string, A: E.Agency, stamp: string | null) {
  const now = new Date().toISOString();
  // next_done = 最早一个案子办完的时间，给提醒邮件用；seen_at = 玩家最后一次打开
  const ends = A.active.map((c) => c.end || 0).filter(Boolean);
  { const g = gateEta(A as any, E.etWeek(Date.now()), Date.now()); if (g) ends.push(g); } // 走到 Boss 关也提醒
  const extra = { next_done: ends.length ? new Date(Math.min(...ends)).toISOString() : null, seen_at: now };
  if (!stamp) {
    const { error } = await admin.from('agencies').insert({ user_id: userId, state: A, updated_at: now, ...extra });
    return !error;
  }
  const { data, error } = await admin.from('agencies').update({ state: A, updated_at: now, ...extra }).eq('user_id', userId).eq('updated_at', stamp).select('user_id');
  return !error && (data || []).length > 0;
}

// 每次请求都先做的：到点的案子结算、补满案件栏
async function tick(admin: any, userId: string, A: E.Agency, now: number, scan: boolean) {
  E.settle(A, now);
  const tr = advanceTrail(A as any, E.etWeek(now), now);
  if (tr.cleared) (A as any).cleared = tr.cleared;
  if (scan) {
    try {
      const credits = await scanCredits(admin, userId, new Set(A.credited));
      const born = E.applyCredits(A, credits, now, !A.scanned);
      if (credits.length && A.scanned) inspire(A as any); // 玩了一局回来：Boss 输了的冷却解除 + 灵感加成
      A.scanned = true;
      // 新侦探的人设：这次最多生成 2 个，剩下的下次打开再生成
      const todo = [...born, ...A.dets.filter((d) => d.pending && !born.includes(d))].slice(0, 2);
      await Promise.all(todo.map((d) => makePersona(admin, userId, d, A.en)));
      (A as any).fresh = born.filter((d) => !d.pending).map((d) => d.id);
    } catch (e: any) { console.warn('[agency] scan', e?.message); }
  }
  E.fillBoard(A, now);
}

async function me() {
  const { data: { user } } = await createServerClient().auth.getUser();
  return user;
}

export async function GET(req: Request) {
  const user = await me();
  if (!user) return NextResponse.json({ ok: false, reason: 'login' }, { status: 401 });
  const en = new URL(req.url).searchParams.get('lang') === 'en';
  const admin = createAdminClient();
  for (let i = 0; i < 2; i++) {
    const { A, stamp } = await load(admin, user.id, en);
    const now = Date.now();
    await tick(admin, user.id, A, now, true);
    const fresh = (A as any).fresh || []; delete (A as any).fresh;
    const cleared = (A as any).cleared || 0; delete (A as any).cleared;
    if (await save(admin, user.id, A, stamp)) return NextResponse.json({ ok: true, agency: E.view(A, now), fresh, cleared });
  }
  return NextResponse.json({ ok: false, reason: 'busy' }, { status: 409 });
}

export async function POST(req: Request) {
  const user = await me();
  if (!user) return NextResponse.json({ ok: false, reason: 'login' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const admin = createAdminClient();
  for (let i = 0; i < 2; i++) {
    const { A, stamp, fresh } = await load(admin, user.id, body?.lang === 'en');
    if (fresh) return NextResponse.json({ ok: false, reason: 'reload' }, { status: 409 });
    const now = Date.now();
    await tick(admin, user.id, A, now, false);
    let err: string | null = null;
    switch (body?.act) {
      case 'dispatch': err = E.dispatch(A, String(body.caseId || ''), Array.isArray(body.team) ? body.team.map(String).slice(0, 3) : [], now); break;
      case 'refresh': err = E.refreshBoard(A, now); break;
      case 'train': err = E.train(A, String(body.id || '')); break;
      case 'build': err = ['archive', 'office', 'gym'].includes(body.fac) ? E.build(A, body.fac as Fac) : 'fac'; break;
      case 'focus': err = E.setFocus(A, String(body.id || '')); break;
      case 'dismiss': err = E.dismiss(A, String(body.id || '')); break;
      case 'squad': err = E.setSquad(A, Array.isArray(body.ids) ? body.ids.map(String) : [], now); break;
      case 'seen': A.reports.forEach((r) => { r.seen = true; }); A.drops = []; break;
      case 'buy': err = E.buy(A, String(body.def || ''), now); break;
      case 'place': err = E.place(A, String(body.uid || '')); break;
      case 'unplace': E.unplace(A, String(body.uid || '')); break;
      case 'equip': err = E.equip(A, String(body.id || ''), String(body.uid || '')); break;
      case 'unequip': err = E.unequip(A, String(body.id || ''), body.slot); break;
      case 'fight': { const f = fightBoss(A as any, E.etWeek(now), now); if (f.err) err = f.err; else (A as any).__fight = f.fight; break; }
      case 'rename': { const n = String(body.name || '').trim().slice(0, 16); if (n) A.name = n; else err = 'name'; break; }
      default: err = 'act';
    }
    if (err) return NextResponse.json({ ok: false, reason: err, agency: E.view(A, now) }, { status: 400 });
    const fight = (A as any).__fight; delete (A as any).__fight;
    if (await save(admin, user.id, A, stamp)) return NextResponse.json({ ok: true, agency: E.view(A, now), ...(fight ? { fight } : {}) });
  }
  return NextResponse.json({ ok: false, reason: 'busy' }, { status: 409 });
}
