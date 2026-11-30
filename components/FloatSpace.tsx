'use client';
// 「我的大厅」电脑版：面板悬浮在 3D 背景里，像空间计算里的窗口一样随意拖动。
// - 拖动面板任意位置都能拖（移动超过 5px 才算拖，不影响点击）；松手带惯性滑停
// - 轻微上下漂浮 + 跟鼠标的 3D 视差倾斜；拖起时放大、阴影加深、置顶
// - 默认每次打开都是排好的两列；左侧面板右上角「保存排版」后，下次按保存的打开；「恢复默认」清掉
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

export type FloatItem = { id: string; col: 0 | 1; node: React.ReactNode; depth?: number };
type Pos = { x: number; y: number };
const KEY = 'mn_hall_layout_v1';
const TOP = 84;      // 顶栏下面
const GAP = 22;      // 面板之间
const DOCK = 312;    // 左侧好友栏宽度

export function useSpaceMode() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1100px) and (pointer: fine)');
    const f = () => setOn(mq.matches);
    f(); mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, []);
  return on;
}

const SAVED = 'mn_hall_saved_v1';
function save(_p: Record<string, Pos>) {} // 拖动本身不存，只有点「保存排版」才存

export default function FloatSpace({ items, resetSignal }: { items: FloatItem[]; resetSignal: number }) {
  const wrap = useRef<HTMLDivElement | null>(null);
  const els = useRef<Record<string, HTMLDivElement | null>>({});
  const [vw, setVw] = useState(1400);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const [moved, setMoved] = useState<Record<string, Pos>>({});
  const [live, setLive] = useState<Record<string, Pos>>({}); // 拖动/惯性中的位置
  const [active, setActive] = useState<string | null>(null);
  const [order, setOrder] = useState<string[]>([]);
  const reduce = useRef(false);

  useEffect(() => {
    reduce.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    try { localStorage.removeItem(KEY); } catch {} // 旧版本存过位置，清掉
    try { const sv = JSON.parse(localStorage.getItem(SAVED) || 'null'); if (sv && typeof sv === 'object') setMoved(sv); } catch {}
    (window as any).__mnSpace = true; window.dispatchEvent(new Event('mn-space'));
    const r = () => setVw(window.innerWidth);
    r(); window.addEventListener('resize', r);
    return () => { window.removeEventListener('resize', r); (window as any).__mnSpace = false; window.dispatchEvent(new Event('mn-space')); };
  }, []);
  useEffect(() => { if (resetSignal) { setMoved({}); save({}); setLive({}); } }, [resetSignal]);

  // 量高度（内容加载后会变），没拖过的面板据此排列
  useLayoutEffect(() => {
    const ro = new ResizeObserver(() => {
      const h: Record<string, number> = {};
      for (const it of items) h[it.id] = els.current[it.id]?.offsetHeight || 0;
      setHeights((old) => (JSON.stringify(old) === JSON.stringify(h) ? old : h));
    });
    for (const it of items) { const e = els.current[it.id]; if (e) ro.observe(e); }
    return () => ro.disconnect();
  }, [items]);

  // 两列布局（避开左侧好友栏）
  const area = Math.max(700, vw - DOCK - 40);
  const colW = Math.min(560, Math.floor((area - 40) / 2));
  const x0 = DOCK + Math.max(0, Math.floor((area - (colW * 2 + 40)) / 2));
  const colX = [x0, x0 + colW + 40];
  const auto: Record<string, Pos> = {};
  const yAt = [TOP, TOP];
  for (const it of items) {
    auto[it.id] = { x: colX[it.col], y: yAt[it.col] };
    const h = heights[it.id] || 0;
    if (h > 0) yAt[it.col] += h + GAP;
  }
  const clampX = (x: number) => Math.max(8, Math.min(vw - colW - 8, x));
  const posOf = (id: string): Pos => {
    const p = live[id] || moved[id] || auto[id] || { x: colX[0], y: TOP };
    return { x: clampX(p.x), y: Math.max(TOP - 30, p.y) };
  };
  const posRef = useRef(posOf); posRef.current = posOf;
  const [toast, setToast] = useState('');
  useEffect(() => {
    const on = (e: any) => {
      const a = e?.detail; const en = document.documentElement.lang === 'en';
      if (a === 'reset') { setMoved({}); setLive({}); try { localStorage.removeItem(SAVED); } catch {} setToast(en ? 'Default layout restored' : '已恢复默认排版'); }
      if (a === 'save') { const all: Record<string, Pos> = {}; for (const it of items) all[it.id] = posRef.current(it.id); setMoved(all); try { localStorage.setItem(SAVED, JSON.stringify(all)); } catch {} setToast(en ? 'Layout saved — it opens like this next time' : '已保存，下次打开就是现在的排版'); }
    };
    window.addEventListener('mn-layout', on);
    return () => window.removeEventListener('mn-layout', on);
  }, [items]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2200); return () => clearTimeout(t); }, [toast]);
  const bottom = Math.max(...items.map((it) => posOf(it.id).y + (heights[it.id] || 0)), 600) + 120;

  // 跟鼠标的视差：只改 CSS 变量，不重渲染
  useEffect(() => {
    if (reduce.current) return;
    const on = (e: PointerEvent) => {
      const el = wrap.current; if (!el) return;
      el.style.setProperty('--mx', ((e.clientX / window.innerWidth - 0.5) * 2).toFixed(3));
      el.style.setProperty('--my', ((e.clientY / window.innerHeight - 0.5) * 2).toFixed(3));
    };
    window.addEventListener('pointermove', on);
    return () => window.removeEventListener('pointermove', on);
  }, []);

  const drag = useRef<{ id: string; sx: number; sy: number; ox: number; oy: number; on: boolean; hist: { t: number; x: number; y: number }[] } | null>(null);

  const onDown = useCallback((id: string, e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const t = e.target as HTMLElement;
    if (t.closest('input,textarea,select,[contenteditable],[data-nodrag]')) return;
    const p = posOf(id);
    drag.current = { id, sx: e.clientX, sy: e.clientY, ox: p.x, oy: p.y, on: false, hist: [] };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, moved, heights, vw]);

  useEffect(() => {
    let raf = 0;
    const move = (e: PointerEvent) => {
      const d = drag.current; if (!d) return;
      const dx = e.clientX - d.sx, dy = e.clientY - d.sy;
      if (!d.on) {
        if (Math.hypot(dx, dy) < 9) return; // 点卡片时手抖不算拖
        d.on = true; setActive(d.id); setOrder((o) => [...o.filter((x) => x !== d.id), d.id]);
        document.body.style.userSelect = 'none';
      }
      const p = { x: d.ox + dx, y: d.oy + dy };
      d.hist.push({ t: performance.now(), x: p.x, y: p.y }); if (d.hist.length > 6) d.hist.shift();
      setLive((l) => ({ ...l, [d.id]: p }));
    };
    const up = () => {
      const d = drag.current; drag.current = null;
      if (!d || !d.on) return;
      document.body.style.userSelect = '';
      // 拖过就吞掉这次点击，免得松手时误点进卡片
      const eat = (ev: MouseEvent) => { ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener('click', eat, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', eat, { capture: true } as any), 50);
      // 惯性
      const h = d.hist; const a = h[0], b = h[h.length - 1];
      const dt = b && a ? Math.max(16, b.t - a.t) : 16;
      let vx = b && a ? ((b.x - a.x) / dt) * 16 : 0, vy = b && a ? ((b.y - a.y) / dt) * 16 : 0;
      let p = b ? { x: b.x, y: b.y } : { x: d.ox, y: d.oy };
      const id = d.id;
      const finish = () => {
        setActive(null);
        setMoved((m) => { const n = { ...m, [id]: { x: clampX(p.x), y: Math.max(TOP - 30, p.y) } }; save(n); return n; });
        setLive((l) => { const n = { ...l }; delete n[id]; return n; });
      };
      if (reduce.current || document.hidden || Math.hypot(vx, vy) < 1.5) { finish(); return; }
      setTimeout(() => { if (Math.hypot(vx, vy) > 0.4) { cancelAnimationFrame(raf); vx = vy = 0; finish(); } }, 1500); // 后台标签页里 rAF 会暂停，兜底存位置
      const step = () => {
        vx *= 0.9; vy *= 0.9; p = { x: clampX(p.x + vx), y: Math.max(TOP - 30, p.y + vy) };
        setLive((l) => ({ ...l, [id]: p }));
        if (Math.hypot(vx, vy) > 0.4) raf = requestAnimationFrame(step); else finish();
      };
      setActive(null);
      raf = requestAnimationFrame(step);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); cancelAnimationFrame(raf); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vw, colW]);

  return (
    <div ref={wrap} className="mn-space relative w-full" style={{ height: bottom, ['--mx' as any]: 0, ['--my' as any]: 0 }}>
      <style>{`
        @keyframes mnBob{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(0,-7px,0)}}
        .mn-fp{position:absolute;touch-action:none;transition:transform .35s cubic-bezier(.2,.8,.2,1),filter .35s}
        .mn-fp.anim{transition:left .5s cubic-bezier(.2,.8,.2,1),top .5s cubic-bezier(.2,.8,.2,1),transform .35s cubic-bezier(.2,.8,.2,1)}
        .mn-fp .bob{animation:mnBob var(--dur) ease-in-out var(--delay) infinite}
        .mn-fp .tilt{transform:perspective(1400px) translate3d(calc(var(--mx)*var(--d)*-9px),calc(var(--my)*var(--d)*-6px),0) rotateX(calc(var(--my)*var(--d)*-2.2deg)) rotateY(calc(var(--mx)*var(--d)*3deg));transition:transform .5s cubic-bezier(.2,.8,.2,1);transform-style:preserve-3d}
        .mn-fp.on{transform:scale(1.035);filter:drop-shadow(0 30px 50px rgba(0,0,0,.55))}
        .mn-fp.on .bob{animation-play-state:paused}
        .mn-fp:not(.on){filter:drop-shadow(0 14px 28px rgba(0,0,0,.35))}
        .mn-fp .grab{opacity:0;transition:opacity .25s}
        .mn-fp:hover .grab,.mn-fp.on .grab{opacity:1}
        .mn-fp:hover{cursor:grab}.mn-fp.on,.mn-fp.on *{cursor:grabbing!important}
        @media (prefers-reduced-motion: reduce){.mn-fp .bob{animation:none}.mn-fp .tilt{transform:none}}
      `}</style>
      {/* 排版:右上角两个小按钮(恢复默认 / 保存现在的排版) */}
      <div className="fixed z-30 right-4 flex gap-2" style={{ top: 'calc(env(safe-area-inset-top) + 68px)' }}>
        {([['reset', '恢复默认排版', 'Reset to default layout', <><path key="a" d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path key="b" d="M3 3v5h5" /></>],
           ['save', '保存现在的排版', 'Save this layout', <><path key="a" d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><path key="b" d="M17 21v-8H7v8M7 3v5h8" /></>]] as const).map(([a, zh, en, icon]) => (
          <button key={a} onClick={() => window.dispatchEvent(new CustomEvent('mn-layout', { detail: a }))} title={document.documentElement.lang === 'en' ? en : zh} aria-label={zh}
            className="group relative w-9 h-9 rounded-full flex items-center justify-center bg-black/35 backdrop-blur-md border border-white/15 text-parchment/70 hover:text-parchment hover:border-white/30">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{icon}</svg>
            <span className="pointer-events-none absolute top-full mt-2 right-0 whitespace-nowrap px-2.5 py-1 rounded-md bg-black/70 text-[11.5px] text-parchment/90 opacity-0 group-hover:opacity-100 transition-opacity">{zh}</span>
          </button>
        ))}
      </div>
      {toast && <div className="fixed z-[95] left-1/2 -translate-x-1/2 top-20 px-4 py-2 rounded-full bg-black/60 backdrop-blur-md border border-white/15 text-[13px] text-parchment/90">{toast}</div>}
      {items.map((it, i) => {
        const p = posOf(it.id);
        const dragging = !!live[it.id];
        const z = 10 + Math.max(0, order.indexOf(it.id)) + (active === it.id ? 50 : 0);
        return (
          <div key={it.id} ref={(e) => { els.current[it.id] = e; }}
            className={`mn-fp ${active === it.id ? 'on' : ''} ${dragging ? '' : 'anim'}`}
            style={{ left: p.x, top: p.y, width: colW, zIndex: z, ['--d' as any]: it.depth ?? (0.7 + (i % 3) * 0.25), ['--dur' as any]: `${6 + (i % 4) * 1.3}s`, ['--delay' as any]: `${-i * 1.7}s` }}
            onPointerDown={(e) => onDown(it.id, e)}>
            <div className="bob"><div className="tilt">{it.node}</div></div>
            <div className="grab flex justify-center pt-2.5 pointer-events-none"><span className="block w-14 h-[5px] rounded-full bg-white/30" /></div>
          </div>
        );
      })}
    </div>
  );
}
