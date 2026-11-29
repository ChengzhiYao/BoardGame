'use client';
// 预览开场雾:/fog-preview?tier=1|2|3,每次打开都会重放一遍(不影响正式房间)
import { useEffect, useState } from 'react';
import FogIntro from '../room/[id]/FogIntro';

export default function FogPreview() {
  const [tier, setTier] = useState(1);
  const [run, setRun] = useState('');
  useEffect(() => { const t = Number(new URLSearchParams(location.search).get('tier')) || 1; setTier(t); setRun(`preview-${Date.now()}`); }, []);
  const replay = (t: number) => { setTier(t); setRun(`preview-${Date.now()}`); };
  return (
    <main className="min-h-[100svh] bg-[#0c0d10] text-[#efe6d2] px-6 py-16 font-serif">
      {run && <FogIntro key={run} roomId={run} show tier={tier} />}
      <p className="text-[#c9a96e] tracking-[.4em] text-xs mb-6">守 秘 人</p>
      <p className="text-[22px] leading-[1.9] max-w-md">雨越下越大，公寓前的积水已经漫过脚踝。电梯的按钮被人焊死了，楼道尽头那扇门缝里，有人影探了一下。</p>
      <div className="mt-12 flex gap-3 font-sans text-sm">
        {[1, 2, 3].map((t) => <button key={t} onClick={() => replay(t)} className={`h-10 px-4 rounded-full border ${t === tier ? 'border-[#c9a96e] text-[#c9a96e]' : 'border-white/20 text-white/60'}`}>{['', '灰雾 · 普通', '黑雾 · 困难', '血雾 · 地狱'][t]}</button>)}
      </div>
    </main>
  );
}
