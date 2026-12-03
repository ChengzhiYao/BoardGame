'use client';
// 大厅里的悬浮小侦探：3D 小人，可以拖着到处走（拎着会晃，松手会掉下去弹一下）；点一下他会出声，气泡里说侦探社现在的情况。
import { useEffect, useRef, useState } from 'react';
import { blip, loadBlips } from '@/lib/agency/blip';

const PW = 96, PH = 128;
export default function AgencyPet({ en }: { en: boolean }) {
  const [d, setD] = useState<any>(null);
  const [bubble, setBubble] = useState(true);
  const [hide, setHide] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const frame = useRef<HTMLIFrameElement | null>(null);
  const st = useRef({ drag: false, moved: false, ox: 0, oy: 0, sx: 0, sy: 0, lx: 0, lt: 0, vx: 0, vy: 0, raf: 0 });
  const ground = () => window.innerHeight - PH - 6;
  useEffect(() => {
    try { if (sessionStorage.getItem('mn_pet_hide') === '1') setHide(true); } catch {}
    let x = window.innerWidth >= 1024 ? Math.round(window.innerWidth * 0.24) : 6; try { const v = Number(localStorage.getItem('mn_pet_x')); if (v >= 0) x = Math.min(v, window.innerWidth - PW); } catch {}
    setPos({ x, y: ground() });
    const onR = () => setPos((p) => (p ? { x: Math.min(p.x, window.innerWidth - PW), y: ground() } : p)); addEventListener('resize', onR);
    fetch(`/api/agency/peek?lang=${en ? 'en' : 'zh'}`).then((r) => r.json()).then(setD).catch(() => {});
    loadBlips();
    return () => removeEventListener('resize', onR);
  }, [en]); // eslint-disable-line
  useEffect(() => { const t = setTimeout(() => setBubble(false), 9000); return () => clearTimeout(t); }, [d]);
  const tell = (m: any) => frame.current?.contentWindow?.postMessage(m, location.origin);
  const send = () => { if (d?.pet) tell({ type: 'dets', dets: [d.pet] }); };
  useEffect(() => {
    const on = (e: MessageEvent) => { if (e.origin === location.origin && e.data?.type === 'ready') send(); };
    addEventListener('message', on); send(); return () => removeEventListener('message', on);
  }, [d]); // eslint-disable-line

  // 拖动 + 重力
  const down = (e: React.PointerEvent) => {
    if (!pos) return; const s = st.current; cancelAnimationFrame(s.raf);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    Object.assign(s, { drag: true, moved: false, ox: e.clientX - pos.x, oy: e.clientY - pos.y, sx: e.clientX, sy: e.clientY, lx: e.clientX, lt: performance.now(), vx: 0, vy: 0 });
  };
  const move = (e: React.PointerEvent) => {
    const s = st.current; if (!s.drag) return;
    if (!s.moved && Math.hypot(e.clientX - s.sx, e.clientY - s.sy) > 5) { s.moved = true; setBubble(false); }
    if (!s.moved) return;
    const now = performance.now(), dt = Math.max(8, now - s.lt);
    s.vx = s.vx * 0.6 + ((e.clientX - s.lx) / dt) * 1000 * 0.4; s.lx = e.clientX; s.lt = now;
    const x = Math.max(-20, Math.min(window.innerWidth - PW + 20, e.clientX - s.ox)), y = Math.max(0, Math.min(ground(), e.clientY - s.oy));
    s.vy = 0; setPos({ x, y }); tell({ type: 'drag', on: true, vx: s.vx });
  };
  const up = () => {
    const s = st.current; if (!s.drag) return; s.drag = false;
    if (!s.moved) { blip(d?.pet?.voice); tell({ type: 'hop' }); setBubble(true); return; }
    // 松手：带着一点横向速度往下掉，落地弹一下
    let vx = s.vx * 0.35, vy = 0, last = performance.now();
    const fall = () => {
      const now = performance.now(), dt = Math.min(0.04, (now - last) / 1000); last = now;
      vy += 2600 * dt; vx *= 0.985;
      setPos((p) => {
        if (!p) return p; let x = p.x + vx * dt, y = p.y + vy * dt;
        if (x < 0) { x = 0; vx = -vx * 0.4; } if (x > window.innerWidth - PW) { x = window.innerWidth - PW; vx = -vx * 0.4; }
        if (y >= ground()) { y = ground(); if (vy > 320) { tell({ type: 'land', v: vy }); vy = -vy * 0.28; } else { vy = 0; vx = 0; } }
        tell({ type: 'drag', on: Math.abs(vy) > 1 || Math.abs(vx) > 20, vx: vx * 1.5 });
        if (vy === 0 && vx === 0) { try { localStorage.setItem('mn_pet_x', String(Math.round(x))); } catch {} } else s.raf = requestAnimationFrame(fall);
        return { x, y };
      });
    };
    tell({ type: 'drag', on: false, vx: 0 }); s.raf = requestAnimationFrame(fall);
  };

  if (!d || hide || !pos) return null;
  const L = (zh: string, e: string) => (en ? e : zh);
  const name = d.pet?.name || '';
  let say = '';
  if (!d.has) say = L(`我是${name}。雾港新开了家侦探社，进来坐坐？`, `I'm ${name}. There's a new detective agency in Fog Harbor — come in?`);
  else if (d.boss && !d.boss.cool) say = L(`第 ${d.boss.n} 关的${d.boss.zh}拦路了，就等你来挑战`, `Stage ${d.boss.n}: the ${d.boss.en} blocks the way — your call`);
  else if (d.done > 0) say = L(`有 ${d.done} 份结案报告等你看`, `${d.done} case report${d.done > 1 ? 's' : ''} waiting for you`);
  else if (d.stuck > 0) say = L('有个案子卡住了，等你亲自出手', 'A case went cold — they need you');
  else if (d.next) { const m = Math.max(1, Math.round((d.next.at - Date.now()) / 60000)); say = L(`${d.next.who || '侦探'}还在办案，${m >= 60 ? Math.round(m / 60) + ' 小时' : m + ' 分钟'}后回来`, `${d.next.who || 'Someone'} is on a case, back in ${m >= 60 ? Math.round(m / 60) + 'h' : m + ' min'}`); }
  else say = L('有新委托，派谁去？', 'New cases in — who goes?');
  const urgent = d.has && (d.done > 0 || d.stuck > 0 || (d.boss && !d.boss.cool));
  const onLeft = pos.x < window.innerWidth / 2;
  return (
    <div className="fixed z-[60] select-none" style={{ left: pos.x, top: pos.y, width: PW, height: PH, touchAction: 'none' }}>
      {(bubble || urgent) && !st.current.drag && (
        <div className={`absolute bottom-[118px] ${onLeft ? 'left-2 rounded-bl-sm' : 'right-2 rounded-br-sm'} w-max max-w-[230px] rounded-2xl px-3 py-2 text-[12.5px] leading-snug text-[#efe6d2] border border-[#c9a96e]/35 shadow-lg`} style={{ background: 'rgba(20,21,27,.95)' }}>
          <div>{say}</div>
          <a href="/agency" className="inline-block mt-1.5 text-[12px] text-[#e6c76e] border-b border-[#e6c76e]/40">{L('进侦探屋 →', 'Enter the agency →')}</a>
        </div>
      )}
      <div className="absolute inset-0 cursor-grab active:cursor-grabbing" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <iframe ref={frame} src="/agency3d.html?pet=1" title="pet" className="absolute inset-0 w-full h-full pointer-events-none" style={{ border: 0, background: 'transparent' }} onLoad={send} />
        {urgent && <span className="absolute top-2 right-3 w-3 h-3 rounded-full bg-[#e8735a] border-2 border-[#0c0d10]" />}
      </div>
      <button onClick={() => { setHide(true); try { sessionStorage.setItem('mn_pet_hide', '1'); } catch {} }} aria-label="hide" className="absolute top-0 right-0 w-5 h-5 rounded-full text-[11px] leading-none text-parchment/40 hover:text-parchment bg-black/40">×</button>
    </div>
  );
}
