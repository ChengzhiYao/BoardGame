// 管理员专用统计：仅 ADMIN_EMAIL（默认 yxhzdm@gmail.com）可读。
import { NextResponse } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';
import { closeStaleRooms, ROOM_IDLE_MIN } from '@/lib/rooms/sweep';

// Supabase 一次最多回 1000 行:分页读全
async function all<T = any>(mk: (from: number, to: number) => any, max = 200000): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < max; i += 1000) { const { data } = await mk(i, i + 999); const rows = (data || []) as T[]; out.push(...rows); if (rows.length < 1000) break; }
  return out;
}
// 纽约时间的日期 YYYY-MM-DD(站长在纽约,"今天"按他的一天算)
const dayNY = (iso: string | number | Date) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });

export async function GET() {
  const supabase = createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const adminEmail = (process.env.ADMIN_EMAIL || 'yxhzdm@gmail.com').toLowerCase();
  if (!user?.email || user.email.toLowerCase() !== adminEmail) {
  return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  const admin = createAdminClient();
  await closeStaleRooms(admin, ROOM_IDLE_MIN);
  const since10 = new Date(Date.now() - 10 * 60000).toISOString();
  const todayNY = dayNY(Date.now());
  // 纽约今天 0 点对应的 UTC 时间
  const todayISO = (() => { const n = new Date(); const off = new Date(n.toLocaleString('en-US', { timeZone: 'America/New_York' })).getTime() - new Date(n.toLocaleString('en-US', { timeZone: 'UTC' })).getTime(); return new Date(new Date(todayNY + 'T00:00:00Z').getTime() - off).toISOString(); })();

  // 最近 7 天流量
  const since7 = new Date(Date.now() - 7 * 86400000).toISOString();
  const since14 = new Date(Date.now() - 14 * 86400000).toISOString();
  const pv14 = await all<any>((a, b) => admin.from('page_views').select('path, ref, vid, created_at').gte('created_at', since14).order('created_at').range(a, b));
  const pvRows = pv14.filter((r) => r.created_at >= since7);
  const isSearch = (r: string) => /google|bing|baidu|duckduckgo|yahoo|yandex|sogou|so\.com|360|naver|ecosia|brave|qwant/i.test(r || '');
  const vid7 = new Set<string>(); const vidToday = new Set<string>(); let pvToday = 0; let organic7 = 0;
  const pageCount: Record<string, number> = {}; const refCount: Record<string, number> = {};
  for (const r of pvRows) {
    if (r.vid) vid7.add(r.vid);
    if (r.created_at >= todayISO) { pvToday++; if (r.vid) vidToday.add(r.vid); }
    if (isSearch(r.ref)) organic7++;
    if (r.path) pageCount[r.path] = (pageCount[r.path] || 0) + 1;
    if (r.ref && r.ref !== 'direct' && r.ref !== 'internal') refCount[r.ref] = (refCount[r.ref] || 0) + 1;
  }
  const topPages = Object.entries(pageCount).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([path, n]) => ({ path, n }));
  const topRefs = Object.entries(refCount).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([ref, n]) => ({ ref, n }));
  // 访客用什么设备(12/2 起才开始记,只算记到了的访客)
  const devices: Record<string, number> = {}; const oses: Record<string, number> = {}; let devKnown = 0;
  try { const ids = Array.from(vid7); for (let i = 0; i < ids.length; i += 200) { const { data: kv } = await admin.from('app_kv').select('value').in('key', ids.slice(i, i + 200).map((v) => `dev:${v}`));
      for (const r of kv || []) { const v: any = r.value || {}; devKnown++; devices[v.d === 'm' ? 'mobile' : v.d === 't' ? 'tablet' : 'desktop'] = (devices[v.d === 'm' ? 'mobile' : v.d === 't' ? 'tablet' : 'desktop'] || 0) + 1; oses[v.os || 'other'] = (oses[v.os || 'other'] || 0) + 1; } } } catch {}
  const traffic = { pvToday, uvToday: vidToday.size, pv7d: pvRows.length, uv7d: vid7.size, organic7d: organic7, topPages, topRefs, devices, oses, devKnown };


  const { data: recent } = await admin.from('messages').select('room_id, sender_player_id, sender_type').gte('created_at', since10).limit(5000);
  const activeRoomSet = new Set<string>();
  const activePlayerSet = new Set<string>();
  (recent || []).forEach((m: any) => {
    if (m.room_id) activeRoomSet.add(m.room_id);
    if (m.sender_type === 'player' && m.sender_player_id) activePlayerSet.add(m.sender_player_id);
  });

  const pl = await all<any>((a, b) => admin.from('players').select('user_id, room_id, joined_at').order('joined_at').range(a, b));
  const distinctUsers = new Set(pl.map((p: any) => p.user_id).filter(Boolean)).size;

  // 真实游玩时长:同一房间相邻两条消息隔 ≤10 分钟才算在玩(挂着没关的房间不再把时长拉到几小时)
  const msgs = await all<any>((a, b) => admin.from('messages').select('room_id, created_at').order('created_at').range(a, b));
  const lastAt: Record<string, number> = {}; const active: Record<string, number> = {};
  for (const m of msgs) { const t = new Date(m.created_at).getTime(); const p = lastAt[m.room_id]; if (p && t - p <= 10 * 60000) active[m.room_id] = (active[m.room_id] || 0) + (t - p); lastAt[m.room_id] = t; }
  const durs = Object.values(active).filter((d) => d >= 60000).sort((x, y) => x - y);
  const gamesPlayed = durs.length;
  const totalPlayMinutes = Math.round(durs.reduce((x, y) => x + y, 0) / 60000);
  const avgGameMinutes = durs.length ? Math.round(durs[Math.floor(durs.length / 2)] / 60000) : 0; // 中位数

  // 近 14 天每天的趋势(纽约时间)
  const rooms14 = await all<any>((a, b) => admin.from('rooms').select('id, mode, created_at').gte('created_at', since14).order('created_at').range(a, b));
  const firstSeen: Record<string, string> = {}; for (const p of pl) if (p.user_id && !firstSeen[p.user_id]) firstSeen[p.user_id] = dayNY(p.joined_at);
  const days: Record<string, any> = {};
  for (let i = 13; i >= 0; i--) { const d = dayNY(Date.now() - i * 86400000); days[d] = { day: d, pv: 0, uv: new Set<string>(), organic: 0, rooms: 0, modes: {} as Record<string, number>, players: new Set<string>(), newUsers: 0 }; }
  for (const r of pv14) { const d = days[dayNY(r.created_at)]; if (!d) continue; d.pv++; if (r.vid) d.uv.add(r.vid); if (isSearch(r.ref)) d.organic++; }
  for (const r of rooms14) { const d = days[dayNY(r.created_at)]; if (!d) continue; d.rooms++; d.modes[r.mode || '?'] = (d.modes[r.mode || '?'] || 0) + 1; }
  for (const p of pl) { if (!p.joined_at || p.joined_at < since14) continue; const d = days[dayNY(p.joined_at)]; if (d && p.user_id) d.players.add(p.user_id); }
  for (const day of Object.values(firstSeen)) if (days[day]) days[day].newUsers++;
  const trend = Object.values(days).map((d: any) => ({ day: d.day, pv: d.pv, uv: d.uv.size, organic: d.organic, rooms: d.rooms, modes: d.modes, players: d.players.size, newUsers: d.newUsers }));
  // 各玩法累计局数(不写死玩法列表,新玩法自动出现)
  const allModes = await all<any>((a, b) => admin.from('rooms').select('mode').range(a, b));
  const modeAll: Record<string, number> = {}; for (const r of allModes) modeAll[r.mode || '?'] = (modeAll[r.mode || '?'] || 0) + 1;

  const [
    { count: gamesFinished }, { count: playingRooms }, { count: totalRooms },
    { count: totalMessages }, { count: roomsToday }, { count: playersToday },
    { count: cocN }, { count: soupN }, { count: tdN }, { count: jbsN },
  ] = await Promise.all([
    admin.from('rooms').select('id', { count: 'exact', head: true }).eq('game_state', 'ended'),
    admin.from('rooms').select('id', { count: 'exact', head: true }).eq('game_state', 'playing'),
    admin.from('rooms').select('id', { count: 'exact', head: true }),
    admin.from('messages').select('id', { count: 'exact', head: true }),
    admin.from('rooms').select('id', { count: 'exact', head: true }).gte('created_at', todayISO),
    admin.from('players').select('id', { count: 'exact', head: true }).gte('joined_at', todayISO),
    admin.from('rooms').select('id', { count: 'exact', head: true }).eq('mode', 'coc'),
    admin.from('rooms').select('id', { count: 'exact', head: true }).eq('mode', 'soup'),
    admin.from('rooms').select('id', { count: 'exact', head: true }).eq('mode', 'td'),
    admin.from('rooms').select('id', { count: 'exact', head: true }).eq('mode', 'jbs'),
  ]);

  return NextResponse.json({
    activePlayers: activePlayerSet.size,
    activeRooms: activeRoomSet.size,
    distinctUsers,
    gamesPlayed,
    gamesFinished: gamesFinished || 0,
    playingRooms: playingRooms || 0,
    totalRooms: totalRooms || 0,
    totalMessages: totalMessages || 0,
    totalPlayMinutes,
    avgGameMinutes,
    roomsToday: roomsToday || 0,
    playersToday: playersToday || 0,
    modes: { coc: cocN || 0, soup: soupN || 0, td: tdN || 0, jbs: jbsN || 0 },
    traffic,
    modeAll,
    trend,
  });
}
