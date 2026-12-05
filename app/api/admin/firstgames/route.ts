// 站长专用(只读):新玩家第一天进的那一局,原样拿出来看——他们说了什么、主持人怎么回、在哪一步停下、之后回没回来。
// 用来查「为什么玩一次就走」。只有 ADMIN_EMAIL 登录时能用。
import { NextResponse } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const dayNY = (iso: string | number | Date) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
const addDays = (d: string, n: number) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };

async function all<T = any>(mk: (from: number, to: number) => any, max = 100000): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < max; i += 1000) { const { data } = await mk(i, i + 999); const rows = (data || []) as T[]; out.push(...rows); if (rows.length < 1000) break; }
  return out;
}

export async function GET(req: Request) {
  const { data: { user } } = await createServerClient().auth.getUser();
  const adminEmail = (process.env.ADMIN_EMAIL || 'yxhzdm@gmail.com').toLowerCase();
  if (!user?.email || user.email.toLowerCase() !== adminEmail) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const admin = createAdminClient();
  const u = new URL(req.url);
  const days = Math.min(60, Math.max(1, Number(u.searchParams.get('days')) || 28));
  const limit = Math.min(80, Math.max(1, Number(u.searchParams.get('limit')) || 40));
  const maxMsgs = Math.min(150, Math.max(10, Number(u.searchParams.get('msgs')) || 60));
  const since = new Date(Date.now() - (days + 8) * 86400000).toISOString();

  const pl = await all<any>((a, b) => admin.from('players').select('id, user_id, room_id, joined_at').gte('joined_at', since).order('joined_at').range(a, b));
  // 第一次出现的时间要看全部历史,不能只看这段时间
  const ids = Array.from(new Set(pl.map((p) => p.user_id).filter(Boolean)));
  const earlier = new Set<string>();
  for (let i = 0; i < ids.length; i += 200) { const { data } = await admin.from('players').select('user_id').in('user_id', ids.slice(i, i + 200)).lt('joined_at', since).limit(5000); for (const r of data || []) earlier.add(r.user_id); }
  const first: Record<string, any> = {}; const seenDays: Record<string, Set<string>> = {};
  for (const p of pl) { if (!p.user_id) continue; (seenDays[p.user_id] ||= new Set()).add(dayNY(p.joined_at)); if (!first[p.user_id] && !earlier.has(p.user_id)) first[p.user_id] = p; }
  const cutoff = Date.now() - days * 86400000; const today = dayNY(Date.now());
  const newbies = Object.values(first).filter((p: any) => p.user_id !== user.id && new Date(p.joined_at).getTime() >= cutoff).sort((a: any, b: any) => (a.joined_at < b.joined_at ? 1 : -1)).slice(0, limit);

  const out: any[] = [];
  for (const p of newbies as any[]) {
    const d0 = dayNY(p.joined_at);
    const { data: room } = await admin.from('rooms').select('id, mode, language, game_state, created_at, host_user_id').eq('id', p.room_id).maybeSingle();
    const { data: ppl } = await admin.from('players').select('id, user_id').eq('room_id', p.room_id).limit(50);
    const { data: ms } = await admin.from('messages').select('sender_type, sender_player_id, content, created_at').eq('room_id', p.room_id).order('created_at').limit(maxMsgs);
    const t0 = new Date(room?.created_at || p.joined_at).getTime();
    const msgs = (ms || []).map((m: any) => ({ s: Math.round((new Date(m.created_at).getTime() - t0) / 1000), who: m.sender_type === 'player' ? (m.sender_player_id === p.id ? 'me' : 'other') : m.sender_type, text: String(m.content || '').replace(/\s+/g, ' ').slice(0, 220) }));
    const { count: total } = await admin.from('messages').select('id', { count: 'exact', head: true }).eq('room_id', p.room_id);
    const sd = seenDays[p.user_id] || new Set<string>();
    let w1 = false; for (let k = 1; k <= 7; k++) if (sd.has(addDays(d0, k))) w1 = true;
    out.push({
      user: String(p.user_id).slice(0, 8), day: d0, d1: sd.has(addDays(d0, 1)), w1, w1Ready: addDays(d0, 7) < today,
      room: room ? { mode: room.mode, lang: room.language, state: room.game_state, host: room.host_user_id === p.user_id } : null,
      humans: (ppl || []).filter((x: any) => x.user_id).length, others: (ppl || []).filter((x: any) => !x.user_id).length,
      total: total || 0, mine: msgs.filter((m) => m.who === 'me').length, msgs,
    });
  }
  return NextResponse.json({ ok: true, days, n: out.length, users: out });
}
