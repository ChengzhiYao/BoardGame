// 雾港侦探杯：每天晚上（纽约时间 20:07 左右）开一轮；周日那轮打完就结算本周，前三名拿称号和赏金。
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { etDay, etWeek } from '@/lib/agency/engine';
import { entryOf, npcEntries, playRound, standings, type Cup } from '@/lib/agency/cup';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;
const PRIZE = [500, 300, 150];

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get('authorization') !== `Bearer ${secret}`) return NextResponse.json({ ok: false }, { status: 401 });
  const admin = createAdminClient();
  const now = Date.now(); const week = etWeek(now); const day = etDay(now);
  const key = `agency_cup:${week}`;
  const { data: kv } = await admin.from('app_kv').select('value').eq('key', key).maybeSingle();
  const cup: Cup = kv?.value || { week, entries: {}, matches: [], rounds: [] };
  if (cup.final) return NextResponse.json({ ok: true, done: 'already final' });
  const { data: rows } = await admin.from('agencies').select('user_id, state').eq('state->squad->>week', week).limit(500);
  const real = (rows || []).map((r: any) => entryOf(r.user_id, r.state)).filter(Boolean) as any[];
  const entries = [...real, ...npcEntries(week, real)];
  playRound(cup, day, entries);
  const sunday = new Date(day + 'T12:00:00Z').getUTCDay() === 0;
  if (sunday) {
    const st = standings(cup);
    cup.final = st.slice(0, 3).map((e, i) => ({ id: e.id, name: e.name, rank: i + 1 }));
    for (const f of cup.final) {
      if (f.id.startsWith('npc')) continue;
      const { data: a } = await admin.from('agencies').select('state').eq('user_id', f.id).maybeSingle();
      if (!a?.state) continue;
      const A = a.state; A.titles = [...(A.titles || []), { week, rank: f.rank }].slice(-30); A.cash = (A.cash || 0) + PRIZE[f.rank - 1];
      A.reports = [{ id: `cup${week}`, title: `雾港侦探杯第 ${f.rank} 名`, titleEn: `Fog Harbor Cup — #${f.rank}`, ok: 'ok', cash: PRIZE[f.rank - 1], rep: 0, xp: 0, team: (A.squad?.ids || []), at: now }, ...(A.reports || [])].slice(0, 30);
      await admin.from('agencies').update({ state: A, updated_at: new Date().toISOString() }).eq('user_id', f.id);
    }
  }
  await admin.from('app_kv').upsert({ key, value: cup });
  return NextResponse.json({ ok: true, week, day, entries: entries.length, real: real.length, final: !!cup.final });
}
