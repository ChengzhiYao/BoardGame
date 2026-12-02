'use client';
// 大厅左下角的悬浮小侦探：3D 小人 + 气泡说侦探社现在的情况，点一下进侦探屋。
import { useEffect, useRef, useState } from 'react';

export default function AgencyPet({ en }: { en: boolean }) {
  const [d, setD] = useState<any>(null);
  const [bubble, setBubble] = useState(true);
  const [hide, setHide] = useState(false);
  const frame = useRef<HTMLIFrameElement | null>(null);
  useEffect(() => {
    try { if (sessionStorage.getItem('mn_pet_hide') === '1') setHide(true); } catch {}
    fetch(`/api/agency/peek?lang=${en ? 'en' : 'zh'}`).then((r) => r.json()).then(setD).catch(() => {});
  }, [en]);
  useEffect(() => { const t = setTimeout(() => setBubble(false), 9000); return () => clearTimeout(t); }, [d]);
  const send = () => { if (d?.pet && frame.current?.contentWindow) frame.current.contentWindow.postMessage({ type: 'dets', dets: [d.pet] }, location.origin); };
  useEffect(() => {
    const on = (e: MessageEvent) => { if (e.origin === location.origin && e.data?.type === 'ready') send(); };
    addEventListener('message', on); send(); return () => removeEventListener('message', on);
  }, [d]); // eslint-disable-line
  if (!d || hide) return null;
  const L = (zh: string, e: string) => (en ? e : zh);
  const name = d.pet?.name || '';
  let say = '';
  if (!d.has) say = L(`我是${name}。雾港新开了家侦探社，进来坐坐？`, `I'm ${name}. There's a new detective agency in Fog Harbor — come in?`);
  else if (d.done > 0) say = L(`有 ${d.done} 份结案报告等你看`, `${d.done} case report${d.done > 1 ? 's' : ''} waiting for you`);
  else if (d.stuck > 0) say = L('有个案子卡住了，等你亲自出手', 'A case went cold — they need you');
  else if (d.next) { const m = Math.max(1, Math.round((d.next.at - Date.now()) / 60000)); say = L(`${d.next.who || '侦探'}还在办案，${m >= 60 ? Math.round(m / 60) + ' 小时' : m + ' 分钟'}后回来`, `${d.next.who || 'Someone'} is on a case, back in ${m >= 60 ? Math.round(m / 60) + 'h' : m + ' min'}`); }
  else if (d.idle > 0) say = L('有新委托，派谁去？', 'New cases in — who goes?');
  const urgent = d.has && (d.done > 0 || d.stuck > 0);
  return (
    <div className="fixed z-40 left-2 select-none" style={{ bottom: 'calc(env(safe-area-inset-bottom) + 10px)' }}>
      {(bubble || urgent) && say && (
        <a href="/agency" className="absolute bottom-[112px] left-2 w-max max-w-[220px] rounded-2xl rounded-bl-sm px-3 py-2 text-[12.5px] leading-snug text-[#efe6d2] border border-[#c9a96e]/35 shadow-lg" style={{ background: 'rgba(20,21,27,.94)' }}>
          {say}
        </a>
      )}
      <a href="/agency" aria-label={en ? 'Detective Agency' : '侦探社'} className="relative block w-[78px] h-[110px]" onMouseEnter={() => setBubble(true)}>
        <iframe ref={frame} src="/agency3d.html?pet=1" title="pet" className="absolute inset-0 w-full h-full pointer-events-none" style={{ border: 0, background: 'transparent' }} onLoad={send} />
        {urgent && <span className="absolute top-1 right-1 w-3 h-3 rounded-full bg-[#e8735a] border-2 border-[#0c0d10]" />}
        <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 text-[10px] tracking-[.12em] text-[#c9a96e]/90 whitespace-nowrap">{en ? 'AGENCY' : '侦探社'}</span>
      </a>
      <button onClick={() => { setHide(true); try { sessionStorage.setItem('mn_pet_hide', '1'); } catch {} }} aria-label="hide" className="absolute -top-0 left-[70px] w-5 h-5 rounded-full text-[11px] leading-none text-parchment/40 hover:text-parchment bg-black/40">×</button>
    </div>
  );
}
