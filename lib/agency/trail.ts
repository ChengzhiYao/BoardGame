// 雾港悬案长廊（赛季闯关）：每周一个赛季，所有侦探社从第 1 关开始，侦探自动一关一关往前破。
// 每关考一项属性（Boss 关考两项）：取侦探社里这项最强的 3 个人加起来，不够就卡在这关，直到养出更强的侦探。
// 离线进度同样是打开时补算。纯函数，前后端都能用。
import { ATTRS, Attr } from './data';
import { rng, statOf, type Agency } from './engine';

export const STAGE_MIN = 5, BOSS_MIN = 20;
export type Stage = { n: number; attrs: Attr[]; need: number; boss: boolean; mins: number; title: string; titleEn: string };
export type Trail = { season: string; stage: number; at: number; best?: number };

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

// 从上次结算的时间推到现在；返回这次破了几个 Boss（发赏金用）
export function advanceTrail(A: Agency & { trail?: Trail }, season: string, now: number): { bosses: number; cash: number } {
  if (!A.trail || A.trail.season !== season) A.trail = { season, stage: 1, at: now };
  const T = A.trail; let bosses = 0, cash = 0; let guard = 0;
  while (guard++ < 3000) {
    const st = stageOf(season, T.stage);
    if (!canPass(A, st)) { T.at = now; break; } // 卡关：时间不攒着，养强了从那一刻重新计时
    const done = T.at + st.mins * 60e3;
    if (done > now) break;
    T.at = done; T.stage++;
    if (st.boss) { bosses++; cash += 20 + Math.round(st.n / 4); }
  }
  T.best = Math.max(T.best || 0, T.stage);
  A.cash += cash;
  return { bosses, cash };
}
// 地图上的 NPC 老牌事务所：按赛季过去的时间匀速往前走（速度各不相同），让人少时地图也热闹
export const TRAIL_NPC: [string, string, number][] = [['苏格兰场雾港分局', 'Scotland Yard, Harbor', 1.2], ['黑猫侦探社', 'Black Cat Agency', 0.9], ['红磨坊事务所', 'Red Mill Investigations', 0.65], ['老钟表匠调查所', 'Old Clockmaker', 0.45], ['灰鸦私家侦探', 'Grey Crow PI', 0.3], ['圣玛丽夜班互助会', 'St. Mary Night Watch', 0.15]];
export function npcStage(season: string, now: number, speed: number) {
  const hours = Math.max(0, (now - Date.parse(season + 'T05:00:00Z')) / 3600e3);
  return 1 + Math.floor(Math.pow(hours, 0.82) * 2.2 * speed);
}
