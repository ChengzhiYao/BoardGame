'use client';
// 「我的大厅」：老玩家每次打开谜夜看到的地方——进行中的局、再开一局、玩过的局、我的额度。
import QuestButton from '@/components/QuestButton';
import { useHomeBgSrc } from '@/components/useHomeBg';
import PartyPass from '@/components/PartyPass';
import { DailyCard } from '@/components/Daily';
import { LevelChip, CheckinButton } from '@/components/Progress';
import OpenRooms from '@/components/OpenRooms';
import RanksCard from '@/components/RanksCard';
import TonightCard from '@/components/TonightCard';
import AgencyPet from '@/components/AgencyPet';
import AgencyHero from '@/components/AgencyHero';
import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getClientLang, setClientLang, type Lang } from '@/lib/i18n';
import { signOut, signInWithGoogle } from '@/lib/auth';
import { startRoom } from '@/lib/startRoom';
import EmailLogin from '@/components/EmailLogin';
import { HomeTopBar, GameGrid, GameSheet, ResumeRooms, SectionLabel, TILE } from '@/components/HomeHub';
import { type GM } from '@/components/GameShowcase';
import { BGS } from '@/lib/progress';
import FloatSpace, { useSpaceMode } from '@/components/FloatSpace';
import DesktopApp from '@/components/DesktopApp';
import { useOrbit } from '@/components/useOrbit';

type Hist = { id: string; name: string; mode: GM; at: string; mins: number; people: number; ending: string };

export default function PlayHub() {
  const router = useRouter();
  const [lang, setLang] = useState<Lang>('zh');
  const en = lang === 'en';
  const [acct, setAcct] = useState<any>(null);
  const [name, setName] = useState('');
  const [hist, setHist] = useState<Hist[] | null>(null);
  const [picked, setPicked] = useState<GM | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [loginGate, setLoginGate] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const bgRef = useRef<HTMLIFrameElement | null>(null);
  const bgSrc = useHomeBgSrc();
  // 背景要看得见:顶部基本不压暗,往下滚才逐渐压暗;「看看背景」藏起整页(含侧边好友栏)
  const [peek, setPeek] = useState(false);
  const space = useSpaceMode();
  const orbit = useOrbit(bgRef);
  const [dim, setDim] = useState(0);
  useEffect(() => {
    const on = () => setDim(Math.max(0, Math.min(1, (window.scrollY - window.innerHeight * 0.15) / (window.innerHeight * 0.7))));
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => {
    if (peek) document.body.setAttribute('data-peek', ''); else document.body.removeAttribute('data-peek');
    return () => document.body.removeAttribute('data-peek');
  }, [peek]);
  const bgName = (() => { let id = 'night'; try { id = localStorage.getItem('mn_bg') || 'night'; } catch {} const b = BGS.find((x) => x.id === id) || BGS[0]; return en ? b.en : b.zh; })();

  useEffect(() => {
    setLang(getClientLang());
    try { localStorage.setItem('mn_returning', '1'); } catch {}
    fetch('/api/billing/status').then((r) => r.json()).then((d) => {
      setAcct(d || { loggedIn: false });
      const n = d?.displayName || (() => { try { return localStorage.getItem('name') || ''; } catch { return ''; } })() || (d?.email ? String(d.email).split('@')[0] : '');
      setName(n);
      // 登录前点了要登录的游戏：登录回来直接开
      let pend: any = null; try { pend = JSON.parse(localStorage.getItem('pendingGame') || 'null'); } catch {}
      if (d?.loggedIn && pend?.ts && Date.now() - pend.ts < 600000) { try { localStorage.removeItem('pendingGame'); } catch {} go(pend.mode, pend.name || n, !!pend.quick); }
    }).catch(() => setAcct({ loggedIn: false }));
    fetch('/api/rooms/history').then((r) => r.json()).then((d) => setHist(Array.isArray(d?.rooms) ? d.rooms : [])).catch(() => setHist([]));
    // 3D 背景跟着倾斜/鼠标
    const send = (x: number, y: number) => { try { bgRef.current?.contentWindow?.postMessage({ type: 'tilt', x, y }, '*'); } catch {} };
    let base: any = null;
    const onOri = (e: DeviceOrientationEvent) => { if (e.beta == null || e.gamma == null) return; if (!base) base = { b: e.beta, g: e.gamma }; send((e.gamma - base.g) / 18, -(e.beta - base.b) / 22); };
    const onMove = (e: PointerEvent) => { if (e.pointerType === 'mouse') send((e.clientX / innerWidth - 0.5) * 2, -(e.clientY / innerHeight - 0.5) * 2); };
    window.addEventListener('deviceorientation', onOri); window.addEventListener('pointermove', onMove);
    return () => { window.removeEventListener('deviceorientation', onOri); window.removeEventListener('pointermove', onMove); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function go(mode: GM | string, nm?: string, quick = false) {
    if (mode === 'market') { router.push('/market'); return; }
    const n = (nm ?? name).trim() || (en ? 'Player' : '玩家');
    setBusy(String(mode)); setErr('');
    const r = await startRoom(String(mode), n, en ? 'en' : 'zh', { quick });
    if (r.url) { window.location.href = r.url; return; }
    setBusy(null);
    if (r.login) { setPicked(null); setLoginGate(true); return; }
    if (r.upgrade) { router.push('/upgrade'); return; }
    setErr(r.error || '');
  }

  const hour = new Date().getHours();
  const hello = en ? (hour < 5 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening') : (hour < 5 ? '夜深了' : hour < 12 ? '早上好' : hour < 18 ? '下午好' : '晚上好');
  const dateLine = new Date().toLocaleDateString(en ? 'en-US' : 'zh-CN', { month: 'long', day: 'numeric', weekday: 'short' });
  const hm = (s: number) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return en ? `${h}h ${m}m` : `${h} 小时 ${m} 分`; };
  const when = (iso: string) => { const d = new Date(iso); const days = Math.floor((Date.now() - d.getTime()) / 86400000); return days < 1 ? (en ? 'Today' : '今天') : days < 2 ? (en ? 'Yesterday' : '昨天') : d.toLocaleDateString(en ? 'en-US' : 'zh-CN', { month: 'short', day: 'numeric' }); };
  const shownHist = (hist || []).slice(0, showAll ? 20 : 5);
  const hideHist = (id: string) => {
    setHist((l) => (l || []).filter((x) => x.id !== id));
    fetch('/api/rooms/history', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ hide: id }) }).catch(() => {});
  };

  const helloNode = (
<>
        {/* 问候 + 我的额度 */}
        <section className="relative">
          {acct?.loggedIn && <div className="absolute right-0 top-0 flex items-start gap-3"><QuestButton en={en} /><CheckinButton en={en} /></div>}
          <div className="text-[11px] tracking-[.25em] text-[#c9a96e]/70">{dateLine}</div>
          <h1 className={`mt-1.5 ${acct?.loggedIn ? 'pr-36' : ''} font-serif font-semibold text-[28px] sm:text-4xl tracking-wide text-[#efe6d2] truncate`}>{hello}{name ? (en ? `, ${name}` : `，${name}`) : ''}</h1>
          {acct?.loggedIn && <div><LevelChip en={en} /></div>}
          {acct?.loggedIn && (
            <a href="/upgrade" className="mt-3 flex items-center gap-x-4 gap-y-1 flex-wrap text-[12.5px] text-parchment/60">
              {acct.whitelisted || acct.member
                ? <span><span className="text-[#c9a96e]">✦ {en ? 'Member' : '会员'}</span>{acct.memberPremiumLimit ? (en ? ` · ${Math.max(0, acct.memberPremiumLimit - (acct.memberPremiumUsed || 0))} premium left this month` : ` · 本月豪华还剩 ${Math.max(0, acct.memberPremiumLimit - (acct.memberPremiumUsed || 0))} 局`) : ''}</span>
                : <>
                    <span>{en ? 'Premium games ' : '豪华局数 '}<b className="text-[#ece3cf] font-serif">{acct.credits ?? 0}</b></span>
                    <span className="text-[#c9a96e]">{en ? 'Get more →' : '获取更多 →'}</span>
                  </>}
            </a>
          )}
          {acct && !acct.loggedIn && (
            <button onClick={() => setLoginGate(true)} className="mt-3 text-[13px] text-[#c9a96e] border-b border-[#c9a96e]/40">{en ? 'Sign in to keep your games and history →' : '登录后，你的局和记录会一直保存 →'}</button>
          )}
        </section>

</>
  );
  const liveNode = (<div className="flex flex-col gap-6">
        <ResumeRooms lang={lang} heading={en ? 'In progress' : '进行中'} />

        <OpenRooms en={en} onLogin={() => setLoginGate(true)} />

  </div>);
  const startNode = (
<>
        <section>
          <SectionLabel>{en ? 'Start a game' : '开一局'}</SectionLabel>
          <div className="mb-3 space-y-2.5"><DailyCard en={en} /><TonightCard en={en} /><RanksCard en={en} /></div>
          {!acct?.whitelisted && <div className="mb-3"><PartyPass en={en} until={acct?.partyUntil} /></div>}
        </section>
</>
  );
  const gridNode = (
<>
        <section>
          <SectionLabel>{en ? 'Games' : '玩法'}</SectionLabel>
          <GameGrid lang={lang} onPick={(g) => (g === 'market' ? router.push('/market') : setPicked(g))} />
          {err && <p className="mt-2 text-sm text-[#e06060]">{err}</p>}
        </section>

</>
  );
  const playedNode = (
<>
        <section>
          <SectionLabel right={(hist?.length || 0) > 5 ? <button onClick={() => setShowAll((v) => !v)} className="text-[12px] text-parchment/50 hover:text-parchment shrink-0">{showAll ? (en ? 'Less' : '收起') : (en ? `All ${hist!.length}` : `全部 ${hist!.length} 局`)}</button> : null}>
            {en ? 'Played' : '玩过的局'}
          </SectionLabel>
          {hist === null && <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-[74px] rounded-xl bg-white/[0.03] animate-pulse" />)}</div>}
          {hist && hist.length === 0 && (
            <div className="rounded-xl border border-dashed border-[#d8c7a8]/15 px-5 py-7 text-center">
              <div className="font-serif text-[15px] text-parchment/70">{en ? 'No finished games yet.' : '还没有玩完的局。'}</div>
              <button onClick={() => go('soup')} disabled={!!busy} className="mt-2 text-[13px] text-[#c9a96e] border-b border-[#c9a96e]/40">{busy === 'soup' ? (en ? 'Opening…' : '正在开房…') : (en ? 'Start with a 15-minute lateral puzzle →' : '先来一碗 15 分钟的海龟汤 →')}</button>
            </div>
          )}
          <div className="flex flex-col gap-2">
            {shownHist.map((h) => {
              const t = TILE[h.mode];
              return (
                <div key={h.id} className="flex items-stretch rounded-xl bg-[#0b0c0f]/60 backdrop-blur-md border border-[#d8c7a8]/[0.12] overflow-hidden">
                  <a href={`/room/${h.id}`} className="flex-1 min-w-0 flex gap-3 px-4 py-3 hover:bg-white/[0.02]">
                    <span className="mt-0.5 w-8 h-8 rounded-lg border border-[#d8c7a8]/15 flex items-center justify-center shrink-0">
                      {t && <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" className="text-[#d8c7a8]/60">{t.icon}</svg>}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block truncate font-serif text-[15px] text-[#ece3cf]">{t ? (en ? t.short.en : t.short.zh) : h.name}</span>
                      <span className="block text-[11.5px] text-parchment/45 mt-0.5">{when(h.at)} · {h.people} {en ? (h.people > 1 ? 'players' : 'player') : '人'} · {h.mins} {en ? 'min' : '分钟'}</span>
                      {h.ending && <span className="block mt-1 font-serif italic text-[12.5px] text-parchment/55 line-clamp-1">“{h.ending}”</span>}
                    </span>
                  </a>
                  <button onClick={() => go(h.mode)} disabled={!!busy} title={en ? 'Play this again' : '同样的玩法再来一局'}
                    className="shrink-0 px-3.5 flex flex-col items-center justify-center gap-0.5 border-l border-[#d8c7a8]/[0.08] text-[#c9a96e] hover:bg-[#c9a96e]/[0.06] disabled:opacity-50">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
                    <span className="text-[10.5px] tracking-wider">{busy === h.mode ? '…' : (en ? 'Again' : '再来')}</span>
                  </button>
                  <button data-nodrag onClick={() => hideHist(h.id)} title={en ? 'Remove from this list' : '从列表里关掉这条记录'} aria-label={en ? 'Remove' : '关掉'}
                    className="shrink-0 px-3 flex items-center justify-center border-l border-[#d8c7a8]/[0.08] text-parchment/35 hover:text-parchment/80 hover:bg-white/[0.04]">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
                  </button>
                </div>
              );
            })}
          </div>
        </section>

</>
  );

  return (
    <main className="min-h-screen flex flex-col items-center" style={{ touchAction: 'pan-y' }} onPointerDown={(e) => orbit.onPointerDown(e)}>
      <style>{`body[data-peek] *{visibility:hidden}body[data-peek] .mn-keep,body[data-peek] .mn-keep *{visibility:visible}`}</style>
      <iframe ref={bgRef} src={bgSrc} title="" aria-hidden tabIndex={-1} className="mn-keep fixed inset-0 w-full h-full border-0 pointer-events-none -z-20" />
      <div className="fixed inset-0 pointer-events-none -z-10" style={{ background: 'linear-gradient(to bottom, rgba(12,13,16,.12), rgba(12,13,16,.22) 35%, rgba(12,13,16,.5) 75%, rgba(12,13,16,.7))' }} />
      <div className="fixed inset-0 pointer-events-none -z-10" style={{ background: 'rgba(12,13,16,.6)', opacity: dim, transition: 'opacity .25s linear' }} />
      {!peek && (
        <button onClick={() => setPeek(true)} className={`fixed z-30 ${space ? 'right-4' : 'left-4'} flex items-center gap-2 h-9 pl-3 pr-3.5 rounded-full bg-black/35 backdrop-blur-md border border-white/15 text-[12px] tracking-[.08em] text-parchment/80 hover:text-parchment`} style={{ bottom: 'calc(env(safe-area-inset-bottom) + 18px)' }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg>
          {en ? 'View scene' : '看看背景'}
        </button>
      )}

      {!peek && space && <DesktopApp en={en} right={132} />}
      {peek && (
        <div className="mn-keep fixed inset-0 z-[80] cursor-grab" style={{ touchAction: 'none' }} onPointerDown={(e) => { e.stopPropagation(); orbit.onPointerDown(e, true); }} onClick={() => { if (!orbit.moved.current) setPeek(false); }}>
          <div className="absolute left-0 right-0 flex flex-col items-center gap-2" style={{ bottom: 'calc(env(safe-area-inset-bottom) + 28px)' }}>
            <div className="px-4 py-2 rounded-full bg-black/40 backdrop-blur-md border border-white/15 text-[13px] text-parchment/90 tracking-[.1em]">
              {bgName}
              <a href="/me" onClick={(e) => e.stopPropagation()} className="ml-3 text-[#c9a96e] border-b border-[#c9a96e]/40">{en ? 'Change' : '换一个'}</a>
            </div>
            <div className="text-[11px] tracking-[.2em] text-parchment/50">{en ? 'Drag to look around · tap to return' : '拖动转视角 · 点一下返回'}</div>
          </div>
        </div>
      )}
      <HomeTopBar lang={lang} home="/play" onLang={(l) => { setClientLang(l); setLang(l); }} account={acct}
        onLogin={() => setLoginGate(true)}
        onLogout={async () => { await signOut(); window.location.href = en ? '/en' : '/zh'; }}
        menu={[
          ...(acct?.loggedIn ? [{ label: en ? 'My account' : '我的账号', href: '/account', icon: 'account' as const, group: 1 }] : []),
          ...(acct?.loggedIn ? [{ label: en ? 'My collection' : '我的收藏', href: '/me', icon: 'trophy' as const, group: 1 }] : []),
          { label: en ? 'Daily Soup' : '每日一汤', href: '/daily', icon: 'play' as const, group: 1 },
          { label: en ? 'Detective Agency' : '侦探社', href: '/agency', icon: 'book' as const, group: 1 },
          { label: en ? 'Leaderboard' : '排行榜', href: '/ranks', icon: 'trophy' as const, group: 1 },
          { label: en ? 'Tonight’s Ghost Story' : '今夜怪谈', href: '/tonight', icon: 'music' as const, group: 1 },
          { label: en ? 'Prices & my games' : '价格与局数', href: '/upgrade', icon: 'price' as const, group: 1 },
          { label: en ? 'About MystNight' : '关于谜夜', href: en ? '/en?landing=1' : '/zh?landing=1', icon: 'about' as const, group: 2 },
          { label: en ? 'Blog' : '博客', href: en ? '/en/blog' : '/zh/blog', icon: 'blog' as const, group: 3 },
        ]} />

      <div className={space ? "w-full pb-10" : "w-full max-w-3xl px-4 sm:px-6 flex flex-col gap-6 sm:gap-8 pb-20"} style={{ paddingTop: 'calc(env(safe-area-inset-top) + 72px)' }}>
        {space ? (
          <FloatSpace resetSignal={0} items={[
            { id: 'hello', col: 0, node: <div className="rounded-2xl bg-[#0b0c0f]/55 backdrop-blur-md border border-[#d8c7a8]/[0.12] px-5 py-4">{helloNode}</div> },
            { id: 'agency', col: 0, node: <AgencyHero en={en} /> },
            { id: 'live', col: 0, node: liveNode },
            { id: 'start', col: 0, node: startNode },
            { id: 'grid', col: 1, node: gridNode },
            { id: 'played', col: 1, node: playedNode },
          ]} />
        ) : (<>
          {helloNode}<AgencyHero en={en} />{liveNode}{startNode}{gridNode}{playedNode}
        </>)}
        <footer className="flex items-center justify-center gap-5 text-[12px] text-parchment/35 pt-2">
          <a href={en ? '/en?landing=1' : '/zh?landing=1'} className="hover:text-parchment/70">{en ? 'About MystNight' : '关于谜夜'}</a>
          <a href="/upgrade" className="hover:text-parchment/70">{en ? 'Prices' : '价格'}</a>
          <a href={en ? '/en/blog' : '/zh/blog'} className="hover:text-parchment/70">{en ? 'Blog' : '博客'}</a>
        </footer>
      </div>

      <AgencyPet en={en} />
      <GameSheet lang={lang} game={picked} busy={!!busy} needName={!acct?.displayName} name={name} setName={setName} onStart={(g) => go(g)} onClose={() => setPicked(null)} />

      {loginGate && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center" onClick={() => setLoginGate(false)}>
          <div className="w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl bg-[#0f1013] border border-[#d8c7a8]/15 px-5 pt-5 space-y-3" style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }} onClick={(e) => e.stopPropagation()}>
            <div className="font-serif text-lg text-[#efe6d2]">{en ? 'Sign in to play' : '登录后开始'}</div>
            <p className="text-parchment/55 text-sm">{en ? 'Your game starts right after you sign in.' : '登录后马上开始这局，你的记录也会一直保存。'}</p>
            <button onClick={() => signInWithGoogle('/play').catch(() => {})} className="w-full py-3 rounded-xl bg-[#7d1d1d] border border-[#a83232]/60 text-[#f2ead9] text-sm">{en ? 'Continue with Google' : '用 Google 登录'}</button>
            <button onClick={() => { setLoginGate(false); setEmailOpen(true); }} className="w-full py-3 rounded-xl border border-[#d8c7a8]/20 text-parchment/80 text-sm">{en ? 'Use email' : '用邮箱登录'}</button>
          </div>
        </div>
      )}
      {emailOpen && <EmailLogin onClose={() => setEmailOpen(false)} />}
    </main>
  );
}
