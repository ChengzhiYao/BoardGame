'use client';
// 开场雾:一局刚开始时整屏起雾,几秒内慢慢散开,文字从雾里浮出来。
// 雾散之前先把开场配音生成好(useTTS 会等 window.__mnVoiceHold 过了才开口),这样声音和文字一起到。
// 按剧本难度 / 恐怖程度分三档:
//   1 灰雾:安静的薄雾
//   2 黑雾:更浓更黑,低频嗡鸣,散开时画面轻微故障闪一下
//   3 血雾:暗红浓雾,心跳 + 扭曲低鸣 + 耳语噪声,散开时一声尖锐的刺响,画面撕裂、色差、抖动
import { useEffect, useRef, useState } from 'react';

type Tier = 1 | 2 | 3;
const T = {
  1: { hold: 3600, fade: 2600, base: 'radial-gradient(120% 90% at 50% 45%, rgba(18,19,24,.55), rgba(6,7,9,.96) 75%)', mist: ['200,205,215', '215,218,226', '205,208,216'], alpha: 0.95 },
  2: { hold: 4400, fade: 3000, base: 'radial-gradient(120% 90% at 50% 45%, rgba(4,4,6,.85), rgba(0,0,0,1) 70%)', mist: ['38,40,48', '22,23,28', '55,57,66'], alpha: 1 },
  3: { hold: 5000, fade: 3200, base: 'radial-gradient(120% 90% at 50% 45%, rgba(40,2,4,.8), rgba(8,0,1,1) 72%)', mist: ['150,12,18', '95,6,10', '185,30,30'], alpha: 0.9 },
} as const;

// 用 WebAudio 现场合成恐怖音效,不需要音频文件
function scare(tier: Tier, total: number, revealAt: number) {
  if (tier < 2) return () => {};
  let ctx: AudioContext | null = null;
  try { ctx = new (window.AudioContext || (window as any).webkitAudioContext)(); } catch { return () => {}; }
  if (!ctx) return () => {};
  const c = ctx; const now = c.currentTime; const end = now + total / 1000;
  const master = c.createGain(); master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(tier === 3 ? 0.55 : 0.4, now + 1.2);
  master.gain.setValueAtTime(tier === 3 ? 0.55 : 0.4, end - 1.2);
  master.gain.exponentialRampToValueAtTime(0.0001, end);
  master.connect(c.destination);

  // 低频嗡鸣:两个略微失谐的锯齿波过低通
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = tier === 3 ? 260 : 180; lp.connect(master);
  for (const f of tier === 3 ? [41, 43.3, 61.7] : [44, 46.2]) {
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
    const g = c.createGain(); g.gain.value = 0.22; o.connect(g); g.connect(lp); o.start(now); o.stop(end);
  }
  // 慢慢下沉的音高(不安感)
  const sink = c.createOscillator(); sink.type = 'sine'; sink.frequency.setValueAtTime(tier === 3 ? 220 : 160, now); sink.frequency.exponentialRampToValueAtTime(tier === 3 ? 70 : 90, end);
  const sg = c.createGain(); sg.gain.value = 0.08; sink.connect(sg); sg.connect(master); sink.start(now); sink.stop(end);

  // 噪声:风声 / 耳语
  const len = Math.floor(c.sampleRate * 2); const buf = c.createBuffer(1, len, c.sampleRate); const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const noise = c.createBufferSource(); noise.buffer = buf; noise.loop = true;
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = tier === 3 ? 1400 : 700; bp.Q.value = tier === 3 ? 4 : 1.2;
  const ng = c.createGain(); ng.gain.value = tier === 3 ? 0.05 : 0.07;
  const lfo = c.createOscillator(); lfo.frequency.value = tier === 3 ? 3.3 : 0.4; const lg = c.createGain(); lg.gain.value = tier === 3 ? 0.04 : 0.05; lfo.connect(lg); lg.connect(ng.gain);
  noise.connect(bp); bp.connect(ng); ng.connect(master); noise.start(now); lfo.start(now); noise.stop(end); lfo.stop(end);

  // 血雾:心跳
  if (tier === 3) {
    for (let t = now + 0.6; t < now + revealAt / 1000; t += 0.92) {
      for (const [off, amp] of [[0, 0.9], [0.22, 0.6]] as const) {
        const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(70, t + off); o.frequency.exponentialRampToValueAtTime(38, t + off + 0.18);
        const g = c.createGain(); g.gain.setValueAtTime(0.0001, t + off); g.gain.exponentialRampToValueAtTime(amp, t + off + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + off + 0.22);
        o.connect(g); g.connect(master); o.start(t + off); o.stop(t + off + 0.25);
      }
    }
  }
  // 雾散开那一下的刺响(黑雾轻,血雾重)
  const hit = now + revealAt / 1000;
  const st = c.createOscillator(); st.type = 'sawtooth'; st.frequency.setValueAtTime(tier === 3 ? 1900 : 900, hit); st.frequency.exponentialRampToValueAtTime(tier === 3 ? 120 : 200, hit + (tier === 3 ? 0.9 : 0.6));
  const stg = c.createGain(); stg.gain.setValueAtTime(0.0001, hit); stg.gain.exponentialRampToValueAtTime(tier === 3 ? 0.35 : 0.14, hit + 0.02); stg.gain.exponentialRampToValueAtTime(0.0001, hit + (tier === 3 ? 1.0 : 0.6));
  st.connect(stg); stg.connect(c.destination); st.start(hit); st.stop(hit + 1.1);
  const burst = c.createBufferSource(); burst.buffer = buf; const bg = c.createGain();
  bg.gain.setValueAtTime(0.0001, hit); bg.gain.exponentialRampToValueAtTime(tier === 3 ? 0.3 : 0.1, hit + 0.01); bg.gain.exponentialRampToValueAtTime(0.0001, hit + 0.35);
  burst.connect(bg); bg.connect(c.destination); burst.start(hit); burst.stop(hit + 0.4);

  return () => { try { c.close(); } catch {} };
}

export default function FogIntro({ roomId, show, tier = 1 }: { roomId: string; show: boolean; tier?: number }) {
  const lv = (Math.max(1, Math.min(3, Math.round(tier) || 1)) as Tier);
  const cfg = T[lv];
  const [phase, setPhase] = useState<'off' | 'thick' | 'clear'>('off');
  const [glitch, setGlitch] = useState(0);
  const stopSound = useRef<() => void>(() => {});
  useEffect(() => {
    if (!show) return;
    const key = `mn_fog_${roomId}`;
    try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1'); } catch {}
    const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hold = reduce ? 1000 : cfg.hold; const fade = reduce ? 400 : cfg.fade;
    (window as any).__mnVoiceHold = Date.now() + hold + fade * 0.4;
    setPhase('thick');
    let muted = false; try { muted = localStorage.getItem('mn_voice') === 'off'; } catch {}
    if (!reduce && !muted) stopSound.current = scare(lv, hold + fade, hold);
    const timers: any[] = [setTimeout(() => setPhase('clear'), hold), setTimeout(() => { setPhase('off'); stopSound.current(); }, hold + fade + 200)];
    // 故障闪烁:黑雾在雾散时闪两下,血雾在浓雾里就开始不规则地撕裂
    if (!reduce && lv >= 2) {
      const at = lv === 3 ? [900, 1700, 2300, 3300, 4100, hold - 120, hold + 60, hold + 300, hold + 900] : [hold - 100, hold + 120, hold + 700];
      at.forEach((t, i) => { timers.push(setTimeout(() => setGlitch(i + 1), t)); timers.push(setTimeout(() => setGlitch(0), t + (lv === 3 ? 140 : 90))); });
    }
    return () => { timers.forEach(clearTimeout); stopSound.current(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, roomId]);
  if (phase === 'off') return null;
  const clear = phase === 'clear';
  const g = glitch > 0;
  const sh = g ? ((glitch * 37) % 9) - 4 : 0;
  return (
    <>
      <style>{`
        @keyframes mnFogA{0%{transform:translate3d(-12%,0,0) scale(1.2)}100%{transform:translate3d(10%,-4%,0) scale(1.35)}}
        @keyframes mnFogB{0%{transform:translate3d(14%,4%,0) scale(1.3)}100%{transform:translate3d(-8%,-2%,0) scale(1.15)}}
        @keyframes mnFogC{0%{transform:translate3d(0,8%,0) scale(1.1)}100%{transform:translate3d(-6%,-6%,0) scale(1.4)}}
        @keyframes mnScan{0%{background-position:0 0}100%{background-position:0 6px}}
      `}</style>
      <div aria-hidden className="fixed inset-0 z-[70] pointer-events-none overflow-hidden"
        style={{ opacity: clear ? 0 : 1, transition: `opacity ${cfg.fade}ms ease-in`, background: cfg.base, transform: g ? `translate(${sh}px, ${-sh / 2}px)` : undefined }}>
        {[
          { a: 'mnFogA', p: [0, 1], d: 7 },
          { a: 'mnFogB', p: [1, 0], d: 8 },
          { a: 'mnFogC', p: [2, 2], d: 9 },
        ].map((l, i) => (
          <div key={i} className="absolute -inset-[25%]"
            style={{
              background: `radial-gradient(42% 34% at ${30 + i * 18}% ${40 + i * 8}%, rgba(${cfg.mist[l.p[0]]},.6), transparent 70%), radial-gradient(34% 32% at ${78 - i * 22}% ${62 - i * 10}%, rgba(${cfg.mist[l.p[1]]},.5), transparent 70%)`,
              filter: `blur(${lv === 2 ? 34 : 28}px)`, animation: `${l.a} ${l.d + (lv - 1)}s ease-in-out forwards`,
              opacity: clear ? 0 : cfg.alpha, transition: `opacity ${cfg.fade * (0.7 + i * 0.15)}ms ease-out`,
            }} />
        ))}
        {lv >= 2 && (
          <div className="absolute inset-0" style={{ background: 'repeating-linear-gradient(0deg, rgba(0,0,0,.28) 0 1px, transparent 1px 3px)', animation: 'mnScan .4s linear infinite', opacity: lv === 3 ? 0.55 : 0.3 }} />
        )}
        {lv === 3 && <div className="absolute inset-0" style={{ boxShadow: 'inset 0 0 180px 60px rgba(60,0,0,.85)' }} />}
      </div>
      {/* 故障:画面撕裂成几条错位的横带 + 红青色差,压在整个页面上 */}
      {g && (
        <div aria-hidden className="fixed inset-0 z-[71] pointer-events-none overflow-hidden">
          {Array.from({ length: lv === 3 ? 5 : 3 }).map((_, i) => {
            const top = (glitch * 53 + i * 23) % 92; const h = 2 + ((glitch + i * 7) % (lv === 3 ? 9 : 5));
            return <div key={i} className="absolute left-0 right-0" style={{ top: `${top}%`, height: `${h}%`, transform: `translateX(${(i % 2 ? 1 : -1) * (6 + ((glitch * 11 + i) % 18))}px)`, backdropFilter: `hue-rotate(${lv === 3 ? 160 : 90}deg) saturate(2.2) contrast(1.4)`, WebkitBackdropFilter: `hue-rotate(${lv === 3 ? 160 : 90}deg) saturate(2.2) contrast(1.4)`, background: lv === 3 ? 'rgba(190,0,20,.16)' : 'rgba(120,140,170,.10)' }} />;
          })}
          <div className="absolute inset-0" style={{ mixBlendMode: 'screen', background: lv === 3 ? 'linear-gradient(90deg, rgba(255,0,40,.14), transparent 40%, transparent 60%, rgba(0,255,230,.10))' : 'linear-gradient(90deg, rgba(255,60,60,.07), transparent 45%, transparent 55%, rgba(60,220,255,.07))' }} />
        </div>
      )}
    </>
  );
}
