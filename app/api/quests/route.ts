// 一次性任务:GET 看还有没有没做完的;POST {id} 去检查完成情况,做完了就记下并发奖励
import { NextResponse } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';
import { questDone, markQuest, lingerStatus } from '@/lib/quests';
export const dynamic = 'force-dynamic';

async function me() { const { data: { user } } = await createServerClient().auth.getUser(); return user && !user.is_anonymous && user.email ? user : null; }

export async function GET() {
  const user = await me(); if (!user) return NextResponse.json({ ok: true, loggedIn: false, quests: [] });
  const done = await questDone(createAdminClient(), user.id, 'linger');
  return NextResponse.json({ ok: true, loggedIn: true, email: user.email, quests: [{ id: 'linger', done }] });
}

export async function POST(req: Request) {
  const user = await me(); if (!user) return NextResponse.json({ ok: false, reason: 'login' }, { status: 401 });
  const { id } = await req.json().catch(() => ({} as any));
  if (id !== 'linger') return NextResponse.json({ ok: false, reason: 'bad' }, { status: 400 });
  const admin = createAdminClient();
  if (await questDone(admin, user.id, 'linger')) return NextResponse.json({ ok: true, done: true });
  const st = await lingerStatus(user.email!);
  if (!st.ok) return NextResponse.json({ ok: false, reason: 'linger' }, { status: 502 });
  if (!st.registered) return NextResponse.json({ ok: true, done: false, step: 'register' });
  if (!st.onboarded) return NextResponse.json({ ok: true, done: false, step: 'onboard' });
  await markQuest(admin, user.id, 'linger');
  return NextResponse.json({ ok: true, done: true });
}
