'use client';
// 身价场的动效:飘字、金币飞向现金、成交大场面、命运卡翻牌、段位晋升、挣脱锁链。
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { TierAvatar, TierName, TierGem } from './Tier';
import { tierOf, type Tier } from '@/lib/market/tier';

// ---------- 飘字 + 金币 ----------
export type Float = { id: number; x: number; y: number; text: string; tone: 'gold' | 'red' | 'pink' | 'teal' };
export type Coins = { id: number; x: number; y: number; tx: number; ty: number; n: number };
export function FxLayer({ floats, coins }: { floats: Float[]; coins: Coins[] }) {
  const col = { gold: '#ffe08a', red: '#ff8a8a', pink: '#ffb3d1', teal: '#8fe3c8' };
  return (
    <div className="pointer-events-none fixed inset-0 z-[70]">
      <AnimatePresence>
        {floats.map((f) => (
          <motion.div key={f.id} initial={{ opacity: 0, y: 0, scale: 0.6 }} animate={{ opacity: [0, 1, 1, 0], y: -70, scale: [0.6, 1.15, 1, 1] }} exit={{ opacity: 0 }} transition={{ duration: 1.4, ease: 'easeOut' }}
            className="absolute font-serif font-semibold text-[20px] whitespace-nowrap" style={{ left: f.x, top: f.y, translateX: '-50%', color: col[f.tone], textShadow: '0 2px 10px rgba(0,0,0,.8)' }}>{f.text}</motion.div>
        ))}
        {coins.map((c) => Array.from({ length: c.n }).map((_, i) => {
          const dx = (Math.random() - 0.5) * 140, dy = -40 - Math.random() * 80;
          return (
            <motion.span key={c.id + '-' + i} className="absolute block w-4 h-4 rounded-full" style={{ left: c.x, top: c.y, background: 'radial-gradient(circle at 35% 30%,#fff6c8,#f2c94c 45%,#a8741a)', boxShadow: '0 0 8px rgba(255,210,100,.8)' }}
              initial={{ x: 0, y: 0, scale: 0.4, opacity: 0 }}
              animate={{ x: [0, dx, c.tx - c.x], y: [0, dy, c.ty - c.y], scale: [0.4, 1.1, 0.6], opacity: [0, 1, 1, 0] }}
              transition={{ duration: 1.1, delay: i * 0.035, times: [0, 0.35, 1], ease: 'easeInOut' }} />
          );
        }))}
      </AnimatePresence>
    </div>
  );
}

// ---------- 成交大场面 ----------
export function BuyScene({ data, en, onDone }: { data: { name: string; avatar?: string | null; from: number; to: number } | null; en: boolean; onDone: () => void }) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (!data) return; setVal(data.from);
    const t0 = performance.now() + 900; let raf = 0;
    const tick = (t: number) => { const p = Math.max(0, Math.min(1, (t - t0) / 700)); setVal(Math.round(data.from + (data.to - data.from) * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); const k = setTimeout(onDone, 3200);
    return () => { cancelAnimationFrame(raf); clearTimeout(k); };
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  const up: Tier | null = data && tierOf(data.to).min > tierOf(data.from).min ? tierOf(data.to) : null;
  return (
    <AnimatePresence>
      {data && (
        <motion.div className="fixed inset-0 z-[80] flex flex-col items-center justify-center" onClick={onDone} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          style={{ background: 'radial-gradient(60% 45% at 50% 45%, rgba(201,165,74,.28), transparent 70%), rgba(6,6,9,.95)', backdropFilter: 'blur(6px)' }}>
          <Rays />
          <motion.div initial={{ scale: 0.2, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 160, damping: 13 }}>
            <TierAvatar url={data.avatar} name={data.name} price={data.to} size={120} />
          </motion.div>
          <motion.div className="mt-5 font-serif text-[22px]" initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.25 }}><TierName name={data.name} price={data.to} /></motion.div>
          <motion.div className="mt-1 text-[13px] text-parchment/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 }}>{en ? 'is now on your team' : '现在归你了'}</motion.div>
          <motion.div className="absolute" style={{ top: '22%' }} initial={{ scale: 3.2, rotate: -24, opacity: 0 }} animate={{ scale: 1, rotate: -12, opacity: 1 }} transition={{ delay: 0.5, type: 'spring', stiffness: 420, damping: 18 }}>
            <span className="inline-block px-5 py-1.5 rounded-lg border-[3px] border-[#e0483a] text-[#ff6a5a] font-serif text-[34px] tracking-[.3em]" style={{ boxShadow: '0 0 30px rgba(224,72,58,.35), inset 0 0 18px rgba(224,72,58,.25)', background: 'rgba(40,6,6,.55)' }}>{en ? 'SOLD' : '成交'}</span>
          </motion.div>
          <motion.div className="mt-6 flex items-baseline gap-2" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }}>
            <span className="text-[12px] text-parchment/50">{en ? 'Their price' : 'TA 的身价'}</span>
            <span className="font-serif text-[30px] text-[#ffe08a]">¥{val.toLocaleString()}</span>
            <motion.span className="text-[14px] text-[#8fe3c8]" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.6 }}>▲ {Math.round((data.to / Math.max(1, data.from) - 1) * 100)}%</motion.span>
          </motion.div>
          {up && (
            <motion.div className="mt-4 px-4 py-1.5 rounded-full text-[14px] font-medium flex items-center gap-2" style={{ color: up.color, border: `1px solid ${up.color}88`, background: up.color + '1f', boxShadow: `0 0 24px ${up.glow}` }}
              initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: [0.6, 1.15, 1], opacity: 1 }} transition={{ delay: 1.8, duration: 0.5 }}>
              <TierGem id={up.id} size={14} />{en ? `Promoted to ${up.en}` : `晋升 ${up.zh}`}
            </motion.div>
          )}
          <CoinRain />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
function Rays() {
  return <motion.div aria-hidden className="absolute w-[140vmax] h-[140vmax] pointer-events-none" style={{ background: 'repeating-conic-gradient(from 0deg, rgba(255,220,140,.10) 0deg 6deg, transparent 6deg 18deg)', WebkitMaskImage: 'radial-gradient(closest-side, #000, transparent 70%)', maskImage: 'radial-gradient(closest-side, #000, transparent 70%)' }} animate={{ rotate: 360 }} transition={{ duration: 30, repeat: Infinity, ease: 'linear' }} />;
}
function CoinRain() {
  const [items] = useState(() => Array.from({ length: 26 }).map((_, i) => ({ i, x: Math.random() * 100, d: 0.5 + Math.random() * 0.9, s: 10 + Math.random() * 12, r: Math.random() * 360 })));
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {items.map((c) => (
        <motion.span key={c.i} className="absolute block rounded-full" style={{ left: c.x + '%', top: -20, width: c.s, height: c.s, background: 'radial-gradient(circle at 35% 30%,#fff6c8,#f2c94c 45%,#a8741a)' }}
          initial={{ y: -40, rotate: c.r }} animate={{ y: '110vh', rotate: c.r + 540 }} transition={{ delay: 0.55 + c.d * 0.6, duration: 1.6 + c.d, ease: 'easeIn' }} />
      ))}
    </div>
  );
}

// ---------- 命运卡 ----------
export function FateScene({ open, en, onPick, result, onClose }: { open: boolean; en: boolean; onPick: (i: number) => void; result: { text: string; dCash: number; dPrice: number } | null; onClose: () => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => { if (open) setPicked(null); }, [open]);
  const good = result ? result.dCash + result.dPrice > 0 : true;
  const big = result ? Math.abs(result.dPrice) > 0 : false;
  const rarity = !result ? null : good ? (big ? { zh: '传说', en: 'Legendary', c: '#ffb347' } : { zh: '稀有', en: 'Rare', c: '#7ad7ff' }) : { zh: '厄运', en: 'Cursed', c: '#ff5a6a' };
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[80] flex flex-col items-center justify-center px-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ background: 'radial-gradient(60% 50% at 50% 45%, rgba(125,29,29,.4), transparent 70%), rgba(6,6,9,.95)', backdropFilter: 'blur(6px)' }} onClick={() => result && onClose()}>
          <div className="font-serif text-[22px] text-[#f6ecd0]">{result ? (en ? 'Fate has spoken' : '命运已定') : en ? 'Pick a card' : '抽一张命运卡'}</div>
          <div className="mt-1 text-[12.5px] text-parchment/50">{result ? (en ? 'tap anywhere to close' : '点任意处关闭') : en ? 'one draw a day' : '每天只能抽一次'}</div>
          <div className="mt-8 flex gap-3" style={{ perspective: 900 }}>
            {[0, 1, 2].map((i) => {
              const isPick = picked === i; const flip = isPick && !!result; const dim = picked !== null && !isPick;
              return (
                <motion.button key={i} disabled={picked !== null} onClick={(e) => { e.stopPropagation(); setPicked(i); onPick(i); }}
                  className="relative w-[92px] h-[136px] sm:w-[110px] sm:h-[160px]" style={{ transformStyle: 'preserve-3d' }}
                  initial={{ y: 60, opacity: 0, rotate: (i - 1) * 8 }} animate={{ y: isPick ? -14 : 0, opacity: dim ? 0.25 : 1, rotate: isPick ? 0 : (i - 1) * 8, rotateY: flip ? 180 : 0, scale: isPick ? 1.12 : 1 }}
                  transition={{ delay: picked === null ? i * 0.08 : 0, rotateY: { duration: 0.7, ease: 'easeInOut' } }} whileHover={picked === null ? { y: -10, rotate: 0 } : undefined}>
                  <span className="absolute inset-0 rounded-xl flex items-center justify-center border border-[#c9a54a]/60" style={{ backfaceVisibility: 'hidden', background: 'linear-gradient(160deg,#3a0f14,#16080a)', boxShadow: '0 10px 30px rgba(0,0,0,.6), inset 0 0 0 4px rgba(201,165,74,.15)' }}>
                    <svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="#e6c76e" strokeWidth="1.2"><circle cx="12" cy="12" r="9" /><path d="M12 3 L14 10 L21 12 L14 14 L12 21 L10 14 L3 12 L10 10 Z" /></svg>
                  </span>
                  <span className="absolute inset-0 rounded-xl flex flex-col items-center justify-center text-center px-2 border-2" style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', borderColor: rarity?.c || '#c9a54a', background: `linear-gradient(160deg, ${(rarity?.c || '#c9a54a')}33, #0d0d12 70%)`, boxShadow: `0 0 34px ${(rarity?.c || '#c9a54a')}88` }}>
                    {result && <>
                      <span className="text-[10px] tracking-[.25em]" style={{ color: rarity?.c }}>{en ? rarity?.en : rarity?.zh}</span>
                      <span className="mt-2 font-serif text-[15px] leading-snug text-[#f6ecd0]">{result.text.replace(/[+-]?\d+$/, '').trim()}</span>
                      <span className="mt-2 font-serif text-[22px]" style={{ color: good ? '#ffe08a' : '#ff8a8a' }}>{(result.dCash || result.dPrice) > 0 ? '+' : ''}{(result.dCash || result.dPrice).toLocaleString()}</span>
                      <span className="text-[10.5px] text-parchment/50">{result.dPrice ? (en ? 'price' : '身价') : en ? 'cash' : '现金'}</span>
                    </>}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ---------- 段位晋升 ----------
export function TierUp({ tier, me, en, onDone }: { tier: Tier | null; me: { name: string; avatar?: string | null; price: number }; en: boolean; onDone: () => void }) {
  useEffect(() => { if (!tier) return; const k = setTimeout(onDone, 3400); return () => clearTimeout(k); }, [tier]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <AnimatePresence>
      {tier && (
        <motion.div className="fixed inset-0 z-[85] flex flex-col items-center justify-center" onClick={onDone} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ background: `radial-gradient(55% 45% at 50% 45%, ${tier.glow}, transparent 72%), rgba(6,6,9,.95)`, backdropFilter: 'blur(6px)' }}>
          <Rays />
          <motion.div initial={{ scale: 0.3 }} animate={{ scale: [0.3, 1.25, 1] }} transition={{ duration: 0.8 }}><TierAvatar url={me.avatar} name={me.name} price={me.price} size={130} /></motion.div>
          <motion.div className="mt-6 text-[12px] tracking-[.4em] text-parchment/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}>{en ? 'NEW RANK' : '段位晋升'}</motion.div>
          <motion.div className="mt-1 font-serif text-[40px] flex items-center gap-3" style={{ color: tier.color, textShadow: `0 0 30px ${tier.glow}` }} initial={{ y: 20, opacity: 0, letterSpacing: '0.6em' }} animate={{ y: 0, opacity: 1, letterSpacing: '0.15em' }} transition={{ delay: 0.6, duration: 0.6 }}>
            <TierGem id={tier.id} size={26} />{en ? tier.en : tier.zh}
          </motion.div>
          <motion.div className="mt-2 text-[13px] text-parchment/55" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }}>{en ? 'Everyone in the market sees your new frame' : '整个身价场都能看到你的新头像框'}</motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ---------- 赎身:挣断锁链 ----------
export function FreeScene({ open, en, me, onDone }: { open: boolean; en: boolean; me: { name: string; avatar?: string | null; price: number }; onDone: () => void }) {
  useEffect(() => { if (!open) return; const k = setTimeout(onDone, 2800); return () => clearTimeout(k); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[80] flex flex-col items-center justify-center" onClick={onDone} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ background: 'radial-gradient(55% 45% at 50% 45%, rgba(143,227,200,.28), transparent 72%), rgba(6,6,9,.95)', backdropFilter: 'blur(6px)' }}>
          <div className="relative">
            <TierAvatar url={me.avatar} name={me.name} price={me.price} size={120} />
            {[-1, 1].map((d) => (
              <motion.span key={d} className="absolute top-1/2 text-[44px]" style={{ left: '50%' }} initial={{ x: d * 30 - 22, y: -26, rotate: 0, opacity: 1 }} animate={{ x: d * 180, y: 140, rotate: d * 120, opacity: 0 }} transition={{ delay: 0.5, duration: 1.1, ease: 'easeIn' }}>
                <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#c7ccd6" strokeWidth="2.2"><rect x="3" y="8" width="10" height="7" rx="3.5" /><rect x="11" y="9" width="10" height="7" rx="3.5" /></svg>
              </motion.span>
            ))}
          </div>
          <motion.div className="mt-6 font-serif text-[36px] text-[#bff3e0] tracking-[.2em]" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: [0.5, 1.2, 1], opacity: 1 }} transition={{ delay: 0.7 }}>{en ? 'FREE' : '自由了'}</motion.div>
          <motion.div className="mt-1 text-[13px] text-parchment/55" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }}>{en ? '3 days of protection — nobody can buy you' : '3 天保护期,没人能买你'}</motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
