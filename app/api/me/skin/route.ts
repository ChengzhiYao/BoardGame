// 换房间皮肤:auto = 跟随玩法默认;其他必须是已解锁的皮肤(现在都免费)
import { NextResponse } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';
import { SKINS, skinKey } from '@/lib/skins';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const { data: { user } } = await createServerClient().auth.getUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  const { skin } = await req.json().catch(() => ({} as any));
  const id = String(skin || 'auto');
  const s = SKINS.find((x) => x.id === id);
  if (id !== 'auto' && (!s || s.unlock !== 'free')) return NextResponse.json({ ok: false, reason: 'locked' }, { status: 403 });
  const admin = createAdminClient();
  if (id === 'auto') await admin.from('app_kv').delete().eq('key', skinKey(user.id));
  else await admin.from('app_kv').upsert({ key: skinKey(user.id), value: id });
  return NextResponse.json({ ok: true, skin: id });
}
