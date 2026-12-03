// 雾港悬案长廊（赛季闯关）：每周一个赛季，所有侦探社从第 1 关开始。普通关侦探自己一关一关往前破（放着不管也走）；
// 每 10 关一个 Boss 拦路：自动停下，等玩家点「挑战」看一场十几秒的对决（两边扣血），赢了才往下走。
// 每关考一项属性（Boss 关考两项）：取侦探社里这项最强的 3 个人加起来，不够就卡在这关，直到养出更强的侦探。
// 离线进度同样是打开时补算。纯函数，前后端都能用。
import { ATTRS, Attr } from './data';
import { rng, statOf, type Agency } from './engine';

export const STAGE_MIN = 5, BOSS_MIN = 20;
export type Stage = { n: number; attrs: Attr[]; need: number; boss: boolean; mins: number; title: string; titleEn: string };
export type Trail = { season: string; stage: number; at: number; best?: number; gate?: boolean; cool?: number; boost?: number; tries?: number; lastFight?: number };
export const COOL_MIN = 15, BOOST = 1.1;

const BOSS_ZH = ['码头幽灵', '钟楼怪人', '剧院魅影', '红磨坊毒师', '灯塔守夜人', '疗养院院长', '马戏团驯兽师', '大使馆间谍', '渔村祭司', '银行金库大盗'];
const BOSS_EN = ['Dock Phantom', 'Clock Tower Fiend', 'Theater Phantom', 'Red Mill Poisoner', 'Lighthouse Keeper', 'Sanatorium Director', 'Ringmaster', 'Embassy Spy', 'Village Priest', 'Vault Thief'];

export function stageOf(season: string, n: number): Stage {
  const r = rng(`trail:${season}:${n}`);
  const boss = n % 10 === 0;
  const a1 = ATTRS.at(Math.floor(r() * 4)) as Attr;
  let a2 = ATTRS.at(Math.floor(r() * 4)) as Attr; if (a2 === a1) a2 = ATTRS.at((ATTRS.indexOf(a1) + 1) % 4) as Attr;
  // 难度：前面很快，越往后越陡；Boss 关要两项都过
  const base = 6 + n * 0.3 + Math.pow(n, 1.15) * 0.04;
  const need = Math.round(boss ? base * 1.15 : base);
  const k = Math.floor(n / 10) % BOSS_ZH.length;
  return { n, attrs: boss ? [a1, a2] : [a1], need, boss, mins: boss ? BOSS_MIN : STAGE_MIN, title: boss ? `第 ${n} 关 · ${BOSS_ZH.at(k)}` : `第 ${n} 关`, titleEn: boss ? `Stage ${n} · ${BOSS_EN.at(k)}` : `Stage ${n}` };
}
// 这项属性最强的 3 名侦探加起来
export function top3(A: Agency, a: Attr) { return A.dets.filter((d) => !d.pending).map((d) => statOf(d, a)).sort((x, y) => y - x).slice(0, 3).reduce((s, v) => s + v, 0); }
export function canPass(A: Agency, st: Stage) { return st.attrs.every((a) => top3(A, a) >= st.need); }

// 从上次结算的时间推到现在：普通关自动往前破，走到 Boss 关就停下等玩家来挑战
export function advanceTrail(A: Agency & { trail?: Trail }, season: string, now: number): { bosses: number; cash: number; cleared: number } {
  if (!A.trail || A.trail.season !== season) A.trail = { season, stage: 1, at: now };
  const T = A.trail; let cleared = 0, cash = 0; let guard = 0;
  while (guard++ < 3000) {
    const st = stageOf(season, T.stage);
    if (st.boss) { if (!T.gate) { T.gate = true; T.at = now; } break; } // Boss 拦路：等玩家点挑战
    T.gate = false;
    if (!canPass(A, st)) { T.at = now; break; } // 卡关：时间不攒着，养强了从那一刻重新计时
    const done = T.at + st.mins * 60e3;
    if (done > now) break;
    T.at = done; T.stage++; cleared++; cash += 2;
  }
  T.best = Math.max(T.best || 0, T.stage);
  A.cash += cash;
  return { bosses: 0, cash, cleared };
}

// 不改原数据，看看现在是不是停在 Boss 前（给小侦探气泡、提醒邮件用）
export function bossWaiting(A: Agency & { trail?: Trail }, season: string, now: number): { n: number; zh: string; en: string; cool: number } | null {
  if (!A.trail || A.trail.season !== season) return null;
  const C: any = { ...A, cash: 0, trail: { ...A.trail } }; advanceTrail(C, season, now);
  const T = C.trail; if (!T.gate) return null; const st = stageOf(season, T.stage); if (!st.boss) return null;
  const k = Math.floor(st.n / 10) % BOSS_ZH.length; return { n: st.n, zh: BOSS_ZH.at(k)!, en: BOSS_EN.at(k)!, cool: T.cool && T.cool > now ? T.cool : 0 };
}
// 什么时候会走到下一个 Boss 关（卡关、已经停在 Boss 前就是 null）
export function gateEta(A: Agency & { trail?: Trail }, season: string, now: number): number | null {
  const T = A.trail; if (!T || T.season !== season || T.gate) return null;
  let at = Math.max(T.at, now - 1), n = T.stage;
  for (let i = 0; i < 30; i++) { const st = stageOf(season, n); if (st.boss) return at; if (!canPass(A, st)) return null; at += st.mins * 60e3; n++; }
  return null;
}

// ——— Boss 对决 ———
// 出战的 3 人：按这关考的属性加起来最强的 3 个
export function squadFor(A: Agency, st: Stage) {
  return A.dets.filter((d) => !d.pending).map((d) => ({ d, v: st.attrs.reduce((s, a) => s + statOf(d, a), 0) })).sort((x, y) => y.v - x.v).slice(0, 3).map((x) => x.d);
}
// 实力比：每项「最强 3 人之和 / 要求」取最弱那项；玩一局回来有灵感加成
export function ratioOf(A: Agency & { trail?: Trail }, st: Stage) { return Math.min(...st.attrs.map((a) => top3(A, a) / st.need)) * (A.trail?.boost ? BOOST : 1); }
export function winChance(r: number) { return Math.max(0.04, Math.min(0.97, 0.62 + (r - 1) * 2.8)); }
export function oddsLabel(p: number): 'high' | 'mid' | 'low' { return p >= 0.8 ? 'high' : p >= 0.45 ? 'mid' : 'low'; }

const LINES: Record<Attr, [string, string][]> = {
  logic: [['时间线对不上，你在撒谎', 'Your timeline doesn’t add up'], ['钥匙只有三把，排除法', 'Only three keys — process of elimination'], ['怀表停在 9:14，破绽', 'The watch stopped at 9:14 — gotcha'], ['这封信是左手写的', 'This letter was written left-handed']],
  insight: [['你的眼神出卖了你', 'Your eyes give you away'], ['你在护着谁？', 'Who are you protecting?'], ['他提到她时手在抖', 'His hand shakes at her name'], ['这句话你排练过', 'You rehearsed that line']],
  nerve: [['灯灭了也别慌', 'Lights out — stay calm'], ['这种把戏吓不到我', 'That trick won’t scare me'], ['顶住，别退', 'Hold the line'], ['盯着他的影子', 'Watch his shadow']],
  might: [['一把按住！', 'Pinned him!'], ['追上屋顶', 'Chase across the rooftops'], ['撞开那扇门', 'Kick the door in'], ['截住马车', 'Cut off the carriage']],
};
const FOE: [string, string][] = [['伪造不在场证明', 'Forged alibi'], ['烟雾弹', 'Smoke bomb'], ['反咬一口', 'Turns the blame'], ['威胁证人', 'Threatens the witness'], ['销毁证据', 'Destroys evidence'], ['冷笑：证据呢？', 'Sneers: proof?']];
export type Hit = { t: number; who: string; to: string; dmg: number; crit?: boolean; zh: string; en: string; school?: string };
export type Fight = { win: boolean; stage: number; titleZh: string; titleEn: string; foe: string; foeEn: string; squad: { id: string; name: string; school: string; look?: any; gear?: any }[]; hits: Hit[]; dur: number; p: number; cash: number };

function script(A: Agency, st: Stage, win: boolean, seed: string): { hits: Hit[]; dur: number } {
  const r = rng(seed); const sq = squadFor(A, st);
  const dur = (st.n >= 50 ? 18000 : 15000) + Math.floor(r() * 2500);
  const nOurs = 7 + Math.floor(r() * 3), nFoe = 5 + Math.floor(r() * 2);
  const toFoe = win ? 100 : 55 + Math.floor(r() * 35), toUs = win ? 40 + Math.floor(r() * 45) : 100;
  const split = (n: number, total: number) => { const w = Array.from({ length: n }, () => 0.5 + r()); const s = w.reduce((a, b) => a + b, 0); const v = w.map((x) => Math.max(1, Math.round((x / s) * total))); v[n - 1] += total - v.reduce((a, b) => a + b, 0); return v; };
  const ours = split(nOurs, toFoe), foes = split(nFoe, toUs);
  // 排顺序：开局我方先手，最后一击给赢的一方
  const seq: ('o' | 'f')[] = []; let i = nOurs - 1, j = nFoe - 1; // 留最后一下
  while (i > 0 || j > 0) { if (j > 0 && (i <= 0 || r() < j / (i + j))) { seq.push('f'); j--; } else { seq.push('o'); i--; } }
  if (seq[0] === 'f') { const k = seq.indexOf('o'); if (k > 0) { seq[k] = 'f'; seq[0] = 'o'; } }
  seq.push(win ? 'f' : 'o'); seq.push(win ? 'o' : 'f');
  const hits: Hit[] = []; let oi = 0, fi = 0; const gap = (dur - 2500) / seq.length;
  seq.forEach((k, n) => {
    const t = 1200 + Math.round(n * gap + (r() - 0.5) * gap * 0.35);
    if (k === 'o') { const d = sq.length ? sq[Math.floor(r() * sq.length)] : null; const a = st.attrs[Math.floor(r() * st.attrs.length)]; const L = LINES[a][Math.floor(r() * 4)]; const dmg = ours[oi++]; hits.push({ t, who: d?.id || 'x', to: 'foe', dmg, crit: dmg >= 18, zh: L[0], en: L[1], school: d?.school }); }
    else { const L = FOE[Math.floor(r() * FOE.length)]; const tgt = sq.length ? sq[Math.floor(r() * sq.length)].id : 'x'; hits.push({ t, who: 'foe', to: tgt, dmg: foes[fi++], zh: L[0], en: L[1] }); }
  });
  return { hits, dur };
}

// 玩家点「挑战」：当场掷骰决定输赢，再生成一段对应的对决脚本给前端播
export function fightBoss(A: Agency & { trail?: Trail }, season: string, now: number): { err?: string; fight?: Fight } {
  const T = A.trail; if (!T || T.season !== season) return { err: 'none' };
  const st = stageOf(season, T.stage); if (!st.boss || !T.gate) return { err: 'nogate' };
  if (T.cool && T.cool > now) return { err: 'cool' };
  const p = winChance(ratioOf(A, st)); const seed = `fight:${season}:${st.n}:${T.tries || 0}:${now}`;
  const win = rng(seed + ':roll')() < p;
  const { hits, dur } = script(A, st, win, seed);
  const k = Math.floor(st.n / 10) % BOSS_ZH.length; let cash = 0;
  if (win) { cash = 20 + Math.round(st.n / 4); A.cash += cash; T.stage++; T.gate = false; T.at = now + dur; T.tries = 0; T.cool = 0; T.best = Math.max(T.best || 0, T.stage); }
  else { T.tries = (T.tries || 0) + 1; T.cool = now + COOL_MIN * 60e3; }
  T.boost = 0; T.lastFight = now;
  const squad = squadFor(A, st).map((d) => ({ id: d.id, name: d.name, school: d.school, look: (d as any).look, gear: (d as any).gear }));
  return { fight: { win, stage: st.n, titleZh: st.title, titleEn: st.titleEn, foe: BOSS_ZH.at(k)!, foeEn: BOSS_EN.at(k)!, squad, hits, dur, p, cash } };
}
// 玩了一局（入账了新的局）：输了的冷却立刻解除，下一次挑战带 10% 灵感加成
export function inspire(A: Agency & { trail?: Trail }) { const T = A.trail; if (!T || !T.gate) return; T.cool = 0; T.boost = 1; }
// 地图上的 NPC 老牌事务所：按赛季过去的时间匀速往前走（速度各不相同），让人少时地图也热闹
export const TRAIL_NPC: [string, string, number][] = [['苏格兰场雾港分局', 'Scotland Yard, Harbor', 1.2], ['黑猫侦探社', 'Black Cat Agency', 0.9], ['红磨坊事务所', 'Red Mill Investigations', 0.65], ['老钟表匠调查所', 'Old Clockmaker', 0.45], ['灰鸦私家侦探', 'Grey Crow PI', 0.3], ['圣玛丽夜班互助会', 'St. Mary Night Watch', 0.15]];
export function npcStage(season: string, now: number, speed: number) {
  const hours = Math.max(0, (now - Date.parse(season + 'T05:00:00Z')) / 3600e3);
  return 1 + Math.floor(Math.pow(hours, 0.82) * 2.2 * speed);
}
