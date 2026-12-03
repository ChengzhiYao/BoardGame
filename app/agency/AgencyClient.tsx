'use client';
// 侦探社：派案、看报告、养侦探、升设施。离线进度由服务端打开时补算，这里只负责显示和倒计时。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getClientLang } from '@/lib/i18n';
import Icon from '@/components/Icon';
import { ATTRS, ATTR_NAME, SCHOOLS, SCHOOL_LINK, FAC, TRAIN_COST, REP_LV, RECRUIT_AT, MAX_LV, type Attr, type School } from '@/lib/agency/data';
import { chance, teamMax } from '@/lib/agency/engine';
import { blip, loadBlips } from '@/lib/agency/blip';
import { TITLES } from '@/lib/agency/cup';
import { stageOf, top3, ratioOf, winChance, oddsLabel } from '@/lib/agency/trail';
import { DECOR, DECOR_SLOTS, GEAR_SLOTS, RARITY, decorDef, trophyDef, gearName, type GearSlot } from '@/lib/agency/items';

const GOLD = '#c9a96e';
const OK: Record<string, [string, string, string]> = {
  ok: ['结案', 'Solved', '#8fd3b8'], solved: ['亲自破案', 'You cracked it', '#e6c76e'], fail: ['失手', 'Failed', '#c0453f'], stuck: ['陷入僵局', 'Stuck', '#a78bfa'],
};

function fmtLeft(ms: number, en: boolean) {
  if (ms <= 0) return en ? 'done' : '已完成';
  const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  if (h) return en ? `${h}h ${m}m` : `${h}小时${m}分`;
  if (m) return en ? `${m}m ${x}s` : `${m}分${x}秒`;
  return en ? `${x}s` : `${x}秒`;
}
const mins = (n: number, en: boolean) => (n >= 60 ? (en ? `${Math.round(n / 6) / 10}h` : `${Math.round(n / 6) / 10} 小时`) : en ? `${n} min` : `${n} 分钟`);

export default function AgencyClient() {
  const [en, setEn] = useState(false);
  const [A, setA] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const [skew, setSkew] = useState(0);
  const [, setTick] = useState(0);
  const [pickCase, setPickCase] = useState<any>(null);
  const [team, setTeam] = useState<string[]>([]);
  const [det, setDet] = useState<any>(null);
  const [fresh, setFresh] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [pt, setPt] = useState<Record<string, string>>({});
  const [fig, setFig] = useState<Record<string, string>>({});
  const [rank, setRank] = useState<any>(null);
  const [squad, setSquad] = useState<string[] | null>(null);
  const [rankTab, setRankTab] = useState<'cup' | 'all'>('cup');
  const [map, setMap] = useState<any>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const cupRef = useRef<HTMLDivElement | null>(null);
  const [shop, setShop] = useState<null | 'shop' | 'bag'>(null);
  const [shopTab, setShopTab] = useState<string>('lamp');
  const [gearPick, setGearPick] = useState<GearSlot | null>(null);
  const [thumb, setThumb] = useState<Record<string, string>>({});
  const [fight, setFight] = useState<any>(null);
  useEffect(() => {
    if (!shop || !frame.current?.contentWindow) return;
    const list = shop === 'shop' ? DECOR.filter((x) => x.slot === shopTab && !thumb[x.id]).map((x) => ({ id: x.id, slot: x.slot, shape: x.shape, color: x.color }))
      : (A?.inv || []).filter((x: any) => trophyDef(x.def) && !thumb[x.uid]).map((x: any) => { const t = trophyDef(x.def)!; return { id: x.uid, slot: 'trophy', shape: t.shape, color: t.color, r: x.r || 0 }; });
    if (list.length) frame.current.contentWindow.postMessage({ type: 'thumbs', list }, location.origin);
  }, [shop, shopTab]); // eslint-disable-line
  const frame = useRef<HTMLIFrameElement | null>(null);
  const L = (zh: string, e: string) => (en ? e : zh);
  // 3D 事务所：把侦探名单发给 iframe，它画场景并回传每个侦探的 3D 头像
  const inv: any[] = A?.inv || [];
  const gearOf = (d: any) => { const g: any = {}; for (const [slot, uid] of Object.entries(d.gear || {})) { const it = inv.find((x) => x.uid === uid); if (it) g[slot] = { type: it.def.split('.')[1], color: it.color, r: it.r || 0 }; } return g; };
  const decorOut = () => { const o: any = {}; for (const [slot, uid] of Object.entries(A?.decor || {})) { const it = inv.find((x) => x.uid === uid); const dd = it && decorDef(it.def); if (dd) o[slot] = { shape: dd.shape, color: dd.color }; } return o; };
  const trophiesOut = () => (A?.trophies || []).map((uid: string) => { const it = inv.find((x) => x.uid === uid); const t = it && trophyDef(it.def); return t ? { shape: t.shape, color: t.color, r: it.r || 0 } : null; }).filter(Boolean);
  const detKey = A ? JSON.stringify([A.dets.map((d: any) => [d.id, d.school, !!d.busy, !!d.pending, d.look || null, d.gear || null]), A.decor || null, A.trophies || null]) : '';
  const post = useCallback(() => { if (!A || !frame.current?.contentWindow) return; frame.current.contentWindow.postMessage({ type: 'room', level: A.level, fac: A.fac, decor: decorOut(), trophies: trophiesOut(), plaque: A.plaque ? (en ? TITLES[A.plaque - 1].en : TITLES[A.plaque - 1].zh) : null }, location.origin); frame.current.contentWindow.postMessage({ type: 'dets', dets: A.dets.map((d: any) => ({ id: d.id, school: d.school, busy: !!d.busy, pending: !!d.pending, look: d.look, gear: gearOf(d) })) }, location.origin); }, [detKey, A?.level, A?.fac?.archive, A?.fac?.office, A?.fac?.gym]); // eslint-disable-line
  useEffect(() => { post(); }, [post]);
  useEffect(() => {
    const on = (e: MessageEvent) => { if (e.origin !== location.origin) return; if (e.data?.type === 'ready') post(); if (e.data?.type === 'poke') { const d = A?.dets.find((x: any) => x.id === e.data.id); if (d) blip(d.voice); } if (e.data?.type === 'thumbs') setThumb((p) => ({ ...p, ...e.data.map })); if (e.data?.type === 'portraits') { setPt((p) => ({ ...p, ...e.data.map })); if (e.data.figs) setFig((p) => ({ ...p, ...e.data.figs })); } };
    addEventListener('message', on); return () => removeEventListener('message', on);
  }, [post]);

  const take = (j: any) => { if (j?.agency) { setA(j.agency); setSkew(j.agency.now - Date.now()); } };
  const load = useCallback(async (e: boolean) => {
    try {
      const r = await fetch(`/api/agency?lang=${e ? 'en' : 'zh'}`); const j = await r.json();
      if (!j.ok) { setErr(j.reason || 'error'); return; }
      take(j); if (j.fresh?.length) setFresh(j.fresh);
      if (j.cleared) setToast(e ? `While you were away: ${j.cleared} stage${j.cleared > 1 ? 's' : ''} cleared` : `你不在的时候，侦探们闯过了 ${j.cleared} 关`);
    } catch { setErr('net'); }
  }, []);
  useEffect(() => { let e = false; try { e = getClientLang() === 'en'; } catch {} setEn(e); load(e); loadBlips(); fetch('/api/agency/rank').then((r) => r.json()).then(setRank).catch(() => {}); }, [load]);
  useEffect(() => { const t = setInterval(() => setTick((x) => x + 1), 1000); return () => clearInterval(t); }, []);
  const now = Date.now() + skew;
  // 有案子到点了：重新拉一次（服务端结算）
  const nextEnd = useMemo(() => Math.min(...(A?.active || []).map((c: any) => c.end), Infinity), [A]);
  useEffect(() => { if (nextEnd !== Infinity && now >= nextEnd + 800 && !busy) { setBusy(true); load(en).finally(() => setBusy(false)); } }, [now, nextEnd, busy, en, load]);

  async function act(body: any, okMsg?: string) {
    setBusy(true);
    try {
      const r = await fetch('/api/agency', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, lang: en ? 'en' : 'zh' }) });
      const j = await r.json(); take(j);
      if (!j.ok) { setToast(j.reason === 'cash' ? L('钱不够', 'Not enough money') : j.reason === 'busy' ? L('有侦探正忙', 'Someone is busy') : j.reason === 'reload' ? L('请刷新页面', 'Please reload') : L('没成功，再试一次', 'That didn’t work, try again')); if (j.reason === 'reload') load(en); return false; }
      if (okMsg) setToast(okMsg);
      return true;
    } catch { setToast(L('网络不太好', 'Network error')); return false; } finally { setBusy(false); }
  }
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2200); return () => clearTimeout(t); }, [toast]);

  if (err === 'login') return (
    <main className="min-h-[100svh] flex flex-col items-center justify-center gap-3 text-center px-6">
      <div className="font-serif text-[20px] text-[#efe6d2]">{L('先进大厅玩一局，侦探社就开张了', 'Play a game in the hall first to open your agency')}</div>
      <a href="/play" className="text-[13px] text-[#c9a96e] border-b border-[#c9a96e]/40">{L('去大厅', 'Go to the hall')}</a>
    </main>
  );
  if (!A) return <main className="min-h-[100svh] flex items-center justify-center text-parchment/40">{err ? L('加载失败，刷新试试', 'Couldn’t load — try refreshing') : L('正在打开侦探社…', 'Opening the agency…')}</main>;

  const dets: any[] = A.dets;
  const byId = (id: string) => dets.find((d) => d.id === id);
  const lv = A.level as number; const lo = REP_LV.at(lv - 1) ?? 0; const hi = REP_LV.at(lv);
  const unseen = (A.reports || []).filter((r: any) => !r.seen);
  const idle = dets.filter((d) => !d.busy && !d.pending);
  const freshDets = fresh.map(byId).filter(Boolean);
  const tally = A.tally || {};

  return (
    <main className="min-h-[100svh] pb-36 text-parchment">
      <div aria-hidden className="fixed inset-0 -z-10" style={{ background: 'radial-gradient(90% 60% at 50% 0%, rgba(201,169,110,.12), transparent 60%), #0c0d10' }} />
      <a href="/play" className="fixed left-3 z-30 h-8 px-3 rounded-full flex items-center text-[12.5px] text-parchment/70 border border-white/10 bg-ink/60 backdrop-blur" style={{ top: 'calc(env(safe-area-inset-top) + 12px)' }}>← {L('大厅', 'Hall')}</a>
      <div className="w-full max-w-xl mx-auto px-5 space-y-6" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 60px)' }}>

        {/* 3D 事务所：空闲的侦探站在屋里，出门办案的不在 */}
        <div className="relative -mx-5 sm:mx-0 h-[230px] sm:h-[260px] sm:rounded-2xl overflow-hidden border-y sm:border border-white/[0.06]" style={{ background: 'linear-gradient(#141619, #0c0d10)' }}>
          <iframe ref={frame} src="/agency3d.html" title="agency" className="absolute inset-0 w-full h-full" style={{ border: 0, pointerEvents: 'auto' }} onLoad={post} />
          <div className="absolute inset-x-0 bottom-0 h-16 pointer-events-none" style={{ background: 'linear-gradient(transparent, #0c0d10)' }} />
          <div className="absolute right-3 top-3 flex gap-1.5">
            <button onClick={() => { setMapOpen(true); fetch(`/api/agency/trail?lang=${en ? 'en' : 'zh'}`).then((r) => r.json()).then(setMap).catch(() => {}); }} className="h-8 px-3 inline-flex items-center gap-1.5 rounded-full text-[12.5px] text-[#efe6d2] border border-white/20 bg-black/45 backdrop-blur"><Icon n="map" size={14} /> {L('地图', 'Map')}</button>
            <button onClick={() => setShop('shop')} className="h-8 px-3 inline-flex items-center gap-1.5 rounded-full text-[12.5px] text-[#efe6d2] border border-white/20 bg-black/45 backdrop-blur"><Icon n="store" size={14} /> {L('商城', 'Shop')}</button>
            <button onClick={() => cupRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })} className="h-8 px-3 inline-flex items-center gap-1.5 rounded-full text-[12.5px] text-[#efe6d2] border border-white/20 bg-black/45 backdrop-blur"><Icon n="trophy" size={14} /> {L('排行', 'Ranks')}</button>
          </div>
          {A.active.length > 0 && <div className="absolute right-3 bottom-3 text-[11.5px] text-parchment/60 pointer-events-none">{L(`${A.active.reduce((n: number, c: any) => n + (c.team || []).length, 0)} 人外出办案`, `${A.active.reduce((n: number, c: any) => n + (c.team || []).length, 0)} out on cases`)}</div>}
        </div>

        {/* 头部 */}
        <header className="space-y-3">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] tracking-[.2em] text-parchment/40">{L('雾港 · 1920', 'FOG HARBOR · 1920')}</div>
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-serif text-[24px] text-[#f3ead6] truncate">{A.name}</span>
                <button className="shrink-0 h-6 px-2 inline-flex items-center gap-1 rounded-full text-[11px] text-parchment/60 border border-white/15 hover:text-parchment" onClick={() => { const n = window.prompt(L('给侦探社起个名字（中英文都可以，16 个字以内）', 'Name your agency (any language, up to 16 characters)'), A.name); if (n && n.trim()) act({ act: 'rename', name: n.trim() }, L('改好了', 'Renamed')); }}><Icon n="pen" size={12} /> {L('改名', 'Rename')}</button>
              </div>
              {A.plaque && <div className="inline-flex items-center gap-1.5 mt-1 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold" style={{ color: TITLES[A.plaque - 1].color, border: `1px solid ${TITLES[A.plaque - 1].color}66`, background: `${TITLES[A.plaque - 1].color}14` }}><Icon n="trophy" size={13} /> {en ? TITLES[A.plaque - 1].en : TITLES[A.plaque - 1].zh} · {L('上周', 'last week')}</div>}
            </div>
            <div className="shrink-0 text-right">
              <div className="flex items-center gap-1.5 justify-end text-[#e6c76e] text-[17px] font-semibold"><Icon n="coin" size={16} />{A.cash}</div>
              <div className="text-[11px] text-parchment/45">{L('赏金', 'Funds')}</div>
            </div>
          </div>
          <div>
            <div className="flex justify-between text-[12px] text-parchment/60"><span>{L(`事务所 ${lv} 级`, `Agency level ${lv}`)}</span><span>{L('声望', 'Rep')} {A.rep}{hi ? ` / ${hi}` : ''}</span></div>
            <div className="h-1.5 rounded-full bg-white/10 mt-1 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${hi ? Math.min(100, ((A.rep - lo) / (hi - lo)) * 100) : 100}%`, background: GOLD }} /></div>
            <div className="text-[11px] text-parchment/40 mt-1">{L('办案和玩局都涨声望；等级越高，案子越难、赏金越高', 'Cases and games both earn rep; higher level brings harder, better-paid cases')}</div>
          </div>
        </header>

        {/* 悬案长廊：赛季闯关。普通关自动走，Boss 关要玩家点「挑战」 */}
        {A.trail && (() => {
          const T = A.trail; const st = stageOf(T.season, T.stage);
          const have = st.attrs.map((a: Attr) => top3(A, a)); const ok = have.every((h: number) => h >= st.need);
          const left = T.at + st.mins * 60e3 - now; const pct = ok ? Math.max(0, Math.min(100, (1 - left / (st.mins * 60e3)) * 100)) : 0;
          const openMap = () => { setMapOpen(true); fetch(`/api/agency/trail?lang=${en ? 'en' : 'zh'}`).then((r) => r.json()).then(setMap).catch(() => {}); };
          const gate = st.boss && T.gate; const cool = gate && T.cool && T.cool > now ? T.cool - now : 0;
          const p = gate ? winChance(ratioOf(A, st)) : 0; const odds = oddsLabel(p);
          const ODDS = { high: [L('胜算高', 'Good odds'), '#8fd3b8'], mid: [L('胜算一半一半', 'Even odds'), '#e6c76e'], low: [L('胜算低', 'Long odds'), '#e8a87c'] }[odds];
          async function go() {
            if (busy) return; setBusy(true);
            try { const r = await fetch('/api/agency', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'fight', lang: en ? 'en' : 'zh' }) }); const j = await r.json();
              if (j.ok && j.fight) { setFight({ ...j.fight, next: j.agency }); } else { take(j); setToast(j.reason === 'cool' ? L('侦探们还在缓口气', 'The team needs a breather') : L('没成功，再试一次', 'That didn’t work, try again')); } }
            catch { setToast(L('网络不太好', 'Network error')); } finally { setBusy(false); }
          }
          return (
            <div onClick={openMap} className={`w-full text-left rounded-xl border px-4 py-3 cursor-pointer ${gate ? 'border-[#e8a87c]/45 bg-[#e8a87c]/[0.06]' : 'border-[#7fb8d8]/30 bg-[#7fb8d8]/[0.05]'}`}>
              <div className="flex justify-between items-baseline gap-2"><span className="text-[11px] tracking-[.2em] text-[#a9d3ea]">{L('悬案长廊 · 本周赛季', 'CASE TRAIL · THIS SEASON')}</span><span className="text-[12px] text-parchment/50">{L('看地图 ›', 'Map ›')}</span></div>
              <div className="font-serif text-[17px] text-[#efe6d2] mt-1">{en ? st.titleEn : st.title}{st.boss && <span className="ml-2 text-[11px] text-[#e8a87c] align-middle">BOSS</span>}</div>
              <div className="flex flex-wrap gap-x-3 text-[12.5px] mt-1">{st.attrs.map((a: Attr, i: number) => <span key={a} style={{ color: have[i] >= st.need ? '#8fd3b8' : '#e8a87c' }}>{ATTR_NAME[a][en ? 1 : 0]} {have[i]}/{st.need}</span>)}<span className="text-parchment/45">{L('（最强 3 人加起来）', '(top 3 combined)')}</span></div>
              {gate ? (
                <div className="mt-2.5">
                  <div className="flex items-center gap-2 text-[12px]"><span style={{ color: ODDS[1] }}>{ODDS[0]}</span>{T.boost ? <span className="text-[#c9a0ff]">{L('· 灵感加成 +10%', '· Inspired +10%')}</span> : null}</div>
                  {cool ? (
                    <div className="mt-2 text-[12.5px] text-parchment/70 leading-relaxed">{L(`上次让他跑了。${fmtLeft(cool, en)}后能再战，或者`, `He got away last time. Rematch in ${fmtLeft(cool, en)}, or `)}<a href="/" onClick={(e) => e.stopPropagation()} className="underline" style={{ color: GOLD }}>{L('去玩一局', 'play a game')}</a>{L('，回来立刻再战，还带 10% 灵感加成。', ' and come back to fight right away, +10% inspired.')}</div>
                  ) : (
                    <button onClick={(e) => { e.stopPropagation(); go(); }} disabled={busy} className="mt-2 w-full h-11 rounded-xl font-serif text-[16px] text-[#1a1208] disabled:opacity-60" style={{ background: 'linear-gradient(180deg,#f0c27a,#c98a4a)', boxShadow: '0 0 18px rgba(232,168,124,.35)' }}>{L('挑战 Boss', 'Challenge the boss')}</button>
                  )}
                  <div className="text-[11.5px] text-parchment/45 mt-1.5">{L('普通关侦探们会自己往前破；每 10 关的 Boss 要你来点挑战。', 'Your detectives clear normal stages on their own; every 10th stage, the boss waits for you.')}</div>
                </div>
              ) : ok ? <><div className="h-1.5 rounded-full bg-white/10 mt-2 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${pct}%`, background: '#7fb8d8' }} /></div><div className="text-[11.5px] text-parchment/50 mt-1">{L(`正在破解 · ${fmtLeft(left, en)}后进入下一关`, `Working on it · next stage in ${fmtLeft(left, en)}`)}</div></>
                : <div className="text-[12px] text-[#e8a87c] mt-1.5">{L('卡关了：侦探实力不够。去玩几局对应的游戏，招更强的侦探、给他们加经验，就能接着往前破。', 'Stuck: your detectives aren’t strong enough. Play the matching games to recruit and level them up, then they’ll push on.')}</div>}
            </div>
          );
        })()}

        {/* 进行中 */}
        {A.active.length > 0 && (
          <section className="space-y-2">
            <H>{L('办案中', 'On the case')}</H>
            {A.active.map((c: any) => {
              const left = c.end - now, pct = Math.max(0, Math.min(100, ((now - c.start) / (c.end - c.start)) * 100));
              return (
                <div key={c.id} className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
                  <div className="flex justify-between gap-2 text-[14px]"><span className="truncate text-[#efe6d2]">{en ? c.titleEn : c.title}</span><span className="shrink-0 text-[#e6c76e] tabular-nums">{fmtLeft(left, en)}</span></div>
                  <div className="text-[12px] text-parchment/50 mt-0.5">{(c.team || []).map((id: string) => byId(id)?.name).join(' · ')} · {L('成功率', 'Odds')} {Math.round((c.p || 0) * 100)}%</div>
                  <div className="h-1 rounded-full bg-white/10 mt-2 overflow-hidden"><div className="h-full" style={{ width: `${pct}%`, background: GOLD }} /></div>
                </div>
              );
            })}
          </section>
        )}

        {/* 僵局 */}
        {A.stuck.length > 0 && (
          <section className="space-y-2">
            <H>{L('疑难卷宗', 'Cold cases')}</H>
            {A.stuck.map((c: any) => (
              <div key={c.id} className="rounded-xl border border-[#a78bfa]/30 bg-[#a78bfa]/[0.06] px-4 py-3">
                <div className="text-[14px] text-[#efe6d2]">{en ? c.titleEn : c.title}</div>
                <div className="text-[12.5px] text-parchment/60 mt-1">{L('侦探们卡住了。你亲自解开一碗海龟汤，就能破掉这个案子（赏金 ×1.5）。48 小时内有效。', 'Your detectives are stuck. Solve one soup puzzle yourself to crack it (1.5× reward). Expires in 48h.')}</div>
                <a href="/daily" className="inline-flex items-center gap-1.5 mt-2 text-[13px] text-[#c4b5fd] border-b border-[#c4b5fd]/40"><Icon n="bowl" size={14} />{L('去喝一碗汤', 'Go solve a soup')}</a>
              </div>
            ))}
          </section>
        )}

        {/* 案件板 */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <H>{L('委托', 'Cases')}</H>
            <button disabled={busy} onClick={() => act({ act: 'refresh' })} className="text-[12px] text-parchment/55 hover:text-parchment">
              {now - A.boardAt >= 4 * 3600e3 ? L('换一批（免费）', 'New batch (free)') : L('换一批（20 赏金）', 'New batch (20)')}
            </button>
          </div>
          {A.board.map((c: any) => (
            <button key={c.id} onClick={() => { setPickCase(c); setTeam([]); }} className={`w-full text-left rounded-xl border px-4 py-3 transition-colors ${c.big ? 'border-[#e6c76e]/50 bg-[#e6c76e]/[0.07]' : c.echo ? 'border-[#d88f7f]/50 bg-[#d88f7f]/[0.07]' : 'border-white/10 bg-white/[0.03] hover:border-white/25'}`}>
              <div className="flex justify-between gap-2"><span className="text-[14.5px] text-[#efe6d2]">{en ? c.titleEn : c.title}</span><span className="shrink-0 text-[12px] text-parchment/45">{mins(c.mins, en)}</span></div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-[12px]">
                {ATTRS.filter((a) => c.need[a]).map((a) => <span key={a} className="text-parchment/70">{ATTR_NAME[a][en ? 1 : 0]} <b className="text-[#efe6d2]">{c.need[a]}</b></span>)}
                <span className="ml-auto text-[#e6c76e]">+{c.cash}</span><span className="text-parchment/50">{L('声望', 'rep')} +{c.rep}</span>
              </div>
              {c.echo && <div className="text-[11.5px] text-[#e8b4a8] mt-1">{L(`特殊委托 · 和你玩过的《${c.echo.title}》有关 · ${fmtLeft(c.echo.until - now, en)}后失效`, `Special case tied to “${c.echo.title}” · expires in ${fmtLeft(c.echo.until - now, en)}`)}{dets.some((d) => d.origin?.room === c.echo.room) ? L(' · 派那一局来的侦探成功率 +20%', ' · +20% if you send the detective from that game') : ''}</div>}
              {c.tut && <div className="text-[11.5px] text-[#8fd3b8] mt-1">{L('新手委托：1 分钟就能办完，先派老周和小林试试', 'Starter case: done in 1 minute — send Walt and Ivy')}</div>}
            </button>
          ))}
        </section>

        {/* 侦探 */}
        <section className="space-y-2">
          <div className="flex items-center justify-between"><H>{L('侦探', 'Detectives')}</H><span className="text-[12px] text-parchment/45">{dets.length} / {A.cap}</span></div>
          <div className="grid grid-cols-2 gap-2">
            {dets.map((d) => <DetCard key={d.id} d={d} en={en} now={now} A={A} pic={pt[d.id]} body={fig[d.id]} onClick={() => { setDet(d); blip(d.voice); frame.current?.contentWindow?.postMessage({ type: 'hop', id: d.id }, location.origin); }} />)}
          </div>
        </section>

        {/* 雾港侦探杯 + 排行 */}
        <section ref={cupRef} className="space-y-2 scroll-mt-16">
          <div className="flex items-center justify-between">
            <H>{L('雾港侦探杯', 'FOG HARBOR CUP')}</H>
            <div className="flex gap-1 text-[12px]">
              {(['cup', 'all'] as const).map((t) => <button key={t} onClick={() => setRankTab(t)} className={`px-2.5 h-7 rounded-full ${rankTab === t ? 'bg-white/10 text-parchment' : 'text-parchment/50'}`}>{t === 'cup' ? L('本周杯赛', 'This week') : L('侦探社总榜', 'All agencies')}</button>)}
            </div>
          </div>
          {rankTab === 'cup' ? (
            <div className="rounded-xl border border-[#e6c76e]/25 bg-[#e6c76e]/[0.04] px-4 py-3 space-y-3">
              <p className="text-[12.5px] text-parchment/65 leading-relaxed">{L('每周一届。派 3 名侦探报名，每天晚上 8 点和别的侦探社比一轮：随机抽一种案子，比两项属性，赢 3 分、平 1 分。周日晚上结算，第 1 名拿「雾港最强侦探社」牌匾挂一周，前三名还有赏金（500 / 300 / 150）。', 'One cup a week. Enter 3 detectives; every night at 8pm (ET) they face other agencies on a random case type that tests two skills — 3 points a win, 1 a draw. Sunday night decides it: #1 hangs the “Finest Agency in Fog Harbor” plaque for a week, and the top 3 win 500 / 300 / 150.')}</p>
              {(() => {
                const entered = A.squad?.week === A.week ? A.squad.ids : null; const pickIds = squad ?? entered ?? [];
                return (
                  <div className="space-y-2">
                    <div className="text-[12px] text-parchment/55">{entered ? L('本周参赛阵容（可以随时换）：', 'Your squad this week (change any time):') : L('选 3 名侦探报名：', 'Pick 3 detectives to enter:')}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {dets.filter((d) => !d.pending).map((d) => { const on = pickIds.includes(d.id); return <button key={d.id} onClick={() => setSquad(on ? pickIds.filter((x: string) => x !== d.id) : [...pickIds, d.id].slice(-3))} className={`flex items-center gap-1.5 h-8 pl-1 pr-2.5 rounded-full text-[12.5px] border ${on ? 'border-[#e6c76e] bg-[#e6c76e]/10 text-[#efe6d2]' : 'border-white/12 text-parchment/60'}`}><Face d={d} pic={pt[d.id]} size={24} />{d.name}</button>; })}
                    </div>
                    {squad && <button disabled={busy || !squad.length} onClick={async () => { if (await act({ act: 'squad', ids: squad }, L('报名成功，今晚 8 点开打', 'Entered — first round tonight at 8pm ET'))) { setSquad(null); fetch('/api/agency/rank').then((r) => r.json()).then(setRank).catch(() => {}); } }} className="h-9 px-4 rounded-full text-[13px] font-semibold text-ink disabled:opacity-40" style={{ background: GOLD }}>{entered ? L('更新阵容', 'Update squad') : L('报名参赛', 'Enter the cup')}</button>}
                  </div>
                );
              })()}
              {rank?.cup?.standings?.length > 0 ? (
                <div className="space-y-1">
                  <div className="text-[11.5px] text-parchment/45">{L(`积分榜 · 已赛 ${rank.cup.rounds} 轮`, `Standings · ${rank.cup.rounds} round(s) played`)}</div>
                  {rank.cup.standings.map((e: any) => <div key={e.rank + e.name} className={`flex items-center gap-2 text-[13px] px-2 py-1 rounded-lg ${e.me ? 'bg-[#e6c76e]/10' : ''}`}><span className="w-5 text-parchment/45 tabular-nums">{e.rank}</span><span className="flex-1 truncate text-[#efe6d2]">{e.npc ? String(e.name).split('|')[en ? 1 : 0] : e.name}{e.npc && <span className="text-parchment/35 text-[11px]"> · {L('老牌', 'house')}</span>}</span><span className="text-parchment/50 text-[12px] tabular-nums">{e.w}-{e.d}-{e.l}</span><span className="w-9 text-right text-[#e6c76e] tabular-nums">{e.pts}</span></div>)}
                </div>
              ) : <div className="text-[12px] text-parchment/45">{L('第一轮今晚 8 点开打。', 'Round one starts tonight at 8pm ET.')}</div>}
              {rank?.cup?.matches?.length > 0 && <div className="space-y-1"><div className="text-[11.5px] text-parchment/45">{L('我的比赛', 'My matches')}</div>{rank.cup.matches.map((m: any, i: number) => { const meA = m.mine === 'a'; const opp = (meA ? m.bn : m.an) || ''; const res = !m.win ? L('平', 'Draw') : (m.win === (meA ? m.a : m.b)) ? L('胜', 'Won') : L('负', 'Lost'); return <div key={i} className="text-[12.5px] text-parchment/70">{m.day.slice(5)} · {L('对', 'vs')} {String(opp).split('|')[en ? 1 : 0]} · {m.attrs.map((a: Attr) => ATTR_NAME[a][en ? 1 : 0]).join('+')} · {meA ? m.sa : m.sb}:{meA ? m.sb : m.sa} <b style={{ color: res === L('胜', 'Won') ? '#8fd3b8' : res === L('负', 'Lost') ? '#e8a87c' : '#c9a96e' }}>{res}</b></div>; })}</div>}
              {rank?.lastFinal && <div className="text-[12px] text-parchment/55">{L('上周：', 'Last week: ')}{rank.lastFinal.map((f: any) => <span key={f.rank} className="inline-flex items-center gap-1 mr-3" style={{ color: TITLES[f.rank - 1].color }}><Icon n="medal" size={13} />{String(f.name).split('|')[en ? 1 : 0]}</span>)}</div>}
            </div>
          ) : (
            <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 space-y-0.5">
              {(rank?.top || []).map((x: any) => <div key={x.rank} className={`flex items-center gap-2 text-[13px] px-1.5 py-1 rounded-lg ${x.me ? 'bg-[#e6c76e]/10' : ''}`}><span className="w-5 text-parchment/45 tabular-nums">{x.rank}</span><span className="flex-1 truncate text-[#efe6d2]">{x.name}{x.title && <span className="ml-1.5 text-[11px] inline-flex items-center gap-0.5 align-middle" style={{ color: TITLES[x.title - 1].color }}><Icon n="trophy" size={11} /> {en ? TITLES[x.title - 1].en : TITLES[x.title - 1].zh}</span>}</span><span className="text-[12px] text-parchment/50">Lv{x.level} · {x.dets}{L('人', ' det.')}</span><span className="w-12 text-right text-parchment/70 tabular-nums">{x.rep}</span></div>)}
              {rank?.me && rank.me.rank > 20 && <div className="text-[12px] text-parchment/55 px-1.5 pt-1">{L(`你排第 ${rank.me.rank} 名`, `You're #${rank.me.rank}`)}</div>}
              {!rank?.top?.length && <div className="text-[12px] text-parchment/45 px-1.5 py-1">{L('还没有侦探社上榜', 'No agencies yet')}</div>}
            </div>
          )}
        </section>

        {/* 招募指南 */}
        <section className="space-y-2">
          <H>{L('怎么招到新侦探', 'How to recruit')}</H>
          <p className="text-[12.5px] text-parchment/55 leading-relaxed">{L(`你在谜夜玩完的每一局都会算数：每局都给这一派的侦探加经验；同一种玩法累计玩到 ${RECRUIT_AT.slice(0, 4).join('、')}… 局时，会有一名从你玩过的故事里走出来的侦探上门。要真正参与、打到结局才算，每种每天最多算 4 局。`, `Every game you finish on MystNight counts: each one gives XP to detectives of that school, and when you reach ${RECRUIT_AT.slice(0, 4).join(', ')}… games of a kind, someone from one of your stories walks in to join. You have to really play to the end, up to 4 games of each kind a day.`)}</p>
          {(['logic', 'insight', 'occult', 'action'] as const).map((s) => {
            const S = SCHOOLS[s]; const k = tally[s] || 0; const at = A.nextAt?.[s]; const nextIn = at == null ? null : Math.max(1, at - k);
            return (
              <a key={s} href={SCHOOL_LINK[s].href} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5 hover:border-white/25">
                <span className="w-2 h-8 rounded-full shrink-0" style={{ background: S.color }} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] text-[#efe6d2]">{en ? S.en : S.zh} <span className="text-parchment/45 text-[12px]">· {ATTR_NAME[primary(s)][en ? 1 : 0]}</span></span>
                  <span className="block text-[12px] text-parchment/55">{en ? SCHOOL_LINK[s].en : SCHOOL_LINK[s].zh} · {nextIn == null ? L('已招满', 'All recruited') : L(`已玩 ${k} 局 · 再玩 ${nextIn} 局有人上门`, `${k} played · ${nextIn} more for a new recruit`)}</span>
                </span>
                <span className="text-parchment/40">›</span>
              </a>
            );
          })}
        </section>

        {/* 设施 */}
        <section className="space-y-2">
          <H>{L('设施', 'Facilities')}</H>
          {(Object.keys(FAC) as (keyof typeof FAC)[]).map((f) => {
            const F = FAC[f]; const l = A.fac[f]; const cost = F.cost.at(l);
            return (
              <div key={f} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5">
                <span className="min-w-0 flex-1"><span className="block text-[13.5px] text-[#efe6d2]">{en ? F.en : F.zh} <span className="text-parchment/45 text-[12px]">Lv{l}</span></span><span className="block text-[12px] text-parchment/55">{en ? F.den : F.dzh}</span></span>
                {cost === undefined ? <span className="text-[12px] text-parchment/40">{L('已满级', 'Maxed')}</span> :
                  <button disabled={busy || A.cash < cost} onClick={() => act({ act: 'build', fac: f }, L('升级好了', 'Upgraded'))} className="shrink-0 h-8 px-3 rounded-full text-[12.5px] border border-[#e6c76e]/40 text-[#e6c76e] disabled:opacity-35">{cost}</button>}
              </div>
            );
          })}
        </section>

        {/* 最近报告 */}
        {A.reports.length > 0 && (
          <section className="space-y-1.5">
            <H>{L('结案报告', 'Reports')}</H>
            {A.reports.slice(0, 8).map((r: any) => <ReportRow key={r.id} r={r} en={en} byId={byId} />)}
          </section>
        )}
      </div>

      {/* 新侦探加入 */}
      {freshDets.length > 0 && (
        <Sheet onClose={() => setFresh([])}>
          <div className="text-[11px] tracking-[.2em] text-[#e6c76e]">{L('新侦探加入', 'NEW DETECTIVE')}</div>
          {freshDets.map((d: any) => <DetFull key={d.id} d={d} en={en} pic={pt[d.id]} body={fig[d.id]} />)}
          <button onClick={() => setFresh([])} className="w-full h-11 rounded-full text-[14px] text-ink font-semibold" style={{ background: GOLD }}>{L('欢迎', 'Welcome aboard')}</button>
        </Sheet>
      )}

      {/* 离开期间的报告 */}
      {!freshDets.length && (unseen.length > 0 || (A.drops || []).length > 0) && (
        <Sheet onClose={() => act({ act: 'seen' })}>
          <div className="text-[11px] tracking-[.2em] text-[#e6c76e]">{L('你不在的时候', 'WHILE YOU WERE AWAY')}</div>
          <div className="space-y-1.5 max-h-[50vh] overflow-y-auto">{unseen.map((r: any) => <ReportRow key={r.id} r={r} en={en} byId={byId} quote />)}</div>
          {(A.drops || []).length > 0 && <div className="space-y-1"><div className="text-[11px] tracking-[.2em] text-[#e6c76e]">{L('玩局掉落', 'GAME DROPS')}</div>{(A.drops || []).map((uid: string) => { const it = inv.find((x) => x.uid === uid); if (!it) return null; const t = trophyDef(it.def); return <div key={uid} className="text-[13px]" style={{ color: RARITY[it.r || 0].color }}>{t ? (en ? t.en : t.zh) : gearName(it, en)} <span className="text-[11px] text-parchment/45">{RARITY[it.r || 0][en ? 'en' : 'zh']}{t ? L(' · 战利品', ' · trophy') : ''}</span></div>; })}</div>}
          <button onClick={() => act({ act: 'seen' })} className="w-full h-11 rounded-full text-[14px] text-ink font-semibold" style={{ background: GOLD }}>{L('知道了', 'Got it')}</button>
        </Sheet>
      )}

      {/* 派案 */}
      {pickCase && (
        <Sheet onClose={() => setPickCase(null)}>
          <div className="text-[15px] text-[#efe6d2] font-serif">{en ? pickCase.titleEn : pickCase.title}</div>
          <div className="text-[12px] text-parchment/55">{mins(pickCase.mins, en)} · {L('赏金', 'Pay')} {pickCase.cash} · {L('声望', 'Rep')} +{pickCase.rep} · {L(`最多派 ${teamMax(pickCase)} 人`, `Up to ${teamMax(pickCase)} detectives`)}</div>
          <div className="grid grid-cols-2 gap-2 max-h-[40vh] overflow-y-auto">
            {dets.map((d) => {
              const on = team.includes(d.id), off = !!d.busy || d.pending;
              return (
                <button key={d.id} disabled={off} onClick={() => setTeam(on ? team.filter((x) => x !== d.id) : [...team, d.id].slice(-teamMax(pickCase)))}
                  className={`text-left rounded-xl border px-3 py-2 ${on ? 'border-[#e6c76e] bg-[#e6c76e]/10' : 'border-white/10'} disabled:opacity-35`}>
                  <div className="text-[13px] text-[#efe6d2] truncate">{d.name} <span className="text-parchment/45">Lv{d.lv}</span></div>
                  <div className="text-[11.5px] text-parchment/55">{ATTRS.filter((a) => pickCase.need[a]).map((a) => `${ATTR_NAME[a][en ? 1 : 0]} ${d.stats[a]}`).join(' · ')}</div>
                  {off && <div className="text-[11px] text-parchment/40">{L('忙', 'Busy')}</div>}
                </button>
              );
            })}
          </div>
          {(() => {
            const ds = dets.filter((d) => team.includes(d.id));
            const p = chance(pickCase, ds);
            return (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-x-3 text-[12.5px]">
                  {ATTRS.filter((a) => pickCase.need[a]).map((a) => { const have = ds.reduce((n, d) => n + d.stats[a], 0); return <span key={a} style={{ color: have >= pickCase.need[a] ? '#8fd3b8' : '#e8a87c' }}>{ATTR_NAME[a][en ? 1 : 0]} {have}/{pickCase.need[a]}</span>; })}
                </div>
                <button disabled={busy || !ds.length || !idle.length} onClick={async () => { if (await act({ act: 'dispatch', caseId: pickCase.id, team }, L('出发了', 'They’re on it'))) setPickCase(null); }}
                  className="w-full h-11 rounded-full text-[14px] text-ink font-semibold disabled:opacity-40" style={{ background: GOLD }}>
                  {ds.length ? L(`派出 · 成功率 ${Math.round((pickCase.tut ? 1 : p) * 100)}%`, `Send · ${Math.round((pickCase.tut ? 1 : p) * 100)}% odds`) : L('选侦探', 'Pick detectives')}
                </button>
                <div className="text-[11.5px] text-parchment/40">{L('失手只拿四分之一赏金；有时会陷入僵局，等你亲自出手。', 'A failure pays a quarter; sometimes a case goes cold until you step in.')}</div>
              </div>
            );
          })()}
        </Sheet>
      )}

      {/* 侦探详情 */}
      {det && (() => { const d = byId(det.id) || det; return (
        <Sheet onClose={() => setDet(null)}>
          <DetFull d={d} en={en} pic={pt[d.id]} body={fig[d.id]} />
          <div className="text-[12px] text-parchment/55">{L('经验', 'XP')} {d.xp} / {d.need}{d.lv >= MAX_LV ? L('（满级）', ' (max)') : ''}</div>
          <div className="flex gap-2">
            <button disabled={busy || A.cash < TRAIN_COST || d.lv >= MAX_LV || d.pending} onClick={() => act({ act: 'train', id: d.id })} className="flex-1 h-10 rounded-full text-[13px] border border-[#e6c76e]/40 text-[#e6c76e] disabled:opacity-35">{L(`训练（${TRAIN_COST} 赏金）`, `Train (${TRAIN_COST})`)}</button>
            {d.school !== 'rookie' && !d.focus && <button disabled={busy} onClick={() => act({ act: 'focus', id: d.id }, L('以后这类局的经验都给 TA', 'Future XP of this kind goes here'))} className="flex-1 h-10 rounded-full text-[13px] border border-white/15 text-parchment/80">{L('设为主培养', 'Make focus')}</button>}
          </div>
          <div className="space-y-1.5 pt-1">
            <div className="text-[11.5px] tracking-[.18em] text-parchment/45">{L('装备', 'GEAR')}</div>
            <div className="grid grid-cols-2 gap-1.5">
              {GEAR_SLOTS.map((gs) => { const it = inv.find((x) => x.uid === d.gear?.[gs.id]); const R = it ? RARITY[it.r || 0] : null; return (
                <button key={gs.id} onClick={() => setGearPick(gearPick === gs.id ? null : gs.id)} className={`text-left rounded-lg border px-2.5 py-1.5 ${gearPick === gs.id ? 'border-[#e6c76e]' : 'border-white/10'}`}>
                  <div className="text-[11px] text-parchment/45">{en ? gs.en : gs.zh}</div>
                  {it ? <><div className="text-[12.5px] truncate" style={{ color: R!.color }}>{gearName(it, en)}</div><div className="text-[11px] text-parchment/55">{Object.entries(it.bonus || {}).map(([a, v]) => `${ATTR_NAME[a as Attr][en ? 1 : 0]}+${v}`).join(' ')}</div></> : <div className="text-[12px] text-parchment/35">{L('空', 'Empty')}</div>}
                </button>); })}
            </div>
            {gearPick && (() => { const mine = inv.filter((x) => x.def.startsWith(gearPick + '.') && x.bonus).sort((a, b) => (b.r || 0) - (a.r || 0)); const cur = d.gear?.[gearPick]; return (
              <div className="rounded-lg border border-white/10 p-1.5 space-y-1 max-h-[30svh] overflow-y-auto">
                {cur && <button onClick={() => act({ act: 'unequip', id: d.id, slot: gearPick })} className="w-full text-left text-[12px] text-parchment/60 px-2 py-1">{L('卸下', 'Take off')}</button>}
                {!mine.length && <div className="text-[12px] text-parchment/45 px-2 py-1">{L('还没有这类装备。玩海龟汤、剧本杀、跑团、血染钟楼都可能掉落。', 'None yet. Soups, murder mysteries, CoC and Bloodbound can all drop gear.')}</div>}
                {mine.map((it) => { const who = A.dets.find((o: any) => Object.values(o.gear || {}).includes(it.uid)); return (
                  <button key={it.uid} onClick={async () => { if (await act({ act: 'equip', id: d.id, uid: it.uid })) setGearPick(null); }} className={`w-full text-left rounded-md px-2 py-1.5 hover:bg-white/5 ${it.uid === cur ? 'bg-white/5' : ''}`}>
                    <span className="text-[12.5px]" style={{ color: RARITY[it.r || 0].color }}>{gearName(it, en)}</span> <span className="text-[11px] text-parchment/45">{RARITY[it.r || 0][en ? 'en' : 'zh']}</span>
                    <span className="block text-[11px] text-parchment/55">{Object.entries(it.bonus || {}).map(([a, v]) => `${ATTR_NAME[a as Attr][en ? 1 : 0]}+${v}`).join(' ')}{who && who.id !== d.id ? L(` · ${who.name}正在用`, ` · worn by ${who.name}`) : ''}</span>
                  </button>); })}
              </div>); })()}
          </div>
          {d.focus && d.school !== 'rookie' && <div className="text-[11.5px] text-parchment/45">{L(`主培养：之后玩${SCHOOLS[d.school as School].from[0]}的经验都给 TA`, `Focus: XP from ${SCHOOLS[d.school as School].from[1]} goes here`)}</div>}
        </Sheet>
      ); })()}

      {/* 商城 / 仓库 */}
      {shop && (
        <Sheet onClose={() => setShop(null)}>
          <div className="flex items-center gap-2">
            {(['shop', 'bag'] as const).map((t) => <button key={t} onClick={() => setShop(t)} className={`h-8 px-3.5 rounded-full text-[13px] ${shop === t ? 'bg-white/10 text-parchment' : 'text-parchment/50'}`}>{t === 'shop' ? L('家具商城', 'Furniture') : L('仓库', 'Storage')}</button>)}
            <span className="ml-auto inline-flex items-center gap-1 text-[#e6c76e] text-[14px]"><Icon n="coin" size={14} />{A.cash}</span>
          </div>
          {shop === 'shop' ? (<>
            <div className="flex gap-1 overflow-x-auto pb-1 -mx-1 px-1">{DECOR_SLOTS.map((ds) => <button key={ds.id} onClick={() => setShopTab(ds.id)} className={`shrink-0 h-7 px-2.5 rounded-full text-[12px] border ${shopTab === ds.id ? 'border-[#e6c76e] text-[#efe6d2]' : 'border-white/10 text-parchment/55'}`}>{en ? ds.en : ds.zh}</button>)}</div>
            <div className="grid grid-cols-2 gap-1.5 max-h-[50svh] overflow-y-auto">
              {DECOR.filter((x) => x.slot === shopTab).map((x) => { const own = inv.find((i) => i.def === x.id); const placed = own && A.decor?.[x.slot] === own.uid; return (
                <div key={x.id} className="rounded-lg border border-white/10 px-2.5 py-2 flex flex-col gap-1">
                  <div className="h-[84px] -mx-1 rounded-md flex items-center justify-center" style={{ background: 'radial-gradient(70% 70% at 50% 60%, rgba(201,169,110,.12), transparent 70%)' }}>{thumb[x.id] ? <img src={thumb[x.id]} alt="" className="h-[84px] w-auto" /> : <span className="w-8 h-8 rounded-md border border-white/20" style={{ background: '#' + x.color.toString(16).padStart(6, '0') }} />}</div>
                  <div className="text-[12.5px] text-[#efe6d2] leading-tight">{en ? x.en : x.zh}</div>
                  <div className="text-[11px] text-parchment/45">{[L('普通', 'Basic'), L('精致', 'Fine'), L('奢华', 'Luxury')][x.tier]}</div>
                  {placed ? <span className="text-[12px] text-[#8fd3b8]">{L('已摆放', 'In place')}</span> : own ? <button disabled={busy} onClick={() => act({ act: 'place', uid: own.uid }, L('摆好了', 'Placed'))} className="self-start h-7 px-3 rounded-full text-[12px] border border-white/20 text-parchment/85">{L('摆上', 'Place')}</button>
                    : <button disabled={busy || A.cash < x.price} onClick={() => act({ act: 'buy', def: x.id }, L('买好了，已经摆进屋里', 'Bought and placed'))} className="self-start h-7 px-3 inline-flex items-center gap-1 rounded-full text-[12px] border border-[#e6c76e]/45 text-[#e6c76e] disabled:opacity-35"><Icon n="coin" size={12} />{x.price}</button>}
                </div>); })}
            </div>
            <div className="text-[11.5px] text-parchment/40">{L('买下就直接摆进侦探屋。办案、悬案长廊和杯赛都能赚赏金。', 'Purchases go straight into the office. Earn funds from cases, the Case Trail and the Cup.')}</div>
          </>) : (
            <div className="space-y-3 max-h-[60svh] overflow-y-auto">
              <div className="space-y-1">
                <div className="text-[11.5px] tracking-[.18em] text-parchment/45">{L('战利品 · 陈列柜最多放 3 件', 'TROPHIES · up to 3 in the cabinet')}</div>
                {inv.filter((x) => trophyDef(x.def)).map((x) => { const t = trophyDef(x.def)!; const on = (A.trophies || []).includes(x.uid); return <div key={x.uid} className="flex items-center gap-2 text-[12.5px]">{thumb[x.uid] && <img src={thumb[x.uid]} alt="" className="w-10 h-10" />}<span style={{ color: RARITY[x.r || 0].color }}>{en ? t.en : t.zh}</span><span className="text-[11px] text-parchment/40">{RARITY[x.r || 0][en ? 'en' : 'zh']}</span><button onClick={() => act({ act: on ? 'unplace' : 'place', uid: x.uid })} className="ml-auto h-7 px-3 rounded-full text-[12px] border border-white/15 text-parchment/75">{on ? L('收起', 'Remove') : L('放进陈列柜', 'Display')}</button></div>; })}
                {!inv.some((x) => trophyDef(x.def)) && <div className="text-[12px] text-parchment/45">{L('还没有。玩完一局海龟汤、剧本杀、跑团或血染钟楼，有机会掉落这个玩法的战利品。', 'None yet. Finishing a soup, murder mystery, CoC or Bloodbound game can drop a trophy from that game.')}</div>}
              </div>
              <div className="space-y-1">
                <div className="text-[11.5px] tracking-[.18em] text-parchment/45">{L('装备 · 在侦探详情里穿戴', 'GEAR · equip from a detective’s page')}</div>
                {inv.filter((x) => x.bonus).sort((a, b) => (b.r || 0) - (a.r || 0)).map((x) => { const who = A.dets.find((o: any) => Object.values(o.gear || {}).includes(x.uid)); return <div key={x.uid} className="text-[12.5px] flex gap-2"><span style={{ color: RARITY[x.r || 0].color }}>{gearName(x, en)}</span><span className="text-[11px] text-parchment/50">{Object.entries(x.bonus || {}).map(([a, v]) => `${ATTR_NAME[a as Attr][en ? 1 : 0]}+${v}`).join(' ')}</span>{who && <span className="ml-auto text-[11px] text-parchment/40">{who.name}</span>}</div>; })}
                {!inv.some((x) => x.bonus) && <div className="text-[12px] text-parchment/45">{L('还没有装备。每玩完一局都有机会掉落，大多是普通，偶尔稀有，史诗和神话很少见。', 'No gear yet. Every finished game can drop some — mostly common, sometimes rare, epic and mythic are scarce.')}</div>}
              </div>
            </div>
          )}
        </Sheet>
      )}

      {/* 悬案长廊地图 */}
      {mapOpen && <Sheet onClose={() => setMapOpen(false)}><TrailMap m={map} en={en} /></Sheet>}

      {fight && <Battle f={fight} en={en} onClose={() => { if (fight.next) setA(fight.next); setFight(null); }} />}
      {toast && <div className="fixed left-1/2 -translate-x-1/2 bottom-8 z-[60] px-4 py-2 rounded-full bg-[#1a1b20] border border-white/10 text-[13px] text-parchment/90">{toast}</div>}
    </main>
  );
}

function primary(s: Exclude<School, 'rookie'>): Attr { return ({ logic: 'logic', insight: 'insight', occult: 'nerve', action: 'might' } as const)[s]; }
function H({ children }: { children: React.ReactNode }) { return <h2 className="text-[12px] tracking-[.22em] text-parchment/45">{children}</h2>; }

// 弹窗：点外面、按 Esc（焦点在 3D 画面里也行，由 iframe 转发）、点右上角的 × 都能关
function Sheet({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    const msg = (e: MessageEvent) => { if (e.origin === location.origin && e.data?.type === 'esc') onClose(); };
    addEventListener('keydown', key); addEventListener('message', msg);
    return () => { removeEventListener('keydown', key); removeEventListener('message', msg); };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="relative w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-[#0f1013] border border-[#d8c7a8]/15 px-5 pt-12 space-y-3 max-h-[88svh] overflow-y-auto" style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }} onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} aria-label="close" className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full flex items-center justify-center text-parchment/60 hover:text-parchment bg-white/5 hover:bg-white/10"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
        {children}
      </div>
    </div>
  );
}

function Face({ d, pic, size }: { d: any; pic?: string; size: number }) {
  const S = SCHOOLS[d.school as School];
  return <span className="rounded-full shrink-0 flex items-center justify-center font-semibold text-ink overflow-hidden" style={{ width: size, height: size, background: S.color, fontSize: size * 0.4 }}>{pic ? <img src={pic} alt="" className="w-full h-full object-cover" /> : d.pending ? '…' : String(d.name).slice(0, 1)}</span>;
}

function DetCard({ d, en, now, A, onClick, pic, body }: any) {
  const S = SCHOOLS[d.school as School];
  const c = d.busy ? A.active.find((x: any) => x.id === d.busy) : null;
  return (
    <button onClick={onClick} className="text-left rounded-xl border border-white/10 bg-white/[0.03] px-3 pb-2.5 pt-0 hover:border-white/25 overflow-hidden">
      <div className="-mx-3 h-[120px] relative flex items-end justify-center" style={{ background: `radial-gradient(70% 80% at 50% 85%, ${S.color}40, transparent 70%)` }}>
        {body ? <img src={body} alt="" className={`h-[118px] w-auto ${c ? 'opacity-35 grayscale' : ''}`} /> : <span className="mb-6"><Face d={d} pic={pic} size={52} /></span>}
        {c && <span className="absolute top-2 left-0 right-0 text-center text-[11px] text-[#e6c76e]">{en ? 'Out on a case' : '外出办案'}</span>}
      </div>
      <div className="flex items-center gap-2 mt-1">
        <span className="min-w-0"><span className="block text-[13.5px] text-[#efe6d2] truncate">{d.pending ? (en ? 'Arriving…' : '正在赶来…') : d.name}</span><span className="block text-[11px] text-parchment/50">{en ? S.en : S.zh} · Lv{d.lv}{d.focus && d.school !== 'rookie' ? (en ? ' · focus' : ' · 主培养') : ''}</span></span>
      </div>
      <div className="grid grid-cols-4 gap-1 mt-2 text-center">
        {ATTRS.map((a) => <span key={a} className="text-[10.5px] text-parchment/45">{ATTR_NAME[a][en ? 1 : 0].slice(0, en ? 3 : 2)}<b className="block text-[12.5px] text-[#efe6d2] font-medium">{d.stats[a]}</b></span>)}
      </div>
      <div className="h-1 rounded-full bg-white/10 mt-2 overflow-hidden"><div className="h-full" style={{ width: `${Math.min(100, (d.xp / d.need) * 100)}%`, background: S.color }} /></div>
      <div className="text-[11px] mt-1" style={{ color: c ? '#e6c76e' : 'rgba(232,224,208,.4)' }}>{c ? `${en ? 'On a case' : '办案中'} · ${fmtLeft(c.end - now, en)}` : en ? 'Free' : '空闲'}</div>
    </button>
  );
}

function DetFull({ d, en, pic, body }: { d: any; en: boolean; pic?: string; body?: string }) {
  const S = SCHOOLS[d.school as School];
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        {body ? <span className="w-[72px] h-[104px] shrink-0 rounded-xl flex items-end justify-center overflow-hidden" style={{ background: `radial-gradient(70% 80% at 50% 85%, ${S.color}40, transparent 70%)` }}><img src={body} alt="" className="h-[102px] w-auto" /></span> : <Face d={d} pic={pic} size={64} />}
        <div className="min-w-0"><div className="font-serif text-[18px] text-[#f3ead6]">{d.name}</div><div className="text-[12px] text-parchment/55">{en ? S.en : S.zh} · Lv{d.lv}</div></div>
      </div>
      {d.origin?.title && <div className="text-[12px] text-[#e6c76e]/85">{en ? 'From: ' : '来历：'}{en ? S.from[1] : S.from[0]}《{d.origin.title}》</div>}
      {d.bio && <p className="text-[13px] text-parchment/80 leading-relaxed">{d.bio}</p>}
      {d.quirk && <p className="text-[12.5px] text-parchment/55">{en ? 'Quirk: ' : '怪癖：'}{d.quirk}</p>}
      {d.line && <p className="text-[13px] text-parchment/75 italic">「{d.line}」</p>}
      <div className="grid grid-cols-4 gap-2 text-center pt-1">
        {ATTRS.map((a) => <div key={a} className="rounded-lg bg-white/[0.04] py-1.5"><div className="text-[11px] text-parchment/50">{ATTR_NAME[a][en ? 1 : 0]}</div><div className="text-[15px] text-[#efe6d2]">{d.stats?.[a]}</div></div>)}
      </div>
    </div>
  );
}

function ReportRow({ r, en, byId, quote }: any) {
  const k = OK[r.ok] || OK.ok;
  const lead = byId((r.team || [])[0]);
  return (
    <div className="rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2">
      <div className="flex justify-between gap-2 text-[13px]"><span className="truncate text-[#efe6d2]">{en ? r.titleEn : r.title}</span><span className="shrink-0" style={{ color: k[2] }}>{en ? k[1] : k[0]}</span></div>
      <div className="text-[11.5px] text-parchment/50 mt-0.5">{r.cash ? `+${r.cash} ` : ''}{r.rep ? `${en ? 'rep' : '声望'} +${r.rep} ` : ''}{r.xp ? `${en ? 'XP' : '经验'} +${r.xp}` : ''}{r.ok === 'stuck' ? (en ? 'Waiting for you to step in' : '等你亲自出手') : ''}</div>
      {quote && lead?.line && <div className="text-[12px] text-parchment/60 italic mt-1">{lead.name}：「{lead.line}」</div>}
    </div>
  );
}

// 长廊地图：3D 的雾港夜路（public/agencymap.html），所有侦探社的旗子插在自己所在的关卡上
function TrailMap({ m, en }: { m: any; en: boolean }) {
  const L = (zh: string, e: string) => (en ? e : zh);
  const fr = useRef<HTMLIFrameElement | null>(null);
  const send = () => { if (m && fr.current?.contentWindow) fr.current.contentWindow.postMessage({ type: 'map', list: (m.list || []).map((x: any) => ({ ...x, name: x.me ? `${x.name}${en ? ' (you)' : '（你）'}` : x.name })), en }, location.origin); };
  useEffect(() => { const on = (e: MessageEvent) => { if (e.origin === location.origin && e.data?.type === 'ready') send(); }; addEventListener('message', on); send(); return () => removeEventListener('message', on); }, [m]); // eslint-disable-line
  const left = m ? Math.max(0, m.endsAt - Date.now()) : 0; const days = Math.floor(left / 86400e3), hrs = Math.floor((left % 86400e3) / 3600e3);
  return (
    <div className="space-y-2">
      <div className="text-[11px] tracking-[.2em] text-[#a9d3ea]">{L('悬案长廊 · 本周赛季', 'CASE TRAIL · THIS SEASON')}</div>
      {m?.me && <div className="font-serif text-[17px] text-[#efe6d2]">{L(`第 ${m.me.stage} 关 · 第 ${m.me.rank} 名 / ${m.total}`, `Stage ${m.me.stage} · #${m.me.rank} of ${m.total}`)}</div>}
      {m?.me && <div className="text-[13px] text-[#e6c76e]">{m.me.passed > 0 ? L(`你已经超过了 ${m.me.passed} 家侦探社（${m.me.pct}%）`, `You're ahead of ${m.me.passed} agencies (${m.me.pct}%)`) : L('刚出发，前面的侦探社等着你追', 'Just setting out — catch the ones ahead')}</div>}
      {m && <div className="text-[11.5px] text-parchment/45">{L(`赛季还剩 ${days} 天 ${hrs} 小时 · 周一所有人回到第 1 关 · 拖动地图沿路前后看`, `${days}d ${hrs}h left · everyone restarts on Monday · drag to look along the road`)}</div>}
      <div className="relative h-[52svh] rounded-xl overflow-hidden border border-white/10 bg-[#0c0f14]">
        <iframe ref={fr} src="/agencymap.html" title="map" className="absolute inset-0 w-full h-full" style={{ border: 0 }} onLoad={send} />
        {!m && <div className="absolute inset-0 flex items-center justify-center text-parchment/50 text-[13px]">{L('正在打开地图…', 'Opening the map…')}</div>}
      </div>
      <div className="space-y-0.5 max-h-[20svh] overflow-y-auto">{(m?.list || []).slice(0, 30).map((x: any, i: number) => <div key={i} className={`flex text-[12.5px] px-2 py-0.5 rounded ${x.me ? 'bg-[#e6c76e]/10 text-[#f0d488]' : 'text-parchment/70'}`}><span className="w-6 tabular-nums text-parchment/40">{i + 1}</span><span className="flex-1 truncate">{x.me ? `${x.name}（${L('你', 'you')}）` : x.name}{x.npc && <span className="text-parchment/35 text-[11px]"> · {L('老牌', 'house')}</span>}</span><span className="tabular-nums">{L(`第 ${x.stage} 关`, `Stage ${x.stage}`)}</span></div>)}</div>
    </div>
  );
}


// Boss 对决：上面 3D 画面播，下面两条血条跟着每一下扣，结束出结果。可以跳过。
function Battle({ f, en, onClose }: { f: any; en: boolean; onClose: () => void }) {
  const L = (zh: string, e: string) => (en ? e : zh);
  const ref = useRef<HTMLIFrameElement | null>(null);
  const [us, setUs] = useState(100), [foe, setFoe] = useState(100), [log, setLog] = useState<string[]>([]), [done, setDone] = useState(false), [res, setRes] = useState(false);
  const seen = useRef<Set<number>>(new Set()); const started = useRef(false);
  const name = (id: string) => f.squad.find((d: any) => d.id === id)?.name || '';
  const apply = useCallback((h: any) => {
    if (seen.current.has(h.t)) return; seen.current.add(h.t);
    if (h.to === 'foe') setFoe((v) => Math.max(0, v - h.dmg)); else setUs((v) => Math.max(0, v - h.dmg));
    const who = h.who === 'foe' ? (en ? f.foeEn : f.foe) : name(h.who);
    setLog((l) => [...l.slice(-2), `${who}：${en ? h.en : h.zh}${h.crit ? (en ? ' — critical!' : ' —— 暴击！') : ''}`]);
  }, [f, en]); // eslint-disable-line
  const finish = useCallback(() => { for (const h of f.hits) apply(h); setDone(true); setTimeout(() => setRes(true), 1100); }, [f, apply]);
  useEffect(() => {
    const start = () => { if (started.current) return; started.current = true; ref.current?.contentWindow?.postMessage({ type: 'battle', squad: f.squad, foe: f.foe, hits: f.hits, win: f.win, dur: f.dur }, location.origin); };
    const on = (e: MessageEvent) => { if (e.origin !== location.origin || e.source !== ref.current?.contentWindow) return; const d = e.data || {};
      if (d.type === 'ready') start();
      if (d.type === 'bhit') { const h = f.hits.find((x: any) => x.t === d.t); if (h) apply(h); }
      if (d.type === 'bend') finish(); };
    addEventListener('message', on);
    // 3D 起不来（老手机没 WebGL）：按同一条时间轴只播血条
    const fb = setTimeout(() => { if (started.current) return; started.current = true; f.hits.forEach((h: any) => setTimeout(() => apply(h), h.t + 350)); setTimeout(finish, f.dur); }, 3000);
    return () => { removeEventListener('message', on); clearTimeout(fb); };
  }, [f, apply, finish]);
  const skip = () => { ref.current?.contentWindow?.postMessage({ type: 'skip' }, location.origin); finish(); };
  const Bar = ({ v, c, label }: { v: number; c: string; label: string }) => (
    <div className="flex-1 min-w-0"><div className="flex justify-between text-[11.5px] text-parchment/70 mb-1"><span className="truncate">{label}</span><span className="tabular-nums">{v}</span></div>
      <div className="h-2.5 rounded-full bg-white/10 overflow-hidden"><div className="h-full rounded-full transition-[width] duration-300" style={{ width: `${v}%`, background: c }} /></div></div>
  );
  return (
    <div className="fixed inset-0 z-[70] bg-black/85 backdrop-blur-sm flex items-center justify-center">
      <div className="w-full max-w-md px-4">
        <div className="text-center mb-2"><div className="text-[11px] tracking-[.22em] text-[#e8a87c]">BOSS</div><div className="font-serif text-[19px] text-[#efe6d2]">{en ? f.titleEn : f.titleZh}</div></div>
        <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-[#0b0c12]" style={{ aspectRatio: '3 / 2' }}>
          <iframe ref={ref} src="/agency3d.html?battle=1" className="absolute inset-0 w-full h-full" title="battle" />
          {!done && <button onClick={skip} className="absolute top-2 right-2 h-7 px-3 rounded-full bg-black/50 border border-white/15 text-[12px] text-parchment/80">{L('跳过', 'Skip')}</button>}
          {res && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 bg-black/55">
              <div className="font-serif text-[26px]" style={{ color: f.win ? '#f0c27a' : '#c9a0ff' }}>{f.win ? L('破案！', 'Case closed!') : L('让他跑了……', 'He got away…')}</div>
              <div className="text-[13px] text-parchment/80 mt-1.5 leading-relaxed">{f.win ? L(`${f.foe} 落网，赏金 $${f.cash}。侦探们继续往前破。`, `${f.foeEn} is in cuffs. Bounty $${f.cash}. The team presses on.`) : L('15 分钟后能再战。或者去玩一局海龟汤、剧本杀，回来立刻再战，还带 10% 灵感加成。', 'Rematch in 15 minutes — or play a round of Turtle Soup or a murder mystery and come back to fight right away, +10% inspired.')}</div>
            </div>
          )}
        </div>
        <div className="flex gap-3 mt-3"><Bar v={us} c="#7fb8d8" label={L('我方侦探', 'Your team')} /><Bar v={foe} c="#c0453f" label={en ? f.foeEn : f.foe} /></div>
        <div className="mt-3 h-[60px] text-[12.5px] text-parchment/75 space-y-0.5 overflow-hidden">{log.map((x, i) => <div key={i} className="truncate" style={{ opacity: 0.45 + (i + 1) / log.length * 0.55 }}>{x}</div>)}</div>
        {res && <div className="flex gap-2 mt-1">{!f.win && <a href="/" className="flex-1 h-11 rounded-xl flex items-center justify-center font-serif text-[15px] text-[#1a1208]" style={{ background: GOLD }}>{L('去玩一局', 'Play a game')}</a>}<button onClick={onClose} className="flex-1 h-11 rounded-xl border border-white/15 text-[15px] text-parchment/90">{f.win ? L('继续', 'Continue') : L('回侦探社', 'Back to agency')}</button></div>}
      </div>
    </div>
  );
}
