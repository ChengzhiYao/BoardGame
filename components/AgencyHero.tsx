'use client';
// 大厅最上面的「你的侦探社」：一扇看进事务所的 3D 窗口（你的侦探站在屋里），一句现在的情况，点进去就是侦探屋。
import { useEffect, useRef, useState } from 'react';

export default function AgencyHero({ en }: { en: boolean }) {
  const [d, setD] = useState<any>(null);
  const frame = useRef<HTMLIFrameElement | null>(null);
  const box = useRef<HTMLAnchorElement | null>(null);
  useEffect(() => { fetch(`/api/agency/peek?lang=${en ? 'en' : 'zh'}`).then((r) => r.json()).then(setD).catch(() => setD({ has: false })); }, [en]);
  const send = () => {
    const w = frame.current?.contentWindow; if (!w || !d) return;
    w.postMessage({ type: 'room', level: d.level || 1, fac: d.fac || {}, decor: d.decor || {}, trophies: d.trophies || [] }, location.origin);
    w.postMessage({ type: 'dets', dets: d.crew?.length ? d.crew : [d.pet].filter(Boolean) }, location.origin);
  };
  useEffect(() => {
    const on = (e: MessageEvent) => { if (e.origin === location.origin && e.data?.type === 'ready') send(); };
    addEventListener('message', on); send(); return () => removeEventListener('message', on);
  }, [d]); // eslint-disable-line
  // 滚出屏幕就让 3D 停下来，省电
  useEffect(() => {
    if (!box.current) return;
    const io = new IntersectionObserver(([e]) => frame.current?.contentWindow?.postMessage({ type: 'pause', on: !e.isIntersecting }, location.origin));
    io.observe(box.current); return () => io.disconnect();
  }, [d]);
  const L = (zh: string, e: string) => (en ? e : zh);
  const out = d?.crew ? d.crew.filter((c: any) => c.busy).length : 0;
  const line = !d ? '' : !d.has ? L('你玩过的每一局，都会变成一名替你办案的侦探。', 'Every game you play becomes a detective who works cases for you.')
    : d.done > 0 ? L(`${d.done} 份结案报告等你看`, `${d.done} report${d.done > 1 ? 's' : ''} waiting`)
    : d.stuck > 0 ? L('有个案子卡住了，等你亲自出手', 'A case went cold — they need you')
    : out ? L(`${out} 名侦探外出办案中`, `${out} detective${out > 1 ? 's' : ''} out on cases`) : L('侦探们都闲着，派他们出去吧', 'Everyone’s idle — send them out');
  return (
    <a ref={box} href="/agency" className="group relative block w-full h-[168px] sm:h-[200px] rounded-2xl overflow-hidden border border-[#c9a96e]/30 hover:border-[#c9a96e]/60 transition-colors" style={{ background: 'linear-gradient(#15171b, #0c0d10)' }}>
      <iframe ref={frame} src="/agency3d.html?lite=1" title="agency" className="absolute inset-0 w-full h-full pointer-events-none" style={{ border: 0 }} onLoad={send} loading="lazy" />
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(90deg, rgba(12,13,16,.92) 0%, rgba(12,13,16,.55) 42%, transparent 70%)' }} />
      <div className="absolute left-4 top-3.5 bottom-3.5 flex flex-col justify-between max-w-[58%]">
        <div>
          <div className="text-[10.5px] tracking-[.24em] text-[#c9a96e]/85">{L('你的侦探社', 'YOUR AGENCY')}{d?.has ? ` · Lv${d.level}` : ''}</div>
          <div className="font-serif text-[19px] sm:text-[22px] text-[#f5ecd8] leading-tight mt-1">{d?.has ? d.name : L('雾港侦探社', 'Fog Harbor Agency')}</div>
          <div className="text-[12.5px] text-parchment/70 mt-1.5 leading-snug">{line}</div>
        </div>
        <span className="inline-flex items-center gap-1.5 self-start h-8 px-3.5 rounded-full text-[12.5px] font-semibold text-ink" style={{ background: '#c9a96e' }}>{d?.has ? L('进侦探屋', 'Enter') : L('开张', 'Open it')} <span className="group-hover:translate-x-0.5 transition-transform">→</span></span>
      </div>
      {d?.has && (d.done > 0 || d.stuck > 0) && <span className="absolute top-3 right-3 w-3 h-3 rounded-full bg-[#e8735a] border-2 border-[#0c0d10]" />}
    </a>
  );
}
