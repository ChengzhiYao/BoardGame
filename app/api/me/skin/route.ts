// 房间皮肤:GET 拿我拥有的皮肤和每个玩法的设置;POST {mode:'*'|玩法, skin|null} 指定或取消(只能用拥有的)
import { NextResponse } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';
import { SKIN_MODES, ownedSkins, parsePrefs, skinKey } from '@/lib/skins';
export const dynamic = 'force-dynamic';

async function load(admin: any, uid: string) { try { const { data } = await admin.from('app_kv').select('value').eq('key', skinKey(uid)).maybeSingle(); return parsePrefs(data?.value); } catch { return {}; } }

export async function GET() {
  const { data: { user } } = await createServerClient().auth.getUser();
  if (!user) return NextResponse.json({ ok: true, owned: ownedSkins(), prefs: {} });
  return NextResponse.json({ ok: true, owned: ownedSkins(), prefs: await load(createAdminClient(), user.id) });
}

export async function POST(req: Request) {
  const { data: { user } } = await createServerClient().auth.getUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  const b = await req.json().catch(() => ({} as any));
  const mode = String(b.mode || '*');
  if (mode !== '*' && !SKIN_MODES.some((m) => m.id === mode)) return NextResponse.json({ ok: false, reason: 'mode' }, { status: 400 });
  const skin = b.skin ? String(b.skin) : null;
  if (skin && !(ownedSkins() as string[]).includes(skin)) return NextResponse.json({ ok: false, reason: 'locked' }, { status: 403 });
  const admin = createAdminClient();
  const prefs = await load(admin, user.id);
  if (skin) prefs[mode] = skin; else delete prefs[mode];
  if (Object.keys(prefs).length) await admin.from('app_kv').upsert({ key: skinKey(user.id), value: JSON.stringify(prefs) });
  else await admin.from('app_kv').delete().eq('key', skinKey(user.id));
  return NextResponse.json({ ok: true, prefs });
}
