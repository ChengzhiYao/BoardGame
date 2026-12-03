// 大厅悬浮小侦探用：只读一眼侦探社现在怎么样（不结算、不写库、不调模型）
import { NextResponse } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';
import { STARTERS } from '@/lib/agency/data';
import { ensureLook } from '@/lib/agency/engine';
import { decorDef, trophyDef } from '@/lib/agency/items';
import { bossWaiting } from '@/lib/agency/trail';
import { etWeek } from '@/lib/agency/engine';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const en = new URL(req.url).searchParams.get('lang') === 'en';
  const { data: { user } } = await createServerClient().auth.getUser();
  const starter = STARTERS(en)[0];
  const s0: any = { ...starter, lv: 1, xp: 0, born: 0 }; ensureLook(s0);
  const pet0 = { id: starter.id, school: starter.school, name: starter.name, look: s0.look, voice: s0.voice };
  if (!user) return NextResponse.json({ ok: true, has: false, pet: pet0 });
  const { data } = await createAdminClient().from('agencies').select('state').eq('user_id', user.id).maybeSingle();
  const A: any = data?.state;
  if (!A) return NextResponse.json({ ok: true, has: false, pet: pet0 });
  const now = Date.now();
  const dets: any[] = A.dets || [];
  const inv: any[] = A.inv || [];
  const gearOf = (d: any) => { const g: any = {}; for (const [slot, uid] of Object.entries(d.gear || {})) { const it = inv.find((x) => x.uid === uid); if (it) g[slot] = { type: it.def.split('.')[1], color: it.color, r: it.r || 0 }; } return g; };
  const decor: any = {}; for (const [slot, uid] of Object.entries(A.decor || {})) { const it = inv.find((x) => x.uid === uid); const dd = it && decorDef(it.def); if (dd) decor[slot] = { shape: dd.shape, color: dd.color }; }
  const trophies = (A.trophies || []).map((uid: string) => { const it = inv.find((x) => x.uid === uid); const t = it && trophyDef(it.def); return t ? { shape: t.shape, color: t.color, r: it.r || 0 } : null; }).filter(Boolean);
  // 小宠物：主培养里等级最高的；没有就用老周
  const pick = dets.filter((d) => !d.pending && d.school !== 'rookie').sort((a, b) => b.lv - a.lv)[0] || dets.find((d) => d.id === 's1') || dets[0];
  const active: any[] = A.active || [];
  const done = active.filter((c) => (c.end || 0) <= now).length + (A.reports || []).filter((r: any) => !r.seen).length;
  const next = active.filter((c) => (c.end || 0) > now).sort((a, b) => a.end - b.end)[0];
  const nextWho = next ? dets.find((d) => (next.team || []).includes(d.id))?.name : null;
  const idle = dets.filter((d) => !d.busy && !d.pending).length;
  const level = (() => { const REP = [0, 40, 120, 300, 600, 1000, 1600, 2500, 3800, 5500, 8000]; let l = 0; for (const t of REP) if ((A.rep || 0) >= t) l++; return l; })();
  const crew = dets.filter((d) => !d.pending).map((d) => { const c = { ...d }; ensureLook(c); return { id: c.id, school: c.school, busy: !!c.busy, look: c.look, gear: gearOf(c) }; });
  const boss = bossWaiting(A, etWeek(now), now);
  return NextResponse.json({ ok: true, has: true, boss, name: A.name, level, fac: A.fac, crew, cash: A.cash, pet: pick ? (() => { const c = { ...pick }; ensureLook(c); return { id: c.id, school: c.school, name: c.name, look: c.look, voice: c.voice, gear: gearOf(c) }; })() : pet0, decor, trophies, done, next: next ? { at: next.end, who: nextWho } : null, idle, stuck: (A.stuck || []).length });
}
