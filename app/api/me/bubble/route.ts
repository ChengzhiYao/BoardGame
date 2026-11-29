// 换聊天气泡(只能换已经解锁的;传空就换回默认)
import { NextResponse } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';
import { collect } from '@/lib/collection';
import { setBubble } from '@/lib/bubbleStore';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const { data: { user } } = await createServerClient().auth.getUser();
  if (!user || user.is_anonymous) return NextResponse.json({ ok: false }, { status: 401 });
  const { bubble } = await req.json().catch(() => ({} as any));
  const id = bubble ? String(bubble) : null;
  const admin = createAdminClient();
  if (id) {
    const c: any = await collect(admin, user.id, 'zh', false);
    if (!c.prog?.bubbles?.some((b: any) => b.id === id && b.unlocked)) return NextResponse.json({ ok: false, reason: 'locked' }, { status: 403 });
  }
  await setBubble(admin, user.id, id);
  return NextResponse.json({ ok: true, bubble: id });
}
