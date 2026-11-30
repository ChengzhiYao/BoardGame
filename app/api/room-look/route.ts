// 进房间时拿一次:我选的房间皮肤 + 房间里每个真人玩家在收藏里选的聊天气泡
import { NextResponse } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';
import { getBubbles } from '@/lib/bubbleStore';
import { skinKey } from '@/lib/skins';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const roomId = new URL(req.url).searchParams.get('roomId') || '';
  if (!/^[0-9a-f-]{36}$/i.test(roomId)) return NextResponse.json({ ok: false }, { status: 400 });
  const { data: { user } } = await createServerClient().auth.getUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  const admin = createAdminClient();
  const { data: ps } = await admin.from('players').select('id, user_id').eq('room_id', roomId).limit(20);
  const rows = (ps || []).filter((p: any) => p.user_id);
  if (!rows.some((p: any) => p.user_id === user.id)) return NextResponse.json({ ok: true, me: null, byPlayer: {}, skin: null }); // 不是房间里的人:只给空的
  const b = await getBubbles(admin, [...rows.map((p: any) => p.user_id), user.id]);
  const byPlayer: Record<string, string> = {}; for (const p of rows) if (b[p.user_id]) byPlayer[p.id] = b[p.user_id];
  let skin: string | null = null;
  try { const { data } = await admin.from('app_kv').select('value').eq('key', skinKey(user.id)).maybeSingle(); skin = typeof data?.value === 'string' ? data.value : null; } catch {}
  return NextResponse.json({ ok: true, me: b[user.id] || null, byPlayer, skin });
}
