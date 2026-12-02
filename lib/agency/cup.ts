// 雾港侦探杯：每周一届的侦探社对抗赛（纯函数）。
// 玩家挑 3 名侦探报名；每天晚上开一轮，每个参赛社随机碰 3 个对手（真人社 + 雾港的 NPC 老牌事务所，人少也打得起来），
// 每场抽一种案子（两项属性），三人属性加起来再乘运气比高低：赢 3 分、平 1 分。周日晚上最后一轮打完结算，前三名拿称号。
import { ATTRS, Attr } from './data';
import { rng, statOf, type Agency, type Det } from './engine';

export type Entry = { id: string; name: string; npc?: boolean; power: Record<Attr, number>; crew: string[] };
export type Match = { day: string; a: string; b: string; attrs: Attr[]; sa: number; sb: number; win: string | null };
export type Cup = { week: string; entries: Record<string, { name: string; npc?: boolean; pts: number; w: number; d: number; l: number; crew: string[] }>; matches: Match[]; rounds: string[]; final?: { id: string; name: string; rank: number }[] };

export const TITLES = [
  { zh: '雾港最强侦探社', en: 'Finest Agency in Fog Harbor', color: '#e6c76e' },
  { zh: '银烟斗', en: 'Silver Pipe', color: '#c9ced6' },
  { zh: '铜放大镜', en: 'Bronze Lens', color: '#c98a5a' },
];

const NPC: [string, string][] = [['苏格兰场雾港分局', 'Scotland Yard, Harbor Branch'], ['红磨坊事务所', 'Red Mill Investigations'], ['黑猫侦探社', 'Black Cat Agency'], ['老钟表匠调查所', 'Old Clockmaker Inquiries'], ['灰鸦私家侦探', 'Grey Crow Private Eyes'], ['圣玛丽夜班互助会', 'St. Mary Night Watch']];

export function powerOf(ds: Det[]): Record<Attr, number> {
  return Object.fromEntries(ATTRS.map((a) => [a, ds.reduce((n, d) => n + statOf(d, a), 0)])) as Record<Attr, number>;
}
export function entryOf(userId: string, A: Agency): Entry | null {
  const ids = (A as any).squad?.ids as string[] | undefined;
  const ds = A.dets.filter((d) => (ids || []).includes(d.id) && !d.pending);
  if (!ds.length) return null;
  return { id: userId, name: A.name, power: powerOf(ds), crew: ds.map((d) => d.name) };
}
// NPC 的实力跟着这周真人参赛者的中位数走，上下浮动，保证有输有赢
export function npcEntries(week: string, real: Entry[]): Entry[] {
  const tot = real.map((e) => ATTRS.reduce((n, a) => n + e.power[a], 0)).sort((a, b) => a - b);
  const mid = tot.length ? tot[Math.floor(tot.length / 2)] : 90;
  const need = Math.max(3, 6 - real.length);
  return NPC.slice(0, need).map(([zh, en], i) => {
    const r = rng(`npc:${week}:${i}`); const k = 0.75 + r() * 0.5; const per = (mid * k) / 4;
    const power = Object.fromEntries(ATTRS.map((a) => [a, Math.round(per * (0.7 + r() * 0.6))])) as Record<Attr, number>;
    return { id: `npc${i}`, name: `${zh}|${en}`, npc: true, power, crew: [] };
  });
}

export function playRound(cup: Cup, day: string, entries: Entry[]) {
  if (cup.rounds.includes(day) || entries.length < 2) return;
  for (const e of entries) {
    const cur = cup.entries[e.id];
    cup.entries[e.id] = { name: e.name, npc: e.npc, pts: cur?.pts || 0, w: cur?.w || 0, d: cur?.d || 0, l: cur?.l || 0, crew: e.crew };
  }
  const r = rng(`cup:${cup.week}:${day}`);
  const order = entries.slice().sort(() => r() - 0.5);
  const played = new Set<string>();
  // 每个参赛社打 3 场（人少时就是循环里随机配）
  for (const a of order) {
    let n = cup.matches.filter((m) => m.day === day && (m.a === a.id || m.b === a.id)).length;
    const opps = entries.filter((b) => b.id !== a.id).sort(() => r() - 0.5);
    for (const b of opps) {
      if (n >= 3) break;
      const key = [a.id, b.id].sort().join('|'); if (played.has(key)) continue;
      const bn = cup.matches.filter((m) => m.day === day && (m.a === b.id || m.b === b.id)).length; if (bn >= 3) continue;
      played.add(key); n++;
      const a1 = ATTRS.at(Math.floor(r() * 4)) as Attr; let a2 = ATTRS.at(Math.floor(r() * 4)) as Attr; if (a2 === a1) a2 = ATTRS.at((ATTRS.indexOf(a1) + 1) % 4) as Attr;
      const sa = Math.round((a.power[a1] + a.power[a2]) * (0.8 + r() * 0.4)), sb = Math.round((b.power[a1] + b.power[a2]) * (0.8 + r() * 0.4));
      const win = Math.abs(sa - sb) <= Math.max(2, (sa + sb) * 0.03) ? null : sa > sb ? a.id : b.id;
      cup.matches.push({ day, a: a.id, b: b.id, attrs: [a1, a2], sa, sb, win });
      const EA = cup.entries[a.id], EB = cup.entries[b.id];
      if (!win) { EA.pts += 1; EB.pts += 1; EA.d++; EB.d++; }
      else { const W = win === a.id ? EA : EB, Lo = win === a.id ? EB : EA; W.pts += 3; W.w++; Lo.l++; }
    }
  }
  cup.rounds.push(day);
}
export function standings(cup: Cup) {
  return Object.entries(cup.entries).map(([id, e]) => ({ id, ...e })).sort((a, b) => b.pts - a.pts || b.w - a.w || a.l - b.l);
}
