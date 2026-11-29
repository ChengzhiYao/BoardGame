'use client';
// 签到旁边的「限时任务」:去姐妹站 Linger 用同一个邮箱注册并建好 TA,回来领专属 3D 背景「星穹」。做完一次就消失。
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

const LINGER = 'https://www.lingers.app/?utm_source=mystnight&utm_medium=quest&utm_campaign=starhaven';

export default function QuestButton({ en }: { en: boolean }) {
  const L = (zh: string, e: string) => (en ? e : zh);
  const [q, setQ] = useState<{ email?: string; done: boolean } | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: string; good?: boolean } | null>(null);
  const [went, setWent] = useState(false);
  useEffect(() => {
    fetch('/api/quests', { cache: 'no-store' }).then((r) => r.json()).then((d) => { if (d?.loggedIn) setQ({ email: d.email, done: !!d.quests?.find((x: any) => x.id === 'linger')?.done }); }).catch(() => {});
    try { setWent(localStorage.getItem('mn_quest_linger_went') === '1'); } catch {}
  }, []);
  if (!q || (q.done && !msg?.good)) return null;
  async function claim() {
    setBusy(true); setMsg(null);
    const r = await fetch('/api/quests', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: 'linger' }) }).then((x) => x.json()).catch(() => null);
    setBusy(false);
    if (r?.done) { setMsg({ t: L('完成!专属背景「星穹」已解锁,去「我的 → 动态背景」换上', 'Done! The exclusive Starhaven backdrop is unlocked — equip it in Me → Backgrounds'), good: true }); setQ((x) => (x ? { ...x, done: true } : x)); return; }
    if (r?.step === 'register') setMsg({ t: L(`还没找到用 ${q!.email} 注册的 Linger 账号。注册时请用同一个邮箱(或同一个 Google 账号)`, `No Linger account with ${q!.email} yet — sign up with the same email (or the same Google account)`) });
    else if (r?.step === 'onboard') setMsg({ t: L('账号找到了!还差一步:在 Linger 里走完引导,建好你的 TA', 'Found your account! One step left: finish the intro on Linger and create your companion') });
    else setMsg({ t: L('暂时连不上 Linger,过一会儿再点一次', "Couldn't reach Linger — try again in a moment") });
  }
  const go = () => { setWent(true); try { localStorage.setItem('mn_quest_linger_went', '1'); } catch {} };
  return (
    <>
      <button onClick={() => setOpen(true)} aria-label={L('限时任务', 'Quest')} className="relative flex flex-col items-center gap-1">
        <span className="relative w-14 h-14 rounded-2xl flex items-center justify-center" style={{ background: 'radial-gradient(circle at 50% 40%, #12385e, #071224 70%)', boxShadow: '0 0 0 1px rgba(90,200,255,.45), 0 0 18px -2px rgba(63,216,255,.55)' }}>
          <svg width="34" height="34" viewBox="0 0 40 40" fill="none"><defs><linearGradient id="qg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#9ff3ff" /><stop offset="1" stopColor="#5b7dff" /></linearGradient></defs>
            <circle cx="20" cy="20" r="13" stroke="url(#qg)" strokeWidth="1.6" opacity=".9" /><ellipse cx="20" cy="20" rx="17" ry="6" stroke="url(#qg)" strokeWidth="1.2" transform="rotate(-24 20 20)" opacity=".8" />
            <path d="M20 11.5l2.2 5.3 5.6.4-4.3 3.6 1.4 5.5L20 23.4l-4.9 2.9 1.4-5.5-4.3-3.6 5.6-.4z" fill="#dffbff" /></svg>
          <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-[#ff3b4e] border-2 border-[#0d0e12]" />
        </span>
        <span className="text-[11.5px] text-[#8fe6ff] font-semibold">{L('限时任务', 'Quest')}</span>
      </button>
      {open && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-black/65 backdrop-blur-[2px]" />
          <div className="relative w-full sm:max-w-[420px] max-h-[92svh] overflow-y-auto p-3 pb-[calc(env(safe-area-inset-bottom)+12px)] nf-in" onClick={(e) => e.stopPropagation()}>
            <div className="relative rounded-2xl overflow-hidden border border-[#5ac8ff]/30 bg-[#0a1220] text-parchment">
              <button onClick={() => setOpen(false)} aria-label="close" className="absolute right-3 top-3 z-10 w-7 h-7 rounded-full bg-black/40 text-[#f8eedb]/80 text-sm">✕</button>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/bg3d/thumbs/future.jpg" alt="" className="w-full h-40 object-cover" />
              <div className="p-4">
                <div className="text-[11px] tracking-[.3em] text-[#8fe6ff]/80">{L('限时任务 · 只能完成一次', 'QUEST · ONE TIME')}</div>
                <div className="font-serif text-[20px] mt-1 text-[#eef8ff]">{L('去 Linger 认识一个 TA', 'Meet someone on Linger')}</div>
                <p className="text-[13px] text-parchment/65 mt-1.5 leading-relaxed">{L('Linger 是谜夜的姐妹站:一个有自己生活、会主动找你聊天的 AI 伴侣。', "Linger is MystNight's sister app: an AI companion with a life of their own, who texts you first.")}</p>
                <ol className="mt-3 flex flex-col gap-2 text-[13.5px]">
                  <li className="flex gap-2"><span className="w-5 h-5 shrink-0 rounded-full bg-[#5ac8ff]/20 text-[#8fe6ff] text-[12px] flex items-center justify-center">1</span><span>{L('用同一个邮箱注册 Linger:', 'Sign up on Linger with the same email: ')}<b className="text-[#eef8ff] break-all">{q.email}</b></span></li>
                  <li className="flex gap-2"><span className="w-5 h-5 shrink-0 rounded-full bg-[#5ac8ff]/20 text-[#8fe6ff] text-[12px] flex items-center justify-center">2</span><span>{L('走完引导,建好你的 TA', 'Finish the intro and create your companion')}</span></li>
                  <li className="flex gap-2"><span className="w-5 h-5 shrink-0 rounded-full bg-[#5ac8ff]/20 text-[#8fe6ff] text-[12px] flex items-center justify-center">3</span><span>{L('回到这里点「领取奖励」', 'Come back and tap Claim')}</span></li>
                </ol>
                <div className="mt-3 rounded-xl border border-[#5ac8ff]/25 bg-[#5ac8ff]/[0.06] px-3 py-2 text-[12.5px]">
                  <span className="text-[#8fe6ff]">{L('奖励', 'Reward')}</span> · {L('专属 3D 动态背景「星穹」,签到里拿不到', 'Exclusive 3D backdrop "Starhaven" — not available from check-ins')}
                </div>
                {msg && <div className={`mt-3 text-[13px] leading-relaxed ${msg.good ? 'text-[#9dffb0]' : 'text-[#ffd59a]'}`}>{msg.t}</div>}
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <a href={LINGER} target="_blank" rel="noopener" onClick={go} className="text-center px-3 py-2.5 rounded-xl bg-[#1d6fd6] hover:bg-[#2a7fe8] text-white text-[14px] font-medium">{L('去 Linger', 'Open Linger')}</a>
                  <button onClick={msg?.good ? () => setOpen(false) : claim} disabled={busy} className={`px-3 py-2.5 rounded-xl text-[14px] font-medium border ${went || msg ? 'border-[#8fe6ff]/60 text-[#eef8ff] bg-white/[0.06]' : 'border-white/15 text-parchment/70'} disabled:opacity-50`}>
                    {busy ? L('检查中…', 'Checking…') : msg?.good ? L('好的', 'OK') : L('我完成了,领取奖励', "I'm done — claim")}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>, document.body)}
    </>
  );
}
