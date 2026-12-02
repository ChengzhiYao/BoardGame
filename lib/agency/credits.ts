// 侦探社 · 从玩过的局里找能入账的（服务端）。不挂在各玩法的结算里，打开侦探社时补扫最近 30 天。
// 防刷：必须真的打到结局 / 揭晓，并且自己发过几句话；每个流派每天最多算 DAILY_CAP 局（engine 里管）。
import type { Credit } from './engine';
import { MODE_SCHOOL } from './data';

const END: Record<string, string[]> = { coc: ['ending'], jbs: ['jbs_reveal'], botc: ['botc_reveal'] };
const MIN_MSGS: Record<string, number> = { soup: 3, jbs: 3, botc: 3, coc: 4, dnd: 4 };

export async function scanCredits(admin: any, userId: string, credited: Set<string>): Promise<Credit[]> {
  const since = new Date(Date.now() - 30 * 86400e3).toISOString();
  const { data: ps } = await admin.from('players').select('id, room_id').eq('user_id', userId).gte('joined_at', since).order('joined_at', { ascending: false }).limit(200);
  const mine = (ps || []).filter((p: any) => !credited.has(`r:${p.room_id}`));
  if (!mine.length) return [];
  const roomIds = Array.from(new Set(mine.map((p: any) => p.room_id)));
  const { data: rs } = await admin.from('rooms').select('id, name, mode, game_state, created_at, last_active, daily_day').in('id', roomIds).in('mode', Object.keys(MODE_SCHOOL));
  const rooms = rs || [];
  if (!rooms.length) return [];
  const ids = rooms.map((r: any) => r.id);
  const pids = mine.filter((p: any) => ids.includes(p.room_id)).map((p: any) => p.id);
  const [{ data: said }, { data: ends }, { data: pz }] = await Promise.all([
    admin.from('messages').select('room_id').in('room_id', ids).in('sender_player_id', pids).eq('sender_type', 'player').limit(8000),
    admin.from('messages').select('room_id, payload, created_at').in('room_id', ids).in('payload->>type', ['ending', 'jbs_reveal', 'botc_reveal']).limit(500),
    admin.from('soup_puzzles').select('room_id, status, title').in('room_id', ids),
  ]);
  const n: Record<string, number> = {}; (said || []).forEach((m: any) => { n[m.room_id] = (n[m.room_id] || 0) + 1; });
  const endAt: Record<string, string> = {}; (ends || []).forEach((m: any) => { const r = rooms.find((x: any) => x.id === m.room_id); if (r && (END[r.mode] || []).includes(m.payload?.type)) endAt[m.room_id] = m.created_at; });
  const soup: Record<string, string> = {}; const ptitle: Record<string, string> = {}; (pz || []).forEach((p: any) => { soup[p.room_id] = p.status; ptitle[p.room_id] = p.title; });

  const out: Credit[] = [];
  const nameOf = (r: any) => String(ptitle[r.id] || r.name || '').replace(/(的|'s)?\s*(海龟汤|跑团|剧本杀|房间|Room|Soup|Game)$/i, '').trim().slice(0, 30);
  for (const r of rooms) {
    const said = n[r.id] || 0; const school = MODE_SCHOOL[r.mode];
    const at = String(r.last_active || r.created_at);
    if (r.mode === 'soup') {
      const st = soup[r.id];
      if (st === 'solved' && said >= MIN_MSGS.soup) out.push({ key: `r:${r.id}`, school, q: (said <= 8 ? 1.4 : said <= 20 ? 1.1 : 0.9) + (r.daily_day ? 0.2 : 0), at, mode: 'soup', room: r.id, title: nameOf(r), solvedSoup: true });
      else if (st === 'revealed' && said >= 5) out.push({ key: `r:${r.id}`, school, q: 0.5, at, mode: 'soup', room: r.id });
    } else if (r.mode === 'dnd') {
      if (r.game_state === 'ended' && said >= MIN_MSGS.dnd) out.push({ key: `r:${r.id}`, school, q: 1, at, mode: 'dnd', room: r.id, title: nameOf(r) });
    } else if (endAt[r.id] && said >= (MIN_MSGS[r.mode] || 3)) {
      out.push({ key: `r:${r.id}`, school, q: r.mode === 'coc' ? 1.2 : 1, at: endAt[r.id], mode: r.mode, room: r.id, title: nameOf(r) });
    }
  }
  return out;
}

// 给人设生成用的那一局的内容
export async function roomContext(admin: any, userId: string, mode: string, roomId: string): Promise<{ title: string; text: string; lang: 'zh' | 'en' }> {
  const { data: r } = await admin.from('rooms').select('name, language, campaign_id').eq('id', roomId).maybeSingle();
  const lang: 'zh' | 'en' = r?.language === 'en' ? 'en' : 'zh';
  let title = String(r?.name || '').replace(/(的|'s)?\s*(海龟汤|跑团|剧本杀|房间|Room|Soup|Game)$/i, '').trim();
  let text = '';
  try {
    if (mode === 'soup') {
      const { data: p } = await admin.from('soup_puzzles').select('id, title, surface').eq('room_id', roomId).maybeSingle();
      const { data: b } = p ? await admin.from('soup_bottoms').select('bottom').eq('puzzle_id', p.id).maybeSingle() : { data: null };
      title = p?.title || title;
      text = `汤面：${String(p?.surface || '').replace(/^【汤面】/, '').replace(/\n\n你们可以提是非题[\s\S]*$/, '').slice(0, 500)}\n汤底：${String(b?.bottom || '').slice(0, 700)}`;
    } else {
      if (mode === 'coc' && r?.campaign_id) { const { data: c } = await admin.from('campaigns').select('title').eq('id', r.campaign_id).maybeSingle(); if (c?.title) title = c.title; }
      const { data: me } = await admin.from('players').select('id').eq('room_id', roomId).eq('user_id', userId).limit(1);
      const pid = me?.[0]?.id;
      if (mode === 'coc' && pid) { const { data: ch } = await admin.from('characters').select('name, occupation, san_current, hp_current').eq('player_id', pid).maybeSingle(); if (ch) text += `玩家的调查员：${ch.name}（${ch.occupation || ''}），结局时理智 ${ch.san_current}、生命 ${ch.hp_current}\n`; }
      const types = mode === 'coc' ? ['ending'] : mode === 'jbs' ? ['jbs_reveal', 'jbs_role'] : mode === 'botc' ? ['botc_reveal'] : [];
      if (types.length) {
        const { data: ms } = await admin.from('messages').select('content, payload').eq('room_id', roomId).in('payload->>type', types).order('created_at', { ascending: false }).limit(3);
        for (const m of ms || []) text += String(m.content || '').slice(0, 700) + '\n';
      }
      if (!text) { const { data: ms } = await admin.from('messages').select('content').eq('room_id', roomId).eq('sender_type', 'kp').order('created_at', { ascending: false }).limit(3); text = (ms || []).map((m: any) => String(m.content || '').slice(0, 400)).join('\n'); }
    }
  } catch {}
  return { title: title.slice(0, 40), text: text.slice(0, 1800), lang };
}
