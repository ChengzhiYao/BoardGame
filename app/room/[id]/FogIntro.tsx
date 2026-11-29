'use client';
// 开场雾:一局刚开始时整屏起雾,几秒内慢慢散开,文字从雾里浮出来。
// 雾散之前先把开场配音生成好(useTTS 会等 window.__mnVoiceHold 过了才开口),这样声音和文字一起到。
import { useEffect, useState } from 'react';

const HOLD = 3600;   // 雾最浓、配音在后台生成的时间
const FADE = 2600;   // 雾散开的时间

export default function FogIntro({ roomId, show }: { roomId: string; show: boolean }) {
  const [phase, setPhase] = useState<'off' | 'thick' | 'clear'>('off');
  useEffect(() => {
    if (!show) return;
    const key = `mn_fog_${roomId}`;
    try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1'); } catch {}
    const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    (window as any).__mnVoiceHold = Date.now() + (reduce ? 1200 : HOLD + FADE * 0.4);
    setPhase('thick');
    const t1 = setTimeout(() => setPhase('clear'), reduce ? 1000 : HOLD);
    const t2 = setTimeout(() => setPhase('off'), reduce ? 1400 : HOLD + FADE);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [show, roomId]);
  if (phase === 'off') return null;
  const clear = phase === 'clear';
  return (
    <div aria-hidden className="fixed inset-0 z-[70] pointer-events-none overflow-hidden"
      style={{ opacity: clear ? 0 : 1, transition: `opacity ${FADE}ms ease-in`, background: 'radial-gradient(120% 90% at 50% 45%, rgba(18,19,24,.55), rgba(6,7,9,.96) 75%)' }}>
      <style>{`
        @keyframes mnFogA{0%{transform:translate3d(-12%,0,0) scale(1.2)}100%{transform:translate3d(10%,-4%,0) scale(1.35)}}
        @keyframes mnFogB{0%{transform:translate3d(14%,4%,0) scale(1.3)}100%{transform:translate3d(-8%,-2%,0) scale(1.15)}}
        @keyframes mnFogC{0%{transform:translate3d(0,8%,0) scale(1.1)}100%{transform:translate3d(-6%,-6%,0) scale(1.4)}}
      `}</style>
      {[
        { a: 'mnFogA', g: 'radial-gradient(40% 35% at 30% 40%, rgba(200,205,215,.55), transparent 70%), radial-gradient(35% 30% at 75% 60%, rgba(190,195,205,.45), transparent 70%)', d: 7 },
        { a: 'mnFogB', g: 'radial-gradient(45% 30% at 60% 30%, rgba(215,218,226,.5), transparent 70%), radial-gradient(30% 35% at 20% 75%, rgba(180,186,196,.45), transparent 70%)', d: 8 },
        { a: 'mnFogC', g: 'radial-gradient(50% 40% at 50% 55%, rgba(205,208,216,.45), transparent 72%)', d: 9 },
      ].map((l, i) => (
        <div key={i} className="absolute -inset-[25%]"
          style={{ background: l.g, filter: 'blur(28px)', animation: `${l.a} ${l.d}s ease-in-out forwards`, opacity: clear ? 0 : 0.95, transition: `opacity ${FADE * (0.7 + i * 0.15)}ms ease-out` }} />
      ))}
    </div>
  );
}
