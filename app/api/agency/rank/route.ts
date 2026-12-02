// 侦探社排行：总榜（按声望）+ 本周雾港侦探杯积分 + 上周冠军。
import { NextResponse } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';
import { agencyLevel } from '@/lib/agency/data';
import { etWeek } from '@/lib/agency/engine';
import { standings } from '@/lib/agency/cup';
export const dynamic = 'force-dynamic';

export async function GET() {
  const { data: { user } } = await createServerClient().auth.getUser();
  const admin = createAdminClient();
  const now = Date.now(); const week = etWeek(now);
  const last = new Date(week + 'T12:00:00Z'); last.setUTCDate(last.getUTCDate() - 7); const lastWeek = last.toISOString().slice(0, 10);
  const [{ data: rows }, { data: cw }, { data: lw }] = await Promise.all([
    admin.from('agencies').select('user_id, state').limit(1000),
    admin.from('app_kv').select('value').eq('key', `agency_cup:${week}`).maybeSingle(),
    admin.from('app_kv').select('value').eq('key', `agency_cup:${lastWeek}`).maybeSingle(),
  ]);
  const all = (rows || []).map((r: any) => ({ id: r.user_id, name: r.state?.name || '', rep: r.state?.rep || 0, dets: (r.state?.dets || []).length, title: (r.state?.titles || []).find((t: any) => t.week === lastWeek)?.rank || null }))
    .filter((x: any) => x.rep > 0 || x.id === user?.id).sort((a: any, b: any) => b.rep - a.rep);
  const meIdx = all.findIndex((x: any) => x.id === user?.id);
  const top = all.slice(0, 20).map((x: any, i: number) => ({ rank: i + 1, name: x.name, level: agencyLevel(x.rep), rep: x.rep, dets: x.dets, title: x.title, me: x.id === user?.id }));
  const cup = cw?.value; const st = cup ? standings(cup) : [];
  const mine = (cup?.matches || []).filter((m: any) => m.a === user?.id || m.b === user?.id).slice(-6).map((m: any) => ({ ...m, an: cup.entries[m.a]?.name, bn: cup.entries[m.b]?.name, mine: m.a === user?.id ? 'a' : 'b' }));
  return NextResponse.json({
    ok: true, week, top, me: meIdx >= 0 ? { rank: meIdx + 1, ...all[meIdx], id: undefined } : null,
    cup: { rounds: cup?.rounds?.length || 0, standings: st.slice(0, 12).map((e: any, i: number) => ({ rank: i + 1, name: e.name, npc: !!e.npc, pts: e.pts, w: e.w, d: e.d, l: e.l, me: e.id === user?.id })), myRank: st.findIndex((e: any) => e.id === user?.id) + 1 || null, matches: mine },
    lastFinal: lw?.value?.final?.map((f: any) => ({ rank: f.rank, name: f.name })) || null,
  });
}
