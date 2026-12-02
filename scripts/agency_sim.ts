// 侦探社节奏模拟：一个普通玩家 30 天会走到哪
import * as E from '../lib/agency/engine';
import { agencyLevel, FAC } from '../lib/agency/data';
const H = 3600e3; let now = Date.UTC(2026, 11, 1, 12);
const A = E.newAgency(false, now); E.fillBoard(A, now);
const profile = { opensPerDay: Number(process.argv[2] || 3), soupEvery: 1, jbsEvery: 3, cocEvery: 7 };
let credN = 0;
function credit(school: any, mode: string, q = 1, solved = false) { credN++; const born = E.applyCredits(A, [{ key: 'k' + credN, school, q, at: new Date(now).toISOString(), mode, room: 'r' + credN, solvedSoup: solved }], now, false); born.forEach((d) => { d.pending = false; d.name = mode + credN; }); }
function act() {
  E.settle(A, now); E.fillBoard(A, now);
  // 先升级设施，再训练最弱主力，再派案
  for (const f of ['office', 'archive', 'gym'] as const) { const c = FAC[f].cost.at(A.fac[f]); if (c !== undefined && A.cash > c * 1.5) E.build(A, f); }
  let changed = true;
  while (changed) {
    changed = false;
    const idle = A.dets.filter((d) => !d.busy && !d.pending);
    if (!idle.length) break;
    let best: any = null;
    for (const c of A.board) {
      const pairs: any[][] = idle.map((d) => [d]); for (let i = 0; i < idle.length; i++) for (let j = i + 1; j < idle.length; j++) pairs.push([idle[i], idle[j]]);
      for (const t of pairs) { if (t.length > E.teamMax(c)) continue; const p = E.chance(c, t); const v = p * c.cash / Math.sqrt(c.mins) - t.length * 0.3; if (p >= 0.6 && (!best || v > best.v)) best = { c, t, v }; }
    }
    if (best) { E.dispatch(A, best.c.id, best.t.map((d: any) => d.id), now); changed = true; }
    else if (!(A as any)._r || now - (A as any)._r > 3 * 3600e3) { (A as any)._r = now; if (!E.refreshBoard(A, now)) changed = true; }
  }
  while (A.cash > 400) { const d = A.dets.filter((x) => x.school !== 'rookie').sort((a, b) => a.lv - b.lv).at(0) || A.dets[0]; if (E.train(A, d.id)) break; }
}
for (let day = 1; day <= 30; day++) {
  const opens = [9, 13, 18, 22].slice(0, profile.opensPerDay);
  for (const h of opens) { now = Date.UTC(2026, 11, day, h); act(); }
  now = Date.UTC(2026, 11, day, 21);
  if (day % profile.soupEvery === 0) credit('logic', 'soup', 1.1, true);
  if (day % profile.jbsEvery === 0) credit('insight', 'jbs');
  if (day % profile.cocEvery === 0) credit('occult', 'coc', 1.2);
  if ([1, 3, 7, 14, 21, 30].includes(day)) {
    const ok = A.reports.filter((r) => r.ok === 'ok' || r.ok === 'solved').length;
    console.log(`day ${day}: 事务所Lv${agencyLevel(A.rep)} rep ${A.rep} cash ${A.cash} 设施 ${JSON.stringify(A.fac)} 侦探 ${A.dets.map((d) => d.school[0] + d.lv).join(' ')} 进行中 ${A.active.length} 僵局 ${A.stuck.length} 近报告成功 ${ok}/${A.reports.length}`);
  }
}
// 长廊：按这个玩家的侦探，从第 1 关推一周能到哪
import { advanceTrail, stageOf, top3 } from '../lib/agency/trail';
{
  const B: any = JSON.parse(JSON.stringify(A)); B.trail = undefined; const t0 = Date.UTC(2026, 11, 7, 5);
  advanceTrail(B, '2026-12-07', t0); advanceTrail(B, '2026-12-07', t0 + 7 * 86400e3);
  const st = stageOf('2026-12-07', B.trail.stage);
  console.log(`长廊（用第 30 天的阵容跑一整周）：到第 ${B.trail.stage} 关，卡在 ${st.attrs.join('+')} 需要 ${st.need}，现有 ${st.attrs.map((a: any) => top3(B, a)).join('/')}`);
  const C: any = E.newAgency(false, t0); advanceTrail(C, '2026-12-07', t0); advanceTrail(C, '2026-12-07', t0 + 7 * 86400e3); console.log(`只有两个元老：第 ${C.trail.stage} 关`);
}
