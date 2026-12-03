// 侦探社引擎：纯函数，不碰数据库。离线进度靠「打开时补算」：案子记开始/结束时间，打开时把到点的结算掉。
// 随机数全部用案件 id 做种子，同一个案子不管什么时候结算结果都一样（刷新页面不能重抽）。
import { type Item, type DecorSlot, type GearSlot, rollDrops, decorDef, trophyDef, TROPHY_SLOTS } from './items';
import { ATTRS, Attr, School, SCHOOLS, MAX_LV, xpNeed, agencyLevel, FAC, Fac, TRAIN_COST, CREDIT_XP, DAILY_CAP, nextRecruitAt, VOICES, type Look, PLACES, EVENTS, STARTERS } from './data';

export type Det = {
  id: string; school: School; name: string; lv: number; xp: number;
  bio: string; quirk: string; line: string;
  origin?: { mode: string; room: string; title: string; at: string }; look?: Look;
  busy?: string; focus?: boolean; pending?: boolean; born: number; voice?: string;
  gear?: Partial<Record<GearSlot, string>>; bonus?: Partial<Record<Attr, number>>;
};
export type Case = {
  id: string; t: number; theme: Attr; title: string; titleEn: string;
  need: Partial<Record<Attr, number>>; mins: number; cash: number; rep: number; xp: number;
  big?: string; tut?: boolean; echo?: { room: string; title: string; until: number }; team?: string[]; start?: number; end?: number; p?: number; stuckAt?: number;
};
export type Report = { id: string; title: string; titleEn: string; ok: 'ok' | 'fail' | 'stuck' | 'solved'; cash: number; rep: number; xp: number; team: string[]; at: number; seen?: boolean };
export type Credit = { key: string; school: School; q: number; at: string; mode: string; room: string; title?: string; solvedSoup?: boolean };
export type Agency = {
  v: 1; name: string; en: boolean; cash: number; rep: number;
  fac: Record<Fac, number>; dets: Det[]; board: Case[]; active: Case[]; stuck: Case[]; reports: Report[];
  seq: number; boardAt: number; bigWeek?: string; credited: string[];
  tally: Partial<Record<School, number>>; recruited?: Partial<Record<School, number>>; day: { d: string; n: Partial<Record<School, number>> };
  createdAt: number; scanned?: boolean; tut?: boolean;
  squad?: { week: string; ids: string[] }; titles?: { week: string; rank: number }[]; trail?: { season: string; stage: number; at: number; best?: number; gate?: boolean; cool?: number; boost?: number; tries?: number; lastFight?: number };
};

// —— 随机数
function hash(s: string) { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function rng(seed: string) { let a = hash(seed); return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const r01 = (seed: string) => rng(seed)();
const pick = <T,>(r: () => number, xs: T[]) => xs.at(Math.floor(r() * xs.length)) as T;

// —— 侦探属性
export function statOf(d: Det, a: Attr) { const s = SCHOOLS[d.school]; return Math.round(s.base[a] + s.grow[a] * (d.lv - 1)) + (d.bonus?.[a] || 0); }
export function teamStat(ds: Det[], a: Attr) { return ds.reduce((n, d) => n + statOf(d, a), 0); }
export function chance(c: Case, ds: Det[]) {
  if (!ds.length) return 0;
  let r = Infinity;
  for (const a of ATTRS) { const need = c.need[a]; if (need) r = Math.min(r, teamStat(ds, a) / need); }
  if (r === Infinity) r = 1;
  let p = r >= 1 ? 0.85 + 0.45 * (r - 1) : 0.08 + 0.77 * r * r;
  if (c.echo && ds.some((d) => d.origin?.room === c.echo?.room)) p += 0.2; // 亲历过那一局的侦探办它的余波更有把握
  return Math.max(0.05, Math.min(0.98, Math.round(p * 100) / 100));
}
export const teamMax = (c: Case) => (c.big ? 3 : 2);

function gainXp(d: Det, xp: number) {
  d.xp += Math.round(xp);
  while (d.lv < MAX_LV && d.xp >= xpNeed(d.lv)) { d.xp -= xpNeed(d.lv); d.lv++; }
  if (d.lv >= MAX_LV) d.xp = 0;
}

// —— 新建
export function newAgency(en: boolean, now: number): Agency {
  const dets: Det[] = STARTERS(en).map((s) => ({ ...s, lv: 1, xp: 0, born: now }));
  return {
    v: 1, name: en ? 'My Detective Agency' : '我的侦探社', en, cash: 100, rep: 0,
    fac: { archive: 0, office: 0, gym: 0 }, dets, board: [], active: [], stuck: [], reports: [],
    seq: 0, boardAt: now, credited: [], tally: {}, day: { d: '', n: {} }, createdAt: now,
  };
}

// —— 案件生成
const MINS = [0, 20, 45, 90, 180, 300, 480, 600, 720, 720, 720, 720, 720];
export function weekKey(now: number) { const d = new Date(now); const day = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - day); return d.toISOString().slice(0, 10); }
function makeCase(A: Agency, r: () => number, t: number, opt: { big?: string; tut?: boolean } = {}): Case {
  const theme = opt.tut ? 'logic' : pick(r, ATTRS);
  const place = pick(r, PLACES); const ev = pick(r, EVENTS[theme]);
  const prim = 4 + 6 * t;
  const need: Partial<Record<Attr, number>> = {};
  if (opt.big) { for (const a of ATTRS) need[a] = Math.round(prim * 0.75); }
  else {
    need[theme] = prim;
    if (t >= 3) { const sec = pick(r, ATTRS.filter((a) => a !== theme)); need[sec] = Math.round(prim * 0.5); }
  }
  const mins = opt.tut ? 1 : opt.big ? 720 : MINS.at(Math.min(t, MINS.length - 1)) || 720;
  let cash = Math.round(20 * t * (1 + mins / 180)); let rep = 4 * t + (mins >= 180 ? 2 * t : 0); let xp = 12 * t;
  if (opt.big) { cash *= 3; rep *= 3; xp *= 2; }
  A.seq++;
  return {
    id: `c${A.seq}-${Math.floor(r() * 1e6).toString(36)}`, t, theme, need, mins, cash, rep, xp,
    title: opt.big ? `【本周大案】${place[0]}${ev[0]}` : `${place[0]}${ev[0]}`,
    titleEn: opt.big ? `Case of the Week: The ${ev[1]} at ${place[1]}` : `The ${ev[1]} at ${place[1]}`,
    ...(opt.big ? { big: opt.big } : {}), ...(opt.tut ? { tut: true } : {}),
  };
}
// 余波委托：根据你刚玩过的那一局生成，48 小时内有效，赏金翻倍
const PRIMARY: Record<School, Attr> = { rookie: 'logic', logic: 'logic', insight: 'insight', occult: 'nerve', action: 'might' };
export function echoCase(A: Agency, c: Credit, now: number): Case | null {
  if (!c.title || A.board.filter((x) => x.echo).length >= 2) return null;
  const r = rng(`echo:${c.key}`);
  const t = Math.max(2, agencyLevel(A.rep) + 1);
  const theme = PRIMARY[c.school]; const prim = 4 + 6 * t;
  const sec = pick(r, ATTRS.filter((a) => a !== theme));
  const mins = MINS.at(Math.min(t, MINS.length - 1)) || 720;
  A.seq++;
  return {
    id: `e${A.seq}-${Math.floor(r() * 1e6).toString(36)}`, t, theme, need: { [theme]: prim, [sec]: Math.round(prim * 0.4) }, mins,
    cash: Math.round(40 * t * (1 + mins / 180)), rep: 8 * t, xp: 24 * t,
    title: `《${c.title}》余波`, titleEn: `Aftermath: ${c.title}`, echo: { room: c.room, title: c.title, until: now + 48 * 3600e3 },
  };
}
export function slots(A: Agency) { return FAC.archive.val(A.fac.archive); }
export function rosterCap(A: Agency) { return FAC.office.val(A.fac.office); }

export function fillBoard(A: Agency, now: number) {
  A.dets.forEach(ensureLook);
  const L = agencyLevel(A.rep);
  const r = rng(`${A.createdAt}:${A.seq}`);
  if (!A.tut) { A.board.unshift(makeCase(A, r, 1, { tut: true })); A.tut = true; }
  while (A.board.filter((c) => !c.big && !c.echo).length < slots(A)) {
    const t = Math.max(1, Math.min(12, L - 1 + Math.floor(r() * 3)));
    A.board.push(makeCase(A, r, t));
  }
  const wk = weekKey(now);
  if (L >= 2 && A.bigWeek !== wk && !A.board.some((c) => c.big === wk) && !A.active.some((c) => c.big === wk)) {
    A.board.push(makeCase(A, r, L + 2, { big: wk }));
  }
  // 过期的大案（上周没接）和过期的余波委托拿掉
  A.board = A.board.filter((c) => (!c.big || c.big === wk) && (!c.echo || c.echo.until > now));
}

export function refreshBoard(A: Agency, now: number): string | null {
  const free = now - A.boardAt >= 4 * 3600e3;
  if (!free) { if (A.cash < 20) return 'cash'; A.cash -= 20; }
  A.board = A.board.filter((c) => c.big); A.boardAt = now; fillBoard(A, now); return null;
}

// —— 结算到点的案子
function report(A: Agency, c: Case, ok: Report['ok'], cash: number, rep: number, xp: number, at: number) {
  A.reports.unshift({ id: `r${c.id}`, title: c.title, titleEn: c.titleEn, ok, cash, rep, xp, team: c.team || [], at });
  A.reports = A.reports.slice(0, 30);
}
export function settle(A: Agency, now: number) {
  const due = A.active.filter((c) => (c.end || 0) <= now).sort((a, b) => (a.end || 0) - (b.end || 0));
  for (const c of due) {
    const team = A.dets.filter((d) => (c.team || []).includes(d.id));
    team.forEach((d) => { if (d.busy === c.id) d.busy = undefined; });
    const r = rng(`${c.id}:${c.start}`);
    const roll = r();
    if (roll < (c.p || 0)) {
      A.cash += c.cash; A.rep += c.rep; team.forEach((d) => gainXp(d, c.xp));
      report(A, c, 'ok', c.cash, c.rep, c.xp, c.end || now);
      if (c.big) A.bigWeek = c.big;
    } else if (c.t >= 2 && !c.big && r() < 0.35) {
      A.stuck.unshift({ ...c, stuckAt: c.end || now }); A.stuck = A.stuck.slice(0, 6);
      report(A, c, 'stuck', 0, 0, 0, c.end || now);
    } else {
      const cash = Math.round(c.cash * 0.25), xp = Math.round(c.xp * 0.5);
      A.cash += cash; team.forEach((d) => gainXp(d, xp));
      report(A, c, 'fail', cash, 0, xp, c.end || now);
      if (c.big) A.bigWeek = c.big;
    }
  }
  A.active = A.active.filter((c) => (c.end || 0) > now);
  // 僵局 48 小时没人管就作废
  A.stuck = A.stuck.filter((c) => now - (c.stuckAt || 0) < 48 * 3600e3);
}

// 亲自出手：解开一碗汤，破掉最早的一个僵局（奖励 ×1.5）
function crack(A: Agency, at: number) {
  const i = A.stuck.findIndex((c) => (c.stuckAt || 0) <= at);
  if (i < 0) return;
  const c = A.stuck.at(i) as Case; A.stuck.splice(i, 1);
  const cash = Math.round(c.cash * 1.5), rep = Math.round(c.rep * 1.5);
  A.cash += cash; A.rep += rep;
  const team = A.dets.filter((d) => (c.team || []).includes(d.id)); team.forEach((d) => gainXp(d, c.xp));
  report(A, c, 'solved', cash, rep, c.xp, at);
}

// —— 玩局入账：招人 / 给经验 / 破僵局。返回需要生成人设的新侦探
export function applyCredits(A: Agency, credits: Credit[], now: number, retro: boolean): Det[] {
  const born: Det[] = [];
  const done = new Set(A.credited);
  const perSchool: Partial<Record<School, number>> = {};
  for (const c of credits.slice().sort((a, b) => a.at.localeCompare(b.at))) {
    if (done.has(c.key)) continue;
    done.add(c.key); A.credited.push(c.key);
    if (c.solvedSoup) crack(A, Date.parse(c.at) || now);
    const day = c.at.slice(0, 10);
    if (A.day.d !== day) A.day = { d: day, n: {} };
    const n = A.day.n[c.school] || 0;
    if (n >= DAILY_CAP) continue;
    if (retro && (perSchool[c.school] || 0) >= 3) continue;
    A.day.n[c.school] = n + 1; perSchool[c.school] = (perSchool[c.school] || 0) + 1;
    const k = (A.tally[c.school] || 0) + 1; A.tally[c.school] = k;
    const xp = CREDIT_XP[c.school] * c.q;
    A.rep += Math.round(6 * c.q); // 玩局本身也给事务所声望
    // 掉落：装备 / 战利品（补算以前的局时每个流派最多掉一次，免得一开张就一大堆）
    if (!retro || (perSchool[c.school] || 0) <= 1) { for (const it of rollDrops(c.key, c.mode, now)) addItem(A, it, true); }
    if (!retro && r01(`echo?${c.key}`) < 0.4) { const e = echoCase(A, c, now); if (e) A.board.unshift(e); }
    const need = nextRecruitAt(recruitedOf(A, c.school));
    if (need !== undefined && k >= need && A.dets.length < rosterCap(A)) {
      A.recruited = { ...(A.recruited || {}), [c.school]: recruitedOf(A, c.school) + 1 };
      const mine = A.dets.filter((d) => d.school === c.school);
      const d: Det = { id: `d${k}${c.school[0]}${hash(c.key).toString(36).slice(0, 5)}`, school: c.school, name: '…', lv: 1, xp: 0, bio: '', quirk: '', line: '', origin: { mode: c.mode, room: c.room, title: '', at: c.at }, pending: true, focus: !mine.length, born: now };
      gainXp(d, xp * 0.5);
      A.dets.push(d); born.push(d);
    } else {
      const d = focusOf(A, c.school) || A.dets.slice().sort((a, b) => a.lv - b.lv).at(0);
      if (d) gainXp(d, xp);
    }
  }
  A.credited = A.credited.slice(-1500);
  return born;
}
// 每个侦探都要有确定的性别 / 年龄（3D 外形和声音都按这个来），再按它分一个声音
export function ensureLook(d: Det) {
  if (d.pending) return;
  const r = rng(d.id + ':who');
  const look: Look = { ...(d.look || {}) };
  if (look.sex !== 'm' && look.sex !== 'f') look.sex = r() < 0.5 ? 'm' : 'f';
  if (!look.age) look.age = pick(r, ['young', 'mid', 'mid', 'old'] as const);
  d.look = look;
  if (!d.voice) {
    const age = look.age; const same = VOICES.filter((v) => v.sex === look.sex);
    const fit = same.filter((v) => v.age === age); const pool = fit.length ? fit : same;
    d.voice = pick(rng(d.id + ':voice'), pool).id;
  }
}
export function recruitedOf(A: Agency, s: School) { return A.recruited?.[s] ?? A.dets.filter((d) => d.school === s).length; }
// —— 物品
export function addItem(A: Agency, it: Item, drop = false) {
  A.inv = [...(A.inv || []), it].slice(-200);
  if (drop) A.drops = [...(A.drops || []), it.uid].slice(-20);
}
export function recalcBonus(A: Agency, d: Det) {
  const b: Partial<Record<Attr, number>> = {};
  for (const uid of Object.values(d.gear || {})) { const it = (A.inv || []).find((x) => x.uid === uid); for (const [k, v] of Object.entries(it?.bonus || {})) b[k as Attr] = (b[k as Attr] || 0) + (v as number); }
  d.bonus = b;
}
export function buy(A: Agency, defId: string, now: number): string | null {
  const def = decorDef(defId); if (!def) return 'item';
  if ((A.inv || []).some((x) => x.def === defId)) return 'owned';
  if (A.cash < def.price) return 'cash';
  A.cash -= def.price; const uid = `d${now.toString(36)}${Math.floor(Math.random() * 1e5).toString(36)}`; addItem(A, { uid, def: defId, at: now });
  A.decor = { ...(A.decor || {}), [def.slot]: uid }; return null; // 买了直接摆上
}
export function place(A: Agency, uid: string): string | null {
  const it = (A.inv || []).find((x) => x.uid === uid); if (!it) return 'item';
  const dd = decorDef(it.def); if (dd) { A.decor = { ...(A.decor || {}), [dd.slot]: uid }; return null; }
  if (trophyDef(it.def)) { const t = (A.trophies || []).filter((x) => x !== uid); A.trophies = [uid, ...t].slice(0, TROPHY_SLOTS); return null; }
  return 'item';
}
export function unplace(A: Agency, uid: string) { A.trophies = (A.trophies || []).filter((x) => x !== uid); for (const [k, v] of Object.entries(A.decor || {})) if (v === uid) delete (A.decor as any)[k]; }
export function equip(A: Agency, detId: string, uid: string): string | null {
  const d = A.dets.find((x) => x.id === detId); const it = (A.inv || []).find((x) => x.uid === uid);
  if (!d || !it || !it.def.includes('.') || !it.bonus) return 'item';
  const slot = it.def.split('.')[0] as GearSlot;
  for (const o of A.dets) if (o.gear) for (const [k, v] of Object.entries(o.gear)) if (v === uid) { delete (o.gear as any)[k]; recalcBonus(A, o); }
  d.gear = { ...(d.gear || {}), [slot]: uid }; recalcBonus(A, d); return null;
}
export function unequip(A: Agency, detId: string, slot: GearSlot): string | null {
  const d = A.dets.find((x) => x.id === detId); if (!d?.gear) return 'item'; delete d.gear[slot]; recalcBonus(A, d); return null;
}
export function focusOf(A: Agency, s: School) { const mine = A.dets.filter((d) => d.school === s); return mine.find((d) => d.focus) || mine.at(0); }

// —— 玩家操作
export function dispatch(A: Agency, caseId: string, team: string[], now: number): string | null {
  const c = A.board.find((x) => x.id === caseId); if (!c) return 'case';
  const ds = A.dets.filter((d) => team.includes(d.id));
  if (!ds.length || ds.length !== team.length || ds.length > teamMax(c)) return 'team';
  if (ds.some((d) => d.busy || d.pending)) return 'busy';
  c.team = ds.map((d) => d.id); c.start = now; c.end = now + c.mins * 60e3; c.p = c.tut ? 1 : chance(c, ds);
  ds.forEach((d) => { d.busy = c.id; });
  A.board = A.board.filter((x) => x.id !== c.id); A.active.push(c);
  fillBoard(A, now);
  return null;
}
export function train(A: Agency, id: string): string | null {
  const d = A.dets.find((x) => x.id === id); if (!d) return 'det';
  if (d.lv >= MAX_LV) return 'max';
  if (A.cash < TRAIN_COST) return 'cash';
  A.cash -= TRAIN_COST; gainXp(d, TRAIN_COST * FAC.gym.val(A.fac.gym)); return null;
}
export function build(A: Agency, f: Fac): string | null {
  const lv = A.fac[f]; const cost = FAC[f].cost.at(lv);
  if (cost === undefined) return 'max';
  if (A.cash < cost) return 'cash';
  A.cash -= cost; A.fac[f] = lv + 1; return null;
}
// 杯赛按纽约时间算：每周一 0 点开新一届
export function etDay(now: number) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now)); }
export function etWeek(now: number) { const d = new Date(etDay(now) + 'T12:00:00Z'); const k = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - k); return d.toISOString().slice(0, 10); }
export function setSquad(A: Agency, ids: string[], now: number): string | null {
  const ok = ids.filter((id, i) => ids.indexOf(id) === i && A.dets.some((d) => d.id === id && !d.pending)).slice(0, 3);
  if (!ok.length) return 'team';
  A.squad = { week: etWeek(now), ids: ok }; return null;
}
export function setFocus(A: Agency, id: string): string | null {
  const d = A.dets.find((x) => x.id === id); if (!d) return 'det';
  A.dets.forEach((x) => { if (x.school === d.school) x.focus = x.id === id; }); return null;
}
export function dismiss(A: Agency, id: string): string | null {
  const d = A.dets.find((x) => x.id === id); if (!d) return 'det';
  if (d.busy) return 'busy'; if (d.school === 'rookie') return 'rookie';
  A.dets = A.dets.filter((x) => x.id !== id);
  if (d.focus) { const n = A.dets.find((x) => x.school === d.school); if (n) n.focus = true; }
  return null;
}

// —— 给前端的视图（去掉内部账本）
export function view(A: Agency, now: number) {
  const L = agencyLevel(A.rep);
  const { credited, ...rest } = A;
  return {
    ...rest, now, level: L, slots: slots(A), cap: rosterCap(A),
    plaque: (() => { const w = new Date(etWeek(now) + 'T12:00:00Z'); w.setUTCDate(w.getUTCDate() - 7); const lw = w.toISOString().slice(0, 10); return (A.titles || []).find((t) => t.week === lw)?.rank || null; })(),
    week: etWeek(now),
    nextAt: Object.fromEntries((['logic', 'insight', 'occult', 'action'] as School[]).map((s) => [s, nextRecruitAt(recruitedOf(A, s)) ?? null])),
    dets: A.dets.map((d) => ({ ...d, stats: Object.fromEntries(ATTRS.map((a) => [a, statOf(d, a)])), need: xpNeed(d.lv) })),
  };
}
