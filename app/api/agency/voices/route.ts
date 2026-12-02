// 侦探语气音：GET 返回已经录好的片段地址；POST（仅站长）用 Fish 免费模型补录一批，录过的不再录。
import { NextResponse } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';
import { store } from '@/lib/store';
import { LINGER_URL } from '@/lib/linger/companion';
import { VOICES, BLIPS, blipPath } from '@/lib/agency/data';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;
const KEY = 'agency_voice_ok';

export async function GET() {
  const admin = createAdminClient();
  const { data } = await admin.from('app_kv').select('value').eq('key', KEY).maybeSingle();
  const ok: Record<string, number[]> = data?.value || {};
  const out: Record<string, string[]> = {};
  for (const [v, ks] of Object.entries(ok)) out[v] = ks.map((k) => store(admin).from('scene-images').getPublicUrl(blipPath(v, k)).data.publicUrl);
  return NextResponse.json({ ok: true, clips: out }, { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=86400' } });
}

export async function POST(req: Request) {
  const { data: { user } } = await createServerClient().auth.getUser();
  if (String(user?.email || '').toLowerCase() !== (process.env.ADMIN_EMAIL || 'yxhzdm@gmail.com').toLowerCase()) return NextResponse.json({ ok: false }, { status: 403 });
  const admin = createAdminClient();
  const { data } = await admin.from('app_kv').select('value').eq('key', KEY).maybeSingle();
  const ok: Record<string, number[]> = data?.value || {};
  const todo: [string, number][] = [];
  for (const v of VOICES) for (let k = 0; k < BLIPS.length; k++) if (!(ok[v.id] || []).includes(k)) todo.push([v.id, k]);
  const batch = todo.slice(0, 18); const t0 = Date.now(); const fails: string[] = [];
  for (let i = 0; i < batch.length; i += 6) {
    if (Date.now() - t0 > 45000) break;
    await Promise.all(batch.slice(i, i + 6).map(async ([v, k]) => {
      try {
        const r = await fetch(`${LINGER_URL}/api/mystnight/tts`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-linger-key': process.env.LINGER_BRIDGE_KEY || '' }, body: JSON.stringify({ text: BLIPS[k], voice: v, lang: 'zh' }) });
        if (!r.ok) { fails.push(`${v.slice(0, 6)}-${k}:${r.status}`); return; }
        const buf = Buffer.from(await r.arrayBuffer());
        const up = await store(admin).from('scene-images').upload(blipPath(v, k), buf, { contentType: 'audio/mpeg', upsert: true });
        if (up.error) { fails.push(`${v.slice(0, 6)}-${k}:up`); return; }
        ok[v] = Array.from(new Set([...(ok[v] || []), k])).sort();
      } catch (e: any) { fails.push(`${v.slice(0, 6)}-${k}:${e?.message}`); }
    }));
  }
  await admin.from('app_kv').upsert({ key: KEY, value: ok });
  const done = Object.values(ok).reduce((n, a) => n + a.length, 0);
  return NextResponse.json({ ok: true, done, total: VOICES.length * BLIPS.length, fails });
}
