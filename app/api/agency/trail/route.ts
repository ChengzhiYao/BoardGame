// 悬案长廊地图：本赛季所有侦探社在第几关（各家按自己的侦探补算到现在，不写库）+ NPC 老牌事务所。
import { NextResponse } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';
import { etWeek } from '@/lib/agency/engine';
import { advanceTrail, npcStage, TRAIL_NPC, stageOf } from '@/lib/agency/trail';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const en = new URL(req.url).searchParams.get('lang') === 'en';
  const { data: { user } } = await createServerClient().auth.getUser();
  const now = Date.now(); const season = etWeek(now);
  const { data: rows } = await createAdminClient().from('agencies').select('user_id, state').limit(1000);
  const list: { name: string; stage: number; me?: boolean; npc?: boolean }[] = [];
  for (const r of rows || []) {
    const A = r.state; if (!A?.dets) continue;
    const copy = { ...A, cash: 0, trail: A.trail ? { ...A.trail } : undefined };
    advanceTrail(copy, season, now);
    list.push({ name: A.name, stage: copy.trail.stage, me: r.user_id === user?.id });
  }
  for (const [zh, e, sp] of TRAIL_NPC) list.push({ name: en ? e : zh, stage: npcStage(season, now, sp), npc: true });
  list.sort((a, b) => b.stage - a.stage);
  const me = list.find((x) => x.me);
  const passed = me ? list.filter((x) => x.stage < me.stage).length : 0;
  const cur = me ? stageOf(season, me.stage) : null;
  const end = new Date(season + 'T05:00:00Z'); end.setUTCDate(end.getUTCDate() + 7);
  return NextResponse.json({ ok: true, season, endsAt: end.getTime(), list: list.slice(0, 200), total: list.length, me: me ? { stage: me.stage, rank: list.indexOf(me) + 1, passed, pct: Math.round((passed / Math.max(1, list.length - 1)) * 100) } : null, cur });
}
