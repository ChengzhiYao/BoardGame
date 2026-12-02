// 大厅悬浮小侦探用：只读一眼侦探社现在怎么样（不结算、不写库、不调模型）
import { NextResponse } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';
import { STARTERS } from '@/lib/agency/data';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const en = new URL(req.url).searchParams.get('lang') === 'en';
  const { data: { user } } = await createServerClient().auth.getUser();
  const starter = STARTERS(en)[0];
  const pet0 = { id: starter.id, school: starter.school, name: starter.name, look: starter.look };
  if (!user) return NextResponse.json({ ok: true, has: false, pet: pet0 });
  const { data } = await createAdminClient().from('agencies').select('state').eq('user_id', user.id).maybeSingle();
  const A: any = data?.state;
  if (!A) return NextResponse.json({ ok: true, has: false, pet: pet0 });
  const now = Date.now();
  const dets: any[] = A.dets || [];
  // 小宠物：主培养里等级最高的；没有就用老周
  const pick = dets.filter((d) => !d.pending && d.school !== 'rookie').sort((a, b) => b.lv - a.lv)[0] || dets.find((d) => d.id === 's1') || dets[0];
  const active: any[] = A.active || [];
  const done = active.filter((c) => (c.end || 0) <= now).length + (A.reports || []).filter((r: any) => !r.seen).length;
  const next = active.filter((c) => (c.end || 0) > now).sort((a, b) => a.end - b.end)[0];
  const nextWho = next ? dets.find((d) => (next.team || []).includes(d.id))?.name : null;
  const idle = dets.filter((d) => !d.busy && !d.pending).length;
  return NextResponse.json({ ok: true, has: true, pet: pick ? { id: pick.id, school: pick.school, name: pick.name, look: pick.look } : pet0, done, next: next ? { at: next.end, who: nextWho } : null, idle, stuck: (A.stuck || []).length });
}
