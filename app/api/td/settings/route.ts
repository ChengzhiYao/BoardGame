// 游戏中途改设置：开关真心话/大冒险、换尺度。房间里任何玩家都能改，改完发一条系统消息。
import { NextResponse } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';

export async function POST(req: Request) {
  const supabase = createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: '未登录' }, { status: 401 });
  const { roomId, types, intensity } = await req.json().catch(() => ({} as any));
  if (!roomId) return NextResponse.json({ error: '缺少 roomId' }, { status: 400 });

  const admin = createAdminClient();
  const { data: me } = await admin.from('players').select('id').eq('room_id', roomId).eq('user_id', user.id).maybeSingle();
  if (!me) return NextResponse.json({ error: '你不在这个房间' }, { status: 403 });
  const { data: rm } = await admin.from('rooms').select('td_settings, language').eq('id', roomId).maybeSingle();
  const en = (rm?.language || 'zh') === 'en';
  const cur = rm?.td_settings || { types: ['truth', 'dare'], intensity: 'medium' };

  const next = { ...cur };
  if (Array.isArray(types)) {
    const t = types.filter((x: string) => ['truth', 'dare'].includes(x));
    if (!t.length) return NextResponse.json({ error: en ? 'Keep at least one: Truth or Dare' : '至少留一种：真心话或大冒险' }, { status: 400 });
    next.types = t;
  }
  if (['mild', 'medium', 'bold'].includes(intensity)) next.intensity = intensity;
  await admin.from('rooms').update({ td_settings: next }).eq('id', roomId);

  const lbl = (k: string) => (en ? (k === 'truth' ? 'Truth' : 'Dare') : (k === 'truth' ? '真心话' : '大冒险'));
  const iz: Record<string, string> = en ? { mild: 'Mild', medium: 'Medium', bold: 'Bold' } : { mild: '轻松', medium: '适中', bold: '大胆' };
  await admin.from('messages').insert({
    room_id: roomId, sender_type: 'system', turn_no: 0,
    content: en ? `Settings changed: ${next.types.map(lbl).join(' / ')} · ${iz[next.intensity] || next.intensity}` : `设置改了：${next.types.map(lbl).join(' / ')} · 尺度${iz[next.intensity] || next.intensity}`,
    payload: { type: 'td_info' },
  });
  return NextResponse.json({ ok: true, settings: next });
}
