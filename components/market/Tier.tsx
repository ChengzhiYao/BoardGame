'use client';
// 身价段位的头像框 / 名字 / 徽章。身价越高越华丽:青铜静态环 → 白银扫光 → 黄金流光 → 铂金极光 → 钻石棱彩+闪点 → 至尊火焰+王冠。
import { tierOf, type TierId } from '@/lib/market/tier';

export const TIER_CSS = `
.tav{position:relative;display:inline-flex;flex-shrink:0;border-radius:999px}
.tav>img,.tav>.tav-ph{position:relative;z-index:1;border-radius:999px;object-fit:cover;display:flex;align-items:center;justify-content:center;background:#1b1c22;color:#d8c7a8;font-family:var(--font-serif,serif)}
.tav .ring{position:absolute;inset:-3px;border-radius:999px;z-index:0;-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 3px),#000 calc(100% - 3px));mask:radial-gradient(farthest-side,transparent calc(100% - 3px),#000 calc(100% - 3px))}
.tav .halo{position:absolute;inset:-8px;border-radius:999px;z-index:0;filter:blur(8px);opacity:.55;pointer-events:none}
.tav.t-commoner>img,.tav.t-commoner>.tav-ph{box-shadow:0 0 0 1px rgba(255,255,255,.12)}
.tav.t-bronze .ring{background:conic-gradient(#8a5a36,#e3ae7d,#8a5a36,#c48a5c,#8a5a36)}
.tav.t-silver .ring{background:conic-gradient(from 0deg,#7d8590,#ffffff,#9aa3ad,#dfe6ee,#7d8590);animation:tvSpin 6s linear infinite}
.tav.t-gold .ring{background:conic-gradient(from 0deg,#8a6420,#ffe9a3,#c9952f,#fff4c9,#a7771f,#ffe08a,#8a6420);animation:tvSpin 4s linear infinite}
.tav.t-gold .halo{background:radial-gradient(closest-side,rgba(242,207,107,.55),transparent);animation:tvPulse 2.4s ease-in-out infinite}
.tav.t-platinum .ring{background:conic-gradient(from 0deg,#5fd6d2,#e6fffd,#9f8cff,#5fd6d2,#ffffff,#5fd6d2);animation:tvSpin 5s linear infinite}
.tav.t-platinum .halo{background:radial-gradient(closest-side,rgba(143,227,224,.55),transparent);animation:tvPulse 2.8s ease-in-out infinite}
.tav.t-diamond .ring{inset:-4px;background:conic-gradient(from 0deg,#ff7ad9,#7ad7ff,#9bff9b,#fff27a,#ff9b7a,#b38cff,#ff7ad9);animation:tvSpin 3s linear infinite}
.tav.t-diamond .halo{background:radial-gradient(closest-side,rgba(184,166,255,.7),transparent);animation:tvPulse 2s ease-in-out infinite}
.tav.t-diamond::after{content:"";position:absolute;inset:-10px;z-index:2;pointer-events:none;background:radial-gradient(1.5px 1.5px at 12% 20%,#fff,transparent),radial-gradient(1.5px 1.5px at 88% 30%,#fff,transparent),radial-gradient(2px 2px at 70% 92%,#fff,transparent),radial-gradient(1.5px 1.5px at 20% 85%,#fff,transparent);animation:tvTwinkle 1.6s ease-in-out infinite}
.tav.t-sovereign .ring{inset:-4px;background:conic-gradient(from 0deg,#ff3b2f,#ffb347,#fff1a8,#ff6a2b,#c8102e,#ffb347,#ff3b2f);animation:tvSpin 2.4s linear infinite}
.tav.t-sovereign .halo{inset:-12px;background:radial-gradient(closest-side,rgba(255,110,60,.8),transparent);animation:tvPulse 1.4s ease-in-out infinite}
.tav .crown{position:absolute;left:50%;top:0;z-index:3;transform:translate(-50%,-62%) rotate(-8deg);filter:drop-shadow(0 2px 4px rgba(0,0,0,.6));animation:tvBob 2.2s ease-in-out infinite}
@keyframes tvSpin{to{transform:rotate(360deg)}}
@keyframes tvPulse{0%,100%{opacity:.35;transform:scale(.96)}50%{opacity:.8;transform:scale(1.05)}}
@keyframes tvTwinkle{0%,100%{opacity:.2}50%{opacity:1}}
@keyframes tvBob{0%,100%{transform:translate(-50%,-62%) rotate(-8deg)}50%{transform:translate(-50%,-72%) rotate(-4deg)}}
.tn{background-size:220% 100%;-webkit-background-clip:text;background-clip:text}
.tn-gold{color:transparent;background-image:linear-gradient(90deg,#c9952f,#fff4c9,#e6b84a,#fff4c9,#c9952f);animation:tnShine 3.2s linear infinite}
.tn-platinum{color:transparent;background-image:linear-gradient(90deg,#7fe0dc,#ffffff,#b5a6ff,#ffffff,#7fe0dc);animation:tnShine 3.6s linear infinite}
.tn-diamond{color:transparent;background-image:linear-gradient(90deg,#ff9ee6,#9ee6ff,#c6ff9e,#fff59e,#ffb59e,#c9a6ff,#ff9ee6);animation:tnShine 2.6s linear infinite}
.tn-sovereign{color:transparent;background-image:linear-gradient(90deg,#ff5a36,#ffd36b,#fff3c4,#ff8a3d,#ff5a36);animation:tnShine 1.8s linear infinite;text-shadow:0 0 18px rgba(255,110,60,.25)}
.tn-silver{color:#eef2f7}.tn-bronze{color:#f0c49a}.tn-commoner{color:#ece3cf}
@keyframes tnShine{0%{background-position:0% 0}100%{background-position:-220% 0}}
.tb{display:inline-flex;align-items:center;gap:4px;border-radius:999px;padding:1px 8px;font-size:10.5px;line-height:18px;white-space:nowrap;border:1px solid}
@media (prefers-reduced-motion:reduce){.tav .ring,.tav .halo,.tav::after,.tav .crown,.tn{animation:none!important}}
`;

export function TierAvatar({ url, name, price, size = 44, crown = true }: { url?: string | null; name: string; price: number; size?: number; crown?: boolean }) {
  const t = tierOf(price);
  const st = { width: size, height: size, fontSize: size * 0.4 };
  return (
    <span className={`tav t-${t.id}`} style={{ width: size, height: size }}>
      {t.id !== 'commoner' && <span className="halo" />}
      {t.id !== 'commoner' && <span className="ring" />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url ? <img src={url} alt="" style={st} /> : <span className="tav-ph" style={st}>{(name || '?').slice(0, 1).toUpperCase()}</span>}
      {crown && t.id === 'sovereign' && <Crown size={Math.max(14, size * 0.42)} />}
    </span>
  );
}

export function Crown({ size = 18 }: { size?: number }) {
  return (
    <svg className="crown" width={size} height={size * 0.8} viewBox="0 0 24 19" aria-hidden>
      <defs><linearGradient id="crg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff3b0" /><stop offset="1" stopColor="#e09a1f" /></linearGradient></defs>
      <path d="M2 16 L1 4 L7 9 L12 1 L17 9 L23 4 L22 16 Z" fill="url(#crg)" stroke="#7a4a0a" strokeWidth="1" strokeLinejoin="round" />
      <rect x="2" y="15.5" width="20" height="3" rx="1" fill="#c8801a" />
      <circle cx="12" cy="10.5" r="1.6" fill="#ff3b5c" /><circle cx="6.5" cy="12" r="1.1" fill="#4fc3ff" /><circle cx="17.5" cy="12" r="1.1" fill="#4fc3ff" />
    </svg>
  );
}

export function TierName({ name, price, className = '' }: { name: string; price: number; className?: string }) {
  const t = tierOf(price);
  return <span className={`tn tn-${t.id} ${className}`}>{name}</span>;
}

export function TierBadge({ price, en }: { price: number; en: boolean }) {
  const t = tierOf(price);
  return <span className="tb" style={{ color: t.color, borderColor: t.color + '66', background: t.color + '14' }}><TierGem id={t.id} />{en ? t.en : t.zh}</span>;
}

export function TierGem({ id, size = 10 }: { id: TierId; size?: number }) {
  const c: Record<TierId, [string, string]> = { commoner: ['#6b7078', '#9aa0a8'], bronze: ['#8a5a36', '#e3ae7d'], silver: ['#8b939d', '#ffffff'], gold: ['#b07d1f', '#fff1b5'], platinum: ['#3fb7b3', '#e6fffd'], diamond: ['#8a6cff', '#ffd6f6'], sovereign: ['#c8102e', '#ffd36b'] };
  const [a, b] = c[id];
  return <svg width={size} height={size} viewBox="0 0 10 10" aria-hidden><path d="M5 0.5 L9.5 4 L5 9.5 L0.5 4 Z" fill={b} stroke={a} strokeWidth="1" /><path d="M0.5 4 H9.5" stroke={a} strokeWidth=".8" /></svg>;
}
