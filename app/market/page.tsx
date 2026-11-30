'use client';
// 身价场 2.0:身价分段位(头像框/名字/徽章越来越华丽),每个动作都有反馈(飘字、金币飞进现金、成交大场面、
// 命运卡翻牌、段位晋升、挣断锁链)。上面是我的身价卡,下面分页:市场 / 我的人 / 排行 / 动态。数据接口不变。
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { getClientLang } from '@/lib/i18n';
import Icon from '@/components/Icon';
import { TIER_CSS, TierAvatar, TierName, TierBadge, TierGem, Crown } from '@/components/market/Tier';
import { FxLayer, BuyScene, FateScene, TierUp, FreeScene, type Float, type Coins } from '@/components/market/Fx';
import { tierOf, nextTier, type Tier } from '@/lib/market/tier';
const noEmoji = (t: string) => String(t || '').replace(/\p{Extended_Pictographic}️?/gu, '').replace(/\s{2,}/g, ' ').trim();

type Tab = 'market' | 'team' | 'rank' | 'feed';
const openProfile = (id: string) => { try { window.dispatchEvent(new CustomEvent('mn-profile', { detail: { id } })); } catch {} };
const fmt = (n: number) => '¥' + Math.round(n || 0).toLocaleString();
const center = (el?: Element | null) => { if (!el) return { x: innerWidth / 2, y: innerHeight / 2 }; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };

export default function MarketPage() {
  const [en, setEn] = useState(false);
  const L = (zh: string, e: string) => (en ? e : zh);
  const [s, setS] = useState<any>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState('');
  const [toast, setToast] = useState<{ t: string; good: boolean } | null>(null);
  const [q, setQ] = useState('');
  const [onlyAfford, setOnlyAfford] = useState(false);
  const [tab, setTab] = useState<Tab>('market');
  const [sheet, setSheet] = useState<any>(null);
  const [nick, setNick] = useState('');
  const [help, setHelp] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  // 动效
  const [floats, setFloats] = useState<Float[]>([]);
  const [coins, setCoins] = useState<Coins[]>([]);
  const [shake, setShake] = useState(false);
  const [buyFx, setBuyFx] = useState<any>(null);
  const [fateOpen, setFateOpen] = useState(false);
  const [fateRes, setFateRes] = useState<any>(null);
  const [tierUp, setTierUp] = useState<Tier | null>(null);
  const [freeFx, setFreeFx] = useState(false);
  const [fx, setFx] = useState<Record<string, string>>({}); // 某个队员身上正在播的动效:hearts / zap / hop / gone
  const cashRef = useRef<HTMLDivElement>(null);
  const nid = useRef(1);

  useEffect(() => { try { setEn(getClientLang() === 'en'); } catch {} try { if (!localStorage.getItem('mk_help')) { setHelp(true); localStorage.setItem('mk_help', '1'); } } catch {} }, []);
  async function load() {
    try {
      const r = await fetch('/api/market/state'); const d = await r.json(); setS(d);
      if (d?.notices?.length) flash(noEmoji(d.notices.length > 1 ? d.notices[0] + L(` 等 ${d.notices.length} 条`, ` +${d.notices.length - 1} more`) : d.notices[0]), true);
      // 段位升了:放一次晋升大场面(按设备记住看过的最高段位)
      if (d?.me) { const t = tierOf(d.me.price); try { const seen = localStorage.getItem('mk_tier'); if (seen && TIER_ORDER.indexOf(t.id) > TIER_ORDER.indexOf(seen)) setTierUp(t); localStorage.setItem('mk_tier', t.id); } catch {} }
    } catch {}
    setLoaded(true);
  }
  useEffect(() => { load(); const id = setInterval(() => { if (!document.hidden) load(); }, 15000); return () => clearInterval(id); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const tt = useRef<any>(null);
  function flash(t: string, good = true) { setToast({ t, good }); clearTimeout(tt.current); tt.current = setTimeout(() => setToast(null), 2600); try { navigator.vibrate?.(good ? 20 : [30, 40, 30]); } catch {} }
  function float(at: { x: number; y: number }, text: string, tone: Float['tone'] = 'gold') { const id = nid.current++; setFloats((f) => [...f, { id, x: at.x, y: at.y - 10, text, tone }]); setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id)), 1500); }
  function coinsTo(from: { x: number; y: number }, n = 10) { const to = center(cashRef.current); const id = nid.current++; setCoins((c) => [...c, { id, x: from.x, y: from.y, tx: to.x, ty: to.y, n }]); setTimeout(() => setCoins((c) => c.filter((x) => x.id !== id)), 1700); }
  function bump() { setShake(true); setTimeout(() => setShake(false), 450); try { navigator.vibrate?.([20, 30, 40]); } catch {} }
  function mark(id: string, kind: string, ms = 1400) { setFx((m) => ({ ...m, [id]: kind })); setTimeout(() => setFx((m) => { const n = { ...m }; delete n[id]; return n; }), ms); }

  async function post(url: string, body?: any) {
    setBusy(url + (body?.targetId || ''));
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.ok) return d;
      const m: any = { poor: L('现金不够', 'Not enough cash'), protected: L('对方在保护期，暂时买不了', 'They’re protected for now'), working: L('对方正在打工', 'They’re at work'), trade_limit: L('今天交易次数用完了', 'Daily trade limit reached'), target_limit: L('TA 今天已经被买了 2 次', 'Bought twice today already'), capped: L('对方已经有 10 个人，买不了', 'They hold 10 already'), claimed: L('今天已经领过了', 'Already claimed today'), used: L('今天已经抽过了', 'Already drawn today'), free: L('你是自由身', 'You’re free') };
      flash(m[d.reason] || L('没成功，再试一次', 'Didn’t work, try again'), false);
      return null;
    } catch { flash(L('网络不太好', 'Network error'), false); return null; } finally { setBusy(''); }
  }

  // —— 各个动作(带动效)——
  async function claimDaily(e: React.MouseEvent) { const at = center(e.currentTarget); const d = await post('/api/market/daily'); if (d) { coinsTo(at, 12); setTimeout(() => float(center(cashRef.current), '+' + fmt(d.reward)), 900); load(); } }
  async function claimQuest(e: React.MouseEvent) { const at = center(e.currentTarget); const d = await post('/api/market/quest'); if (d) { coinsTo(at, 16); setTimeout(() => float(center(cashRef.current), '+' + fmt(d.reward)), 900); load(); } }
  async function hype(e: React.MouseEvent) { const at = center(e.currentTarget); const d = await post('/api/market/hype'); if (d) { float(at, L('身价 +', 'Price +') + (d.newPrice - (s?.me?.price || 0) > 0 ? fmt(d.newPrice - s.me.price) : ''), 'teal'); load(); } }
  async function buy(r: any) { const d = await post('/api/market/buy', { targetId: r.id }); if (d) { bump(); setBuyFx({ name: r.name, avatar: r.avatar, from: d.price, to: d.newPrice }); load(); } }
  async function work(t: any, el?: Element | null) { const d = await post('/api/market/work', { targetId: t.id }); if (d) { mark(t.id, 'hop'); const at = center(el); coinsTo(at, 8); float(at, '+' + fmt(d.earn)); } return d; }
  async function workAll() { const idle = (s?.team || []).filter((x: any) => !x.working); for (const t of idle) { await work(t, document.querySelector(`[data-tok="${t.id}"]`)); await new Promise((r) => setTimeout(r, 180)); } load(); }
  async function interact(t: any, kind: 'soothe' | 'torment') {
    setSheet(null); const el = document.querySelector(`[data-tok="${t.id}"]`); const at = center(el);
    const d = await post('/api/market/interact', { targetId: t.id, kind });
    if (!d) return; mark(t.id, kind === 'soothe' ? 'hearts' : 'zap', 1500); if (kind === 'torment') bump();
    if (d.dPrice) float({ x: at.x, y: at.y - 20 }, L('身价 ', 'Price ') + (d.dPrice > 0 ? '+' : '') + d.dPrice, d.dPrice > 0 ? 'pink' : 'red');
    if (d.dCash) setTimeout(() => { float({ x: at.x, y: at.y + 10 }, L('现金 ', 'Cash ') + (d.dCash > 0 ? '+' : '') + d.dCash, d.dCash > 0 ? 'gold' : 'red'); if (d.dCash > 0) coinsTo(at, 5); }, 350);
    load();
  }
  async function release(t: any) { setSheet(null); mark(t.id, 'gone', 1200); const d = await post('/api/market/release', { targetId: t.id }); if (d) { flash(L(`${t.name} 自由了`, `${t.name} is free`)); setTimeout(load, 900); } }
  async function saveNick(t: any) { setSheet(null); const d = await post('/api/market/nick', { targetId: t.id, name: nick }); if (d) { flash(nick ? L(`以后叫 TA「${nick}」`, `Now called “${nick}”`) : L('绰号清掉了', 'Nickname cleared')); load(); } }
  async function please(e: React.MouseEvent) { const at = center(e.currentTarget); const d = await post('/api/market/please'); if (d) { coinsTo(at, 6); float(at, '+' + fmt(d.gain)); load(); } }
  async function redeem() { const d = await post('/api/market/redeem'); if (d) { setFreeFx(true); load(); } }
  async function drawFate() { const d = await post('/api/market/fate'); if (d) { setTimeout(() => { setFateRes(d); if ((d.dCash || 0) + (d.dPrice || 0) < 0) bump(); }, 350); load(); } else setFateOpen(false); }

  const me = s?.me;
  const list = useMemo(() => {
    let l = (s?.list || []);
    if (q.trim()) l = l.filter((r: any) => r.name.toLowerCase().includes(q.trim().toLowerCase()));
    if (onlyAfford && me) l = l.filter((r: any) => r.status === 'buyable' && r.price <= me.cash);
    return l;
  }, [s, q, onlyAfford, me]);

  if (!loaded) return <main className="min-h-[100svh] flex items-center justify-center text-parchment/50"><style>{TIER_CSS}</style>…</main>;
  if (!s || !s.loggedIn) return (
    <main className="min-h-[100svh] flex flex-col items-center justify-center gap-4 text-parchment px-6 text-center">
      <span className="w-16 h-16 rounded-full flex items-center justify-center bg-[#c9a54a]/15 border border-[#c9a54a]/40 text-[#e6c76e]"><Icon n="coin" size={30} /></span>
      <h1 className="font-serif text-[24px] text-[#f1e3b8]">{L('身价场', 'The Market')}</h1>
      <p className="text-parchment/65 text-[14px] leading-relaxed max-w-xs">{L('每个玩家都有身价。买下别人、派 TA 打工、冲上资产排行榜。登录就能进场，永久免费。', 'Every player has a price. Buy players, send them to work, climb the rich list. Free — just sign in.')}</p>
      <a href="/play" className="px-6 py-3 rounded-xl bg-[#c9a54a] text-[#14110a] font-medium">{L('去登录', 'Sign in')}</a>
    </main>
  );
  const myTier = tierOf(me.price); const nt = nextTier(me.price);
  const protectedNow = me.protectedUntil && new Date(me.protectedUntil) > new Date();
  const myRank = (s.leaderboard || []).findIndex((r: any) => r.id === me.id) + 1;
  const qDone = [me.quest.buy >= 1, me.quest.work >= 1, me.quest.social >= 1];
  const idle = (s.team || []).filter((t: any) => !t.working).length;

  return (
    <main className={`min-h-[100svh] text-parchment pb-44 overflow-x-hidden ${shake ? 'mk-shake' : ''}`}>
      <style>{TIER_CSS + PAGE_CSS}</style>
      <div aria-hidden className="fixed inset-0 -z-10" style={{ background: `radial-gradient(90% 45% at 50% 0%, ${myTier.glow.replace(/[\d.]+\)$/, '.22)')}, transparent 65%), #0b0b0e` }} />
      <div aria-hidden className="fixed inset-0 -z-10 mk-dust" />

      <header className="sticky top-0 z-30 backdrop-blur-xl bg-[#0b0b0e]/75 border-b border-white/[0.06]" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="max-w-xl mx-auto h-12 px-3 flex items-center gap-2">
          <a href="/play" className="h-8 px-2.5 rounded-full flex items-center text-[13px] text-parchment/70 border border-white/10">{L('← 大厅', '← Hall')}</a>
          <div className="flex-1 text-center font-serif text-[17px] text-[#f1e3b8] tracking-[.2em]">{L('身价场', 'THE MARKET')}</div>
          <button onClick={() => setHelp(true)} className="h-8 w-8 rounded-full border border-white/10 text-parchment/60 flex items-center justify-center" aria-label="help"><Icon n="help" size={17} /></button>
        </div>
        <Ticker feed={s.feed} />
      </header>

      <div className="max-w-xl mx-auto px-4">
        {/* 我的身价卡 */}
        <HoloCard tier={myTier}>
          <div className="px-5 pt-5 flex items-center gap-4">
            <button onClick={() => setTierUp(myTier)} aria-label="tier"><TierAvatar url={me.avatar} name={me.name} price={me.price} size={74} /></button>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap"><TierName name={me.name} price={me.price} className="font-serif text-[21px] truncate max-w-full" /><TierBadge price={me.price} en={en} /></div>
              <div className="mt-1 text-[12px] text-parchment/60 flex items-center gap-1.5 flex-wrap">
                {me.ownerName ? <span className="inline-flex items-center gap-1 text-[#f0a88a]"><Icon n="chain" size={13} />{L(`被 ${me.ownerName} 持有`, `Owned by ${me.ownerName}`)}</span>
                  : protectedNow ? <span className="inline-flex items-center gap-1 text-[#9fe6d0]"><Icon n="shield" size={13} />{L('保护期中', 'Protected')}</span>
                    : <span className="inline-flex items-center gap-1"><Icon n="feather" size={13} />{L('自由身', 'Free agent')}</span>}
                {myRank ? <span className="text-parchment/40">· {L(`资产第 ${myRank} 名`, `#${myRank} rich list`)}</span> : null}
              </div>
              <div className="mt-1 text-[11px] text-parchment/40">{en ? me.rank.en : me.rank.zh} Lv.{me.rank.level} · XP {me.rank.exp}{me.rank.nextMin ? `/${me.rank.nextMin}` : ''}</div>
            </div>
          </div>
          <div className="mt-4 px-5 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] tracking-[.25em]" style={{ color: myTier.color }}>{L('我的身价', 'MY PRICE')}</div>
              <div className="font-serif leading-none mt-1 text-[#fbf3dd] mk-num" style={{ fontSize: 'clamp(34px, 11vw, 46px)', textShadow: `0 0 28px ${myTier.glow}` }}><Roll value={me.price} /></div>
            </div>
            <button disabled={!!busy || me.cash < (me.hypeCost || 0)} onClick={hype} className="shrink-0 h-10 px-3.5 rounded-xl text-[13px] text-[#1a1206] font-medium disabled:opacity-40 mk-press inline-flex items-center gap-1.5" style={{ background: 'linear-gradient(180deg,#ffe39a,#d9a640)', boxShadow: '0 6px 18px -6px rgba(242,207,107,.7)' }}><Icon n="flame" size={15} />{L(`炒作 ${fmt(me.hypeCost)}`, `Hype ${fmt(me.hypeCost)}`)}</button>
          </div>
          {nt && (
            <div className="mt-3 px-5">
              <div className="flex items-center justify-between text-[11px] text-parchment/50"><span className="inline-flex items-center gap-1"><TierGem id={myTier.id} />{en ? myTier.en : myTier.zh}</span><span>{L(`距 ${nt.zh} 还差 ${fmt(nt.min - me.price)}`, `${fmt(nt.min - me.price)} to ${nt.en}`)}</span><span className="inline-flex items-center gap-1">{en ? nt.en : nt.zh}<TierGem id={nt.id} /></span></div>
              <div className="mt-1.5 h-2 rounded-full bg-black/45 overflow-hidden"><motion.div className="h-full rounded-full mk-bar" style={{ background: `linear-gradient(90deg, ${myTier.color}, ${nt.color})` }} initial={{ width: 0 }} animate={{ width: Math.max(4, ((me.price - myTier.min) / (nt.min - myTier.min)) * 100) + '%' }} transition={{ duration: 1.1, ease: 'easeOut' }} /></div>
            </div>
          )}
          <div className="mt-4 grid grid-cols-3 border-t border-white/[0.08] divide-x divide-white/[0.08] bg-black/25">
            <div ref={cashRef}><Stat label={L('现金', 'Cash')} value={<Roll value={me.cash} />} /></div>
            <Stat label={L('总资产', 'Net worth')} value={<Roll value={me.assets} />} />
            <Stat label={L('我的人', 'Team')} value={`${me.holdings}/${me.holdCap}`} />
          </div>
        </HoloCard>

        {/* 被持有:主人 —锁链— 我 */}
        {me.ownerName && (
          <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-3 rounded-2xl border border-[#f0a88a]/30 bg-[#2a1410]/60 px-4 py-3">
            <div className="flex items-center gap-2">
              <TierAvatar url={me.ownerAvatar} name={me.ownerName} price={0} size={36} />
              <div className="flex-1 h-4 mk-chain" />
              <TierAvatar url={me.avatar} name={me.name} price={me.price} size={36} crown={false} />
            </div>
            <div className="mt-2 text-[12.5px] text-parchment/70">{L(`你现在归 ${me.ownerName}。讨好 TA 能拿零花钱，攒够 ${fmt(me.price)} 就能赎身。`, `${me.ownerName} owns you. Please them for pocket money, or pay ${fmt(me.price)} to break free.`)}</div>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button disabled={!!busy} onClick={please} className="h-10 rounded-xl bg-white/[0.07] border border-white/10 text-[13px] mk-press inline-flex items-center justify-center gap-1.5"><Icon n="hand" size={15} />{L('讨好主人', 'Please owner')}</button>
              <button disabled={!!busy || me.cash < me.price} onClick={redeem} className="h-10 rounded-xl text-[13px] font-medium text-[#0d1a15] disabled:opacity-40 mk-press inline-flex items-center justify-center gap-1.5" style={{ background: 'linear-gradient(180deg,#bff3e0,#5fc7a4)' }}><Icon n="release" size={15} />{L(`赎身 ${fmt(me.price)}`, `Break free ${fmt(me.price)}`)}</button>
            </div>
          </motion.section>
        )}

        {/* 今天:宝箱 + 命运卡 */}
        <section className="mt-3 grid grid-cols-2 gap-2.5">
          <Chest on={me.dailyAvailable} disabled={!!busy} onClick={claimDaily} title={me.dailyAvailable ? L('领今日 ¥100', 'Daily ¥100') : L('今天领过了', 'Claimed')} sub={L('每天来开一次', 'Open once a day')} kind="gold" />
          <Chest on={me.fateAvailable} disabled={!!busy} onClick={() => { setFateRes(null); setFateOpen(true); }} title={me.fateAvailable ? L('抽命运卡', 'Fate card') : L('明天再抽', 'Tomorrow')} sub={L('大赚还是翻车？', 'Jackpot or bust?')} kind="fate" />
        </section>

        {/* 每日任务 */}
        <section className="mt-3 rounded-2xl border border-white/[0.08] bg-[#121318]/80 px-4 py-3">
          <div className="flex items-center justify-between">
            <span className="text-[13px] text-parchment/80">{L('每日任务', 'Daily quests')} <span className="text-parchment/40">{qDone.filter(Boolean).length}/3</span></span>
            <button disabled={!me.quest.canClaim || !!busy} onClick={claimQuest} className={`h-8 px-3.5 rounded-lg text-[12.5px] mk-press ${me.quest.canClaim ? 'text-[#1a1206] font-medium mk-glow' : 'bg-white/[0.05] text-parchment/40'}`} style={me.quest.canClaim ? { background: 'linear-gradient(180deg,#ffe39a,#d9a640)' } : undefined}>{me.quest.claimed ? L('已领取', 'Claimed') : L('领 ¥200', 'Claim ¥200')}</button>
          </div>
          <div className="mt-3 relative flex items-center justify-between px-3">
            <div className="absolute left-6 right-6 top-1/2 h-[2px] -translate-y-1/2 bg-white/[0.08]"><motion.div className="h-full bg-[#8fe3c8]" animate={{ width: (Math.max(0, qDone.filter(Boolean).length - 1) / 2) * 100 + '%' }} transition={{ duration: 0.6 }} /></div>
            {[[L('买 1 人', 'Buy 1'), 'market'], [L('派人打工', 'Work'), 'team'], [L('互动 1 次', 'Interact'), 'team']].map(([t, go], i) => (
              <button key={i} onClick={() => setTab(go as Tab)} className="relative z-[1] flex flex-col items-center gap-1">
                <motion.span animate={qDone[i] ? { scale: [1, 1.25, 1] } : {}} className={`w-8 h-8 rounded-full flex items-center justify-center border ${qDone[i] ? 'bg-[#8fe3c8] border-[#8fe3c8] text-[#0d1a15]' : 'bg-[#16171c] border-white/15 text-parchment/40'}`}>{qDone[i] ? <Icon n="check" size={15} stroke={2.6} /> : <span className="text-[12px]">{i + 1}</span>}</motion.span>
                <span className={`text-[11.5px] ${qDone[i] ? 'text-[#bff3e0]' : 'text-parchment/50'}`}>{t}</span>
              </button>
            ))}
          </div>
        </section>

        {/* 分页 */}
        <nav className="sticky z-20 mt-5 -mx-4 px-4 py-2 bg-[#0b0b0e]/85 backdrop-blur-xl" style={{ top: 'calc(env(safe-area-inset-top) + 80px)' }}>
          <div className="flex rounded-xl border border-white/[0.1] p-1 bg-black/30">
            {([['market', L('市场', 'Market')], ['team', L(`我的人 ${s.team.length}`, `Team ${s.team.length}`)], ['rank', L('排行', 'Rich list')], ['feed', L('动态', 'Activity')]] as [Tab, string][]).map(([k, t]) => (
              <button key={k} onClick={() => setTab(k)} className={`relative flex-1 h-9 rounded-lg text-[13.5px] ${tab === k ? 'text-[#fbf3dd]' : 'text-parchment/50'}`}>
                {tab === k && <motion.span layoutId="mkTab" className="absolute inset-0 rounded-lg" style={{ background: 'linear-gradient(180deg, rgba(242,207,107,.28), rgba(242,207,107,.10))', boxShadow: 'inset 0 0 0 1px rgba(242,207,107,.35)' }} transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
                <span className="relative">{t}</span>{k === 'team' && idle > 0 && <span className="absolute top-1.5 right-2 w-1.5 h-1.5 rounded-full bg-[#ffe08a] animate-ping" />}
              </button>
            ))}
          </div>
        </nav>

        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
            {tab === 'market' && (
              <section className="mt-2">
                <div className="flex gap-2">
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L('搜玩家名字', 'Search players')} className="flex-1 min-w-0 h-10 px-3.5 rounded-xl bg-[#121318] border border-white/10 text-parchment placeholder:text-parchment/30 text-[14px] outline-none focus:border-[#c9a54a]/50" />
                  <button onClick={() => setOnlyAfford((v) => !v)} className={`shrink-0 h-10 px-3 rounded-xl text-[12.5px] border ${onlyAfford ? 'border-[#c9a54a]/60 bg-[#c9a54a]/15 text-[#f1e3b8]' : 'border-white/10 text-parchment/55'}`}>{L('买得起', 'Affordable')}</button>
                </div>
                <div className="mt-3 space-y-2.5">
                  {list.length === 0 && <Empty t={L('没有符合的玩家', 'Nobody matches')} />}
                  {list.map((r: any, i: number) => <PlayerCard key={r.id} r={r} i={i} me={me} en={en} busy={busy} onBuy={() => buy(r)} />)}
                </div>
              </section>
            )}

            {tab === 'team' && (
              <section className="mt-2">
                {s.team.length === 0 ? <Empty t={L('你还没买下任何人', 'Your team is empty')} cta={L('去市场看看', 'Browse the market')} onCta={() => setTab('market')} /> : (
                  <>
                    <div className="flex items-center gap-2 mb-3">
                      <p className="flex-1 text-[12px] leading-snug text-parchment/45">{L('点头像：安抚、折磨、起绰号、放生。打工中的人 2 小时内别人买不走。', 'Tap a member to soothe, torment, nickname or release. Workers can’t be bought for 2h.')}</p>
                      {idle > 0 && <button disabled={!!busy} onClick={workAll} className="shrink-0 h-9 px-3 rounded-xl text-[#1a1206] text-[12.5px] font-medium inline-flex items-center gap-1.5 mk-press mk-glow" style={{ background: 'linear-gradient(180deg,#ffe39a,#d9a640)' }}><Icon n="briefcase" size={15} />{L(`全员打工 ${idle}`, `All to work (${idle})`)}</button>}
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                      {s.team.map((t: any, i: number) => <Token key={t.id} t={t} i={i} en={en} fx={fx[t.id]} busy={busy} onTap={() => { setSheet(t); setNick(''); }} onWork={(el) => work(t, el).then(() => load())} />)}
                      {Array.from({ length: Math.max(0, me.holdCap - s.team.length) }).slice(0, 3).map((_, i) => (
                        <button key={'e' + i} onClick={() => setTab('market')} className="aspect-[3/4] rounded-2xl border border-dashed border-white/10 text-parchment/25 flex flex-col items-center justify-center gap-1 text-[11.5px] hover:border-[#c9a54a]/40 hover:text-[#e6c76e]/70"><span className="text-[22px] leading-none">+</span>{L('空位', 'Open slot')}</button>
                      ))}
                    </div>
                  </>
                )}
              </section>
            )}

            {tab === 'rank' && <Rank lb={s.leaderboard} me={me} en={en} />}

            {tab === 'feed' && (
              <section className="mt-2 rounded-2xl border border-white/[0.08] bg-[#121318]/85 px-4 py-1">
                {s.feed.length === 0 && <Empty t={L('还没有动态', 'No activity yet')} />}
                {s.feed.map((f: any, i: number) => <FeedRow key={i} f={f} en={en} i={i} />)}
              </section>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="mt-10 text-center">
          {confirmLeave ? (
            <span className="text-[12.5px] text-parchment/55">{me.optedOut ? '' : L('退出后别人不能买你，你也不能买人。', 'Others can’t buy you and you can’t trade. ')}
              <button onClick={async () => { setConfirmLeave(false); if (await post('/api/market/optout', { out: !me.optedOut })) load(); }} className="ml-2 text-[#e08080]">{me.optedOut ? L('重新加入', 'Rejoin') : L('确定退出', 'Leave')}</button>
              <button onClick={() => setConfirmLeave(false)} className="ml-3 text-parchment/45">{L('取消', 'Cancel')}</button></span>
          ) : <button onClick={async () => { if (me.optedOut) { if (await post('/api/market/optout', { out: false })) load(); } else setConfirmLeave(true); }} className="text-[12px] text-parchment/35 border-b border-white/10">{me.optedOut ? L('重新加入身价场', 'Rejoin the market') : L('退出身价场', 'Leave the market')}</button>}
        </div>
      </div>

      {/* 队员操作 */}
      <AnimatePresence>
        {sheet && (
          <motion.div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center" onClick={() => setSheet(null)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div initial={{ y: 60 }} animate={{ y: 0 }} exit={{ y: 60 }} transition={{ type: 'spring', stiffness: 380, damping: 34 }} className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl bg-[#121318] border border-white/10 p-5" style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }} onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center gap-3"><TierAvatar url={sheet.avatar} name={sheet.name} price={sheet.price} size={52} /><div className="min-w-0"><TierName name={sheet.name} price={sheet.price} className="font-serif text-[18px]" /><div className="mt-0.5 flex items-center gap-2"><span className="text-[12.5px] text-[#ffe08a]">{fmt(sheet.price)}</span><TierBadge price={sheet.price} en={en} /></div></div></div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button disabled={!!busy} onClick={() => interact(sheet, 'soothe')} className="rounded-2xl border border-[#ffb3d1]/30 bg-[#ffb3d1]/[0.07] px-3 py-3 text-left mk-press"><span className="flex items-center gap-2 text-[14.5px] text-[#ffd6e6]"><Icon n="heart" size={17} />{L('安抚', 'Soothe')}</span><span className="block mt-0.5 text-[11px] text-parchment/45">{L('TA 身价上涨', 'Their price rises')}</span></button>
                <button disabled={!!busy} onClick={() => interact(sheet, 'torment')} className="rounded-2xl border border-[#ff8a5b]/40 bg-[#7d1d1d]/30 px-3 py-3 text-left mk-press"><span className="flex items-center gap-2 text-[14.5px] text-[#ffc7a8]"><Icon n="flame" size={17} />{L('折磨', 'Torment')}</span><span className="block mt-0.5 text-[11px] text-parchment/45">{L('榨出现金，TA 可能掉价', 'Squeeze cash, may drop price')}</span></button>
              </div>
              {!sheet.working && <button disabled={!!busy} onClick={() => { const t = sheet; setSheet(null); work(t, document.querySelector(`[data-tok="${t.id}"]`)).then(() => load()); }} className="mt-2 w-full h-11 rounded-2xl text-[#1a1206] text-[14px] font-medium mk-press inline-flex items-center justify-center gap-1.5" style={{ background: 'linear-gradient(180deg,#ffe39a,#d9a640)' }}><Icon n="briefcase" size={16} />{L('派去打工', 'Send to work')}</button>}
              <div className="mt-4 text-[12px] text-parchment/50">{L('给 TA 起个绰号（全场都会看到）', 'Give them a nickname (everyone sees it)')}</div>
              <div className="mt-1.5 flex gap-2">
                <input value={nick} onChange={(e) => setNick(e.target.value)} maxLength={16} placeholder={L('留空 = 清除绰号', 'Blank = clear')} className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-[#0b0b0e] border border-white/10 text-parchment text-[14px] outline-none" />
                <button onClick={() => saveNick(sheet)} className="h-10 px-4 rounded-xl bg-[#c9a54a] text-[#14110a] text-[13.5px]">{L('保存', 'Save')}</button>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button onClick={() => { openProfile(sheet.id); setSheet(null); }} className="h-11 rounded-xl border border-white/10 text-[13.5px] inline-flex items-center justify-center gap-1.5"><Icon n="user" size={16} />{L('资料 / 私聊', 'Profile')}</button>
                <button onClick={() => release(sheet)} className="h-11 rounded-xl border border-[#a83232]/40 text-[#e8a0a0] text-[13.5px] inline-flex items-center justify-center gap-1.5"><Icon n="release" size={16} />{L('放 TA 自由', 'Release')}</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 玩法说明 */}
      <AnimatePresence>
        {help && (
          <motion.div className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center" onClick={() => setHelp(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div initial={{ y: 40 }} animate={{ y: 0 }} className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl bg-[#121318] border border-[#c9a54a]/30 p-6" style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }} onClick={(e) => e.stopPropagation()}>
              <div className="text-center"><div className="font-serif text-[22px] text-[#f1e3b8]">{L('身价场怎么玩', 'How the Market works')}</div></div>
              <ol className="mt-4 space-y-3 text-[14px] leading-relaxed text-parchment/80">
                {(en ? ['Every player has a price. The higher it goes, the fancier your frame: Bronze → Silver → Gold → Platinum → Diamond → Sovereign.', 'Buy players with cash — they join your team. Each purchase raises their price 30%.', 'Send your team to work for cash. Soothe raises their price; torment squeezes cash.', 'If someone buys you, please your owner or save up and break free.', 'Daily chest, a fate card and quests every day — climb the rich list.']
                  : ['每个玩家都有身价。身价越高，头像框越华丽：青铜 → 白银 → 黄金 → 铂金 → 钻石 → 至尊。', '用现金买下别人，TA 就成了你的人；每成交一次，TA 身价涨 30%。', '派你的人去打工赚钱；安抚让 TA 涨价，折磨能榨出现金。', '你也可能被买下：讨好主人拿零花钱，或者攒够钱赎身。', '每天开宝箱、抽命运卡、做任务，冲上资产排行榜。']).map((t, i) => (
                  <li key={i} className="flex gap-3"><span className="shrink-0 w-6 h-6 rounded-full bg-[#c9a54a]/20 text-[#e6c76e] text-[12px] flex items-center justify-center">{i + 1}</span><span>{t}</span></li>
                ))}
              </ol>
              <div className="mt-4 flex justify-between px-1">{(['bronze', 'silver', 'gold', 'platinum', 'diamond', 'sovereign'] as const).map((id, i) => <TierAvatar key={id} name={['铜', '银', '金', '铂', '钻', '尊'][i]} price={[800, 1500, 3000, 6000, 12000, 25000][i]} size={34} />)}</div>
              <button onClick={() => setHelp(false)} className="mt-5 w-full h-12 rounded-xl bg-[#c9a54a] text-[#14110a] font-medium text-[15px]">{L('进场', 'Let’s go')}</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <FxLayer floats={floats} coins={coins} />
      <BuyScene data={buyFx} en={en} onDone={() => setBuyFx(null)} />
      <FateScene open={fateOpen} en={en} result={fateRes} onPick={() => drawFate()} onClose={() => { setFateOpen(false); const r = fateRes; setFateRes(null); if (r?.dCash > 0) { coinsTo({ x: innerWidth / 2, y: innerHeight / 2 }, 12); } }} />
      <TierUp tier={tierUp} me={me} en={en} onDone={() => setTierUp(null)} />
      <FreeScene open={freeFx} en={en} me={me} onDone={() => setFreeFx(false)} />
      <AnimatePresence>{toast && <motion.div initial={{ opacity: 0, y: 10, x: '-50%' }} animate={{ opacity: 1, y: 0, x: '-50%' }} exit={{ opacity: 0, x: '-50%' }} className={`fixed left-1/2 z-[60] max-w-[90vw] px-4 py-2.5 rounded-full border text-[14px] shadow-xl ${toast.good ? 'bg-[#17140c] border-[#c9a54a]/50 text-[#f6ecd0]' : 'bg-[#1a0f10] border-[#a83232]/50 text-[#f2c4c4]'}`} style={{ bottom: 'calc(env(safe-area-inset-bottom) + 90px)' }}>{toast.t}</motion.div>}</AnimatePresence>
    </main>
  );
}

const TIER_ORDER = ['commoner', 'bronze', 'silver', 'gold', 'platinum', 'diamond', 'sovereign'];
const PAGE_CSS = `
.mk-shake{animation:mkShake .45s cubic-bezier(.36,.07,.19,.97)}
@keyframes mkShake{10%,90%{transform:translateX(-1px)}20%,80%{transform:translateX(3px)}30%,50%,70%{transform:translateX(-5px)}40%,60%{transform:translateX(5px)}}
.mk-press{transition:transform .12s ease}.mk-press:active{transform:scale(.95)}
.mk-glow{animation:mkGlow 1.8s ease-in-out infinite}@keyframes mkGlow{0%,100%{box-shadow:0 0 0 0 rgba(242,207,107,.0)}50%{box-shadow:0 0 18px 2px rgba(242,207,107,.45)}}
.mk-bar{position:relative;overflow:hidden}.mk-bar::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);transform:translateX(-100%);animation:mkSweep 2.4s ease-in-out infinite}
@keyframes mkSweep{to{transform:translateX(100%)}}
.mk-num{font-variant-numeric:tabular-nums}
.mk-dust{background-image:radial-gradient(1px 1px at 10% 20%,rgba(255,230,160,.35),transparent),radial-gradient(1px 1px at 80% 10%,rgba(255,230,160,.25),transparent),radial-gradient(1.5px 1.5px at 60% 70%,rgba(255,230,160,.2),transparent),radial-gradient(1px 1px at 30% 90%,rgba(255,230,160,.25),transparent);animation:mkDrift 18s linear infinite;opacity:.8}
@keyframes mkDrift{from{background-position:0 0}to{background-position:0 -400px}}
.mk-chain{background:repeating-linear-gradient(90deg,transparent 0 3px,#8b8f98 3px 13px,transparent 13px 16px);-webkit-mask:linear-gradient(transparent 35%,#000 35%,#000 65%,transparent 65%);mask:linear-gradient(transparent 35%,#000 35%,#000 65%,transparent 65%);animation:mkChain 1.2s linear infinite;opacity:.8}
@keyframes mkChain{to{background-position:16px 0}}
.mk-tick{animation:mkTick 40s linear infinite}@keyframes mkTick{from{transform:translateX(0)}to{transform:translateX(-50%)}}
.mk-fire{animation:mkFire 1.2s ease-in-out infinite}@keyframes mkFire{0%,100%{transform:scale(1) rotate(-4deg)}50%{transform:scale(1.15) rotate(4deg)}}
`;

// 全息身价卡:手指/鼠标移动时卡片微微倾斜、反光跟着走
function HoloCard({ tier, children }: { tier: Tier; children: React.ReactNode }) {
  const mx = useMotionValue(0.5), my = useMotionValue(0.5);
  const rx = useSpring(useTransform(my, [0, 1], [5, -5]), { stiffness: 150, damping: 15 });
  const ry = useSpring(useTransform(mx, [0, 1], [-6, 6]), { stiffness: 150, damping: 15 });
  const shine = useTransform([mx, my] as any, ([x, y]: any) => `radial-gradient(60% 50% at ${x * 100}% ${y * 100}%, rgba(255,255,255,.14), transparent 60%)`);
  const fancy = tier.id !== 'commoner';
  return (
    <motion.section className="relative mt-4 rounded-3xl overflow-hidden" style={{ rotateX: rx, rotateY: ry, transformPerspective: 900, border: `1px solid ${tier.color}55`, background: `linear-gradient(155deg, ${tier.color}2e, rgba(16,16,20,.96) 52%)`, boxShadow: fancy ? `0 18px 50px -20px ${tier.glow}` : undefined }}
      initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
      onPointerMove={(e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); mx.set((e.clientX - r.left) / r.width); my.set((e.clientY - r.top) / r.height); }}
      onPointerLeave={() => { mx.set(0.5); my.set(0.5); }}>
      <motion.div aria-hidden className="absolute inset-0 pointer-events-none" style={{ background: shine }} />
      {fancy && <div aria-hidden className="absolute inset-0 pointer-events-none opacity-[.07]" style={{ backgroundImage: `repeating-linear-gradient(115deg, ${tier.color} 0 1px, transparent 1px 9px)` }} />}
      <div className="relative">{children}</div>
    </motion.section>
  );
}

// 数字滚动
function Roll({ value }: { value: number }) {
  const [disp, setDisp] = useState(value); const ref = useRef(value);
  useEffect(() => {
    const from = ref.current, to = value; if (from === to) return;
    const start = performance.now(), dur = 800; let raf = 0;
    const tick = (t: number) => { const p = Math.min(1, (t - start) / dur); const v = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))); setDisp(v); ref.current = v; if (p < 1) raf = requestAnimationFrame(tick); else ref.current = to; };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span className="mk-num">¥{(disp || 0).toLocaleString()}</span>;
}
function Stat({ label, value }: { label: string; value: any }) {
  return <div className="py-2.5 text-center"><div className="text-[10.5px] text-parchment/45">{label}</div><div className="mt-0.5 text-[15.5px] text-[#fbf3dd] font-medium">{value}</div></div>;
}

// 宝箱 / 命运卡按钮:能领的时候会晃、会发光
function Chest({ on, disabled, onClick, title, sub, kind }: { on: boolean; disabled: boolean; onClick: (e: React.MouseEvent) => void; title: string; sub: string; kind: 'gold' | 'fate' }) {
  const gold = kind === 'gold';
  return (
    <motion.button disabled={!on || disabled} onClick={onClick} whileTap={on ? { scale: 0.95 } : undefined}
      className={`relative overflow-hidden rounded-2xl border px-3.5 py-3 text-left flex items-center gap-3 ${!on ? 'border-white/[0.07] bg-white/[0.02] opacity-55' : gold ? 'border-[#f2cf6b]/50 bg-[#c9a54a]/[0.13]' : 'border-[#ff6a5a]/45 bg-[#7d1d1d]/35'}`}>
      {on && <span aria-hidden className="absolute inset-0 pointer-events-none" style={{ background: `radial-gradient(60% 80% at 20% 50%, ${gold ? 'rgba(242,207,107,.25)' : 'rgba(255,106,90,.25)'}, transparent 70%)` }} />}
      <motion.span animate={on ? { rotate: [0, -8, 8, -5, 0], y: [0, -2, 0] } : {}} transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 1.6 }} className={`relative w-12 h-12 rounded-xl flex items-center justify-center ${gold ? 'text-[#ffe08a]' : 'text-[#ffb3a0]'}`} style={{ background: gold ? 'linear-gradient(160deg,#5a4214,#2a1f0a)' : 'linear-gradient(160deg,#5a1414,#2a0a0a)', boxShadow: on ? `0 0 16px ${gold ? 'rgba(242,207,107,.5)' : 'rgba(255,106,90,.5)'}` : undefined }}>
        <Icon n={gold ? 'coin' : 'cards'} size={24} />
      </motion.span>
      <span className="relative min-w-0"><span className="block text-[14.5px] text-[#fbf3dd] truncate">{title}</span><span className="block text-[11px] text-parchment/50 truncate">{sub}</span></span>
    </motion.button>
  );
}

// 市场里的一张玩家卡
function PlayerCard({ r, i, me, en, busy, onBuy }: { r: any; i: number; me: any; en: boolean; busy: string; onBuy: () => void }) {
  const L = (zh: string, e: string) => (en ? e : zh);
  const t = tierOf(r.price); const can = r.status === 'buyable' && r.price <= me.cash;
  const why = ({ mine: L('已是你的人', 'On your team'), protected: L('保护期', 'Protected'), working: L('打工中', 'At work'), capped: L('队伍满了', 'Full team'), soldout: L('今天卖完了', 'Sold out today') } as any)[r.status];
  const hot = (r.heat || 0) >= 2;
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.03 }} whileHover={{ y: -2 }}
      className="relative overflow-hidden flex items-center gap-3 rounded-2xl border pl-3 pr-2 py-3" style={{ borderColor: t.id === 'commoner' ? 'rgba(255,255,255,.08)' : t.color + '40', background: `linear-gradient(100deg, ${t.id === 'commoner' ? 'rgba(255,255,255,.02)' : t.color + '14'}, rgba(18,19,24,.88) 45%)` }}>
      <button onClick={() => openProfile(r.id)} className="relative shrink-0">
        <TierAvatar url={r.avatar} name={r.name} price={r.price} size={50} />
        {r.status === 'protected' && <span className="absolute -right-1 -bottom-1 z-[4] w-5 h-5 rounded-full bg-[#0d1a15] border border-[#8fe3c8]/60 text-[#8fe3c8] flex items-center justify-center"><Icon n="shield" size={11} /></span>}
        {r.status === 'working' && <span className="absolute -right-1 -bottom-1 z-[4] w-5 h-5 rounded-full bg-[#1a1608] border border-[#ffe08a]/60 text-[#ffe08a] flex items-center justify-center"><Icon n="briefcase" size={11} /></span>}
      </button>
      <button onClick={() => openProfile(r.id)} className="flex-1 min-w-0 text-left">
        <span className="flex items-center gap-1.5 min-w-0"><TierName name={r.name} price={r.price} className="truncate text-[15px]" />{hot && <span className="mk-fire shrink-0 text-[#ff8a5b]" title={L('近 7 天很抢手', 'Hot this week')}><Icon n="flame" size={13} /></span>}</span>
        <span className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-parchment/45 min-w-0">
          {r.ownerName ? <><Icon n="chain" size={11} /><span className="truncate">{L(`归 ${r.ownerName}`, `owned by ${r.ownerName}`)}</span></> : <><Icon n="feather" size={11} />{L('自由身', 'Free agent')}</>}
          {r.holds > 0 && <span className="shrink-0 text-parchment/35">· {L(`手下 ${r.holds} 人`, `owns ${r.holds}`)}</span>}
        </span>
        <span className="mt-1 inline-block"><TierBadge price={r.price} en={en} /></span>
      </button>
      {r.status === 'buyable' ? (
        <motion.button whileTap={can ? { scale: 0.92 } : undefined} disabled={!!busy || !can} onClick={onBuy}
          className={`relative overflow-hidden shrink-0 min-w-[92px] h-14 rounded-xl flex flex-col items-center justify-center leading-tight ${can ? 'text-[#fff5e0]' : 'bg-white/[0.04] border border-white/10 text-parchment/40'}`}
          style={can ? { background: 'linear-gradient(180deg,#b8322a,#6d1712)', boxShadow: '0 6px 18px -8px rgba(200,50,40,.9), inset 0 1px 0 rgba(255,255,255,.18)' } : undefined}>
          {can && <span aria-hidden className="absolute inset-0 mk-bar" />}
          <span className="relative text-[15px] font-semibold mk-num">{fmt(r.price)}</span>
          <span className="relative text-[10.5px] opacity-85">{busy === '/api/market/buy' + r.id ? '…' : can ? L('买下', 'Buy') : L('钱不够', 'Too pricey')}</span>
        </motion.button>
      ) : <span className="shrink-0 text-right text-[11.5px] text-parchment/40 px-1"><span className="block text-[13px] mk-num" style={{ color: t.color }}>{fmt(r.price)}</span>{why}</span>}
    </motion.div>
  );
}

// 我的人:一格一个,打工中显示倒计时环
function Token({ t, i, en, fx, busy, onTap, onWork }: { t: any; i: number; en: boolean; fx?: string; busy: string; onTap: () => void; onWork: (el: Element | null) => void }) {
  const L = (zh: string, e: string) => (en ? e : zh);
  const ref = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!t.working) return; const k = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(k); }, [t.working]);
  const left = t.working && t.workingUntil ? Math.max(0, new Date(t.workingUntil).getTime() - now) : 0;
  const prog = t.working ? 1 - left / (2 * 3600000) : 0;
  const tier = tierOf(t.price);
  return (
    <motion.div ref={ref} data-tok={t.id} layout initial={{ opacity: 0, scale: 0.85 }} animate={fx === 'gone' ? { opacity: 0, y: -40, scale: 0.6 } : fx === 'hop' ? { y: [0, -14, 0], opacity: 1, scale: 1 } : fx === 'zap' ? { x: [0, -6, 6, -4, 4, 0], opacity: 1, scale: 1 } : { opacity: 1, scale: 1, y: 0 }}
      transition={{ delay: fx ? 0 : Math.min(i, 10) * 0.04, duration: fx ? 0.5 : 0.3 }}
      className="relative aspect-[3/4] rounded-2xl border flex flex-col items-center justify-center gap-1.5 px-1.5 cursor-pointer select-none" style={{ borderColor: tier.id === 'commoner' ? 'rgba(255,255,255,.08)' : tier.color + '45', background: `radial-gradient(80% 60% at 50% 30%, ${tier.color}1c, rgba(18,19,24,.92) 70%)` }} onClick={onTap}>
      <div className="relative">
        {t.working && <svg className="absolute -inset-[7px] z-[5] -rotate-90" width="70" height="70" viewBox="0 0 70 70"><circle cx="35" cy="35" r="32" fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="3" /><circle cx="35" cy="35" r="32" fill="none" stroke="#ffe08a" strokeWidth="3" strokeLinecap="round" strokeDasharray={2 * Math.PI * 32} strokeDashoffset={2 * Math.PI * 32 * (1 - prog)} /></svg>}
        <TierAvatar url={t.avatar} name={t.name} price={t.price} size={56} />
        <AnimatePresence>
          {fx === 'hearts' && [0, 1, 2, 3].map((k) => <motion.span key={k} className="absolute left-1/2 top-1/2 z-[6] text-[#ff9ec4]" initial={{ x: -8, y: 0, opacity: 0, scale: 0.5 }} animate={{ x: -8 + (k - 1.5) * 16, y: -50 - k * 6, opacity: [0, 1, 0], scale: 1.1 }} transition={{ duration: 1.1, delay: k * 0.12 }}><Icon n="heart" size={16} /></motion.span>)}
          {fx === 'zap' && <motion.span className="absolute inset-0 z-[6] rounded-full" initial={{ opacity: 0 }} animate={{ opacity: [0, 0.9, 0, 0.7, 0] }} transition={{ duration: 0.6 }} style={{ background: 'radial-gradient(circle, rgba(255,160,80,.9), transparent 70%)' }} />}
        </AnimatePresence>
      </div>
      <TierName name={t.name} price={t.price} className="max-w-full truncate text-[13px]" />
      <span className="text-[11.5px] mk-num" style={{ color: tier.color === '#9aa0a8' ? '#e6c76e' : tier.color }}>{fmt(t.price)}</span>
      {t.working
        ? <span className="text-[10.5px] text-[#ffe08a]/80">{L('打工中', 'Working')} {Math.floor(left / 3600000)}:{String(Math.floor((left % 3600000) / 60000)).padStart(2, '0')}</span>
        : <button disabled={!!busy} onClick={(e) => { e.stopPropagation(); onWork(ref.current); }} className="h-6 px-2.5 rounded-full text-[10.5px] text-[#1a1206] font-medium mk-press mk-glow" style={{ background: 'linear-gradient(180deg,#ffe39a,#d9a640)' }}>{L('去打工', 'Work')}</button>}
    </motion.div>
  );
}

// 排行:前三上领奖台,第一名戴王冠
function Rank({ lb, me, en }: { lb: any[]; me: any; en: boolean }) {
  const L = (zh: string, e: string) => (en ? e : zh);
  if (!lb.length) return <Empty t={L('还没有人上榜', 'Nobody yet')} />;
  const top = [lb[1], lb[0], lb[2]].filter(Boolean); const h = [92, 124, 74];
  const myIdx = lb.findIndex((r) => r.id === me.id);
  return (
    <section className="mt-3">
      <div className="flex items-end justify-center gap-3 px-2">
        {top.map((r) => { const place = lb.indexOf(r); const k = [1, 0, 2].indexOf(place);
          return (
            <motion.button key={r.id} onClick={() => r.id !== me.id && openProfile(r.id)} className="flex-1 max-w-[120px] flex flex-col items-center" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.1 + k * 0.08, type: 'spring', stiffness: 200, damping: 18 }}>
              <div className="relative">{place === 0 && <Crown size={26} />}<TierAvatar url={r.avatar} name={r.name} price={r.price} size={place === 0 ? 68 : 54} crown={false} /></div>
              <TierName name={r.name} price={r.price} className="mt-1.5 max-w-full truncate text-[13px]" />
              <span className="text-[12px] text-[#ffe08a] mk-num">{fmt(r.assets)}</span>
              <motion.div className="mt-2 w-full rounded-t-xl flex items-start justify-center pt-2 font-serif text-[22px]" initial={{ height: 0 }} animate={{ height: h[k] }} transition={{ delay: 0.2 + k * 0.08, duration: 0.6, ease: 'easeOut' }}
                style={{ background: `linear-gradient(180deg, ${['#f2cf6b', '#dfe6ee', '#d39a6a'][place]}55, rgba(18,19,24,.6))`, border: `1px solid ${['#f2cf6b', '#dfe6ee', '#d39a6a'][place]}55`, color: ['#ffe08a', '#eef2f7', '#f0c49a'][place] }}>{place + 1}</motion.div>
            </motion.button>
          ); })}
      </div>
      <div className="rounded-2xl border border-white/[0.08] bg-[#121318]/85 divide-y divide-white/[0.05]">
        {lb.slice(3).map((r, i) => (
          <button key={r.id} onClick={() => r.id !== me.id && openProfile(r.id)} className={`w-full text-left flex items-center gap-3 px-3.5 py-2.5 ${r.id === me.id ? 'bg-[#c9a54a]/[0.1]' : ''}`}>
            <span className="w-6 text-center font-serif text-[14px] text-parchment/40">{i + 4}</span>
            <TierAvatar url={r.avatar} name={r.name} price={r.price} size={34} />
            <span className="flex-1 min-w-0 truncate text-[14px]"><TierName name={r.name} price={r.price} />{r.id === me.id ? <span className="text-parchment/45">{L('（你）', ' (you)')}</span> : ''}</span>
            <span className="text-[13px] text-[#ffe08a] mk-num">{fmt(r.assets)}</span>
          </button>
        ))}
      </div>
      {myIdx > 0 && <div className="mt-2.5 text-center text-[12.5px] text-parchment/55">{L(`再多 ${fmt(lb[myIdx - 1].assets - lb[myIdx].assets + 1)} 资产，就能超过 ${lb[myIdx - 1].name}`, `${fmt(lb[myIdx - 1].assets - lb[myIdx].assets + 1)} more to pass ${lb[myIdx - 1].name}`)}</div>}
      {myIdx === 0 && <div className="mt-2.5 text-center text-[12.5px] text-[#ffe08a]">{L('你是全场首富', 'You top the rich list')}</div>}
    </section>
  );
}

// 动态:按事件类型配图标,大单高亮
function feedKind(t: string) { if (/买下|bought/i.test(t)) return ['coin', '#ffe08a']; if (/打工|work/i.test(t)) return ['briefcase', '#f2cf6b']; if (/命运|fate/i.test(t)) return ['cards', '#ff8a7a']; if (/赎身|自由|free/i.test(t)) return ['release', '#8fe3c8']; if (/炒作|hype/i.test(t)) return ['flame', '#ff8a5b']; if (/安抚|soothe/i.test(t)) return ['heart', '#ffb3d1']; return ['sparkle', '#d8c7a8']; }
function ago(ts: number, en: boolean) { const m = Math.max(1, Math.round((Date.now() - ts) / 60000)); if (m < 60) return en ? `${m}m` : `${m} 分钟前`; const h = Math.round(m / 60); if (h < 24) return en ? `${h}h` : `${h} 小时前`; return en ? `${Math.round(h / 24)}d` : `${Math.round(h / 24)} 天前`; }
function FeedRow({ f, en, i }: { f: any; en: boolean; i: number }) {
  const text = noEmoji(f.text); const [ic, col] = feedKind(text);
  const amt = Math.max(0, ...((text.match(/\d{3,}/g) || []).map(Number)));
  const big = amt >= 1500;
  return (
    <motion.div initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 15) * 0.025 }} className={`flex items-start gap-3 py-2.5 border-b border-white/[0.05] last:border-0 ${big ? '-mx-2 px-2 rounded-xl bg-[#f2cf6b]/[0.06]' : ''}`}>
      <span className="mt-0.5 shrink-0 w-7 h-7 rounded-full flex items-center justify-center" style={{ color: col, background: col + '1a' }}><Icon n={ic} size={14} /></span>
      <span className="flex-1 min-w-0 text-[13px] leading-relaxed text-parchment/75">{text.split(/(\d{3,})/).map((p, k) => /^\d{3,}$/.test(p) ? <b key={k} className="font-medium mk-num" style={{ color: big ? '#ffe08a' : '#f0e2bf' }}>{Number(p).toLocaleString()}</b> : p)}</span>
      {f.ts ? <span className="shrink-0 text-[11px] text-parchment/30 mt-0.5">{ago(f.ts, en)}</span> : null}
    </motion.div>
  );
}

// 顶部滚动的「大事件」
function Ticker({ feed }: { feed: any[] }) {
  const items = (feed || []).slice(0, 10).map((f: any) => noEmoji(f.text));
  if (!items.length) return null;
  const row = items.map((t: string, i: number) => <span key={i} className="inline-flex items-center gap-2 mr-8"><span className="w-1 h-1 rounded-full bg-[#ffe08a]" />{t}</span>);
  return (
    <div className="max-w-xl mx-auto overflow-hidden h-8 flex items-center border-t border-white/[0.04] text-[12px] text-parchment/55" style={{ WebkitMaskImage: 'linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)', maskImage: 'linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)' }}>
      <div className="whitespace-nowrap mk-tick">{row}{row}</div>
    </div>
  );
}
function Empty({ t, cta, onCta }: { t: string; cta?: string; onCta?: () => void }) {
  return <div className="py-10 text-center"><div className="text-[14px] text-parchment/45">{t}</div>{cta && <button onClick={onCta} className="mt-2 text-[13px] text-[#e6c76e] border-b border-[#e6c76e]/40">{cta}</button>}</div>;
}
