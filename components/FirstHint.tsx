'use client';
// 新手第一次进房间:很多人进来一句话都没说就走了(12/2 统计:99 个新玩家里 42 个没说过话)。
// 开局后 20 秒还没打过字,就在输入框上方轻轻提示一句怎么开口;打过一次字以后这台设备再也不提示。
import { useEffect, useState } from 'react';

const KEY = 'mn_first_spoke';
const TIPS: Record<string, { zh: string; en: string }> = {
  soup: { zh: '直接在下面打字问是非题就行,比如「他是自己死的吗?」AI 主持人会回答是、不是或不相关。', en: 'Just type a yes/no question below, like "Did he die by himself?" — the AI host answers yes, no, or irrelevant.' },
  coc: { zh: '直接在下面打字说你想做什么就行,比如「我推开那扇门看看」,AI 主持人会接着讲。', en: 'Just type what you want to do, like "I push the door open" — the AI keeper takes it from there.' },
  dnd: { zh: '直接在下面打字说你想做什么就行,比如「我检查一下这个箱子」,AI 主持人会接着讲。', en: 'Just type what you want to do, like "I check the chest" — the AI DM takes it from there.' },
  jbs: { zh: '直接在下面打字就行:问别人问题、说你的怀疑,AI 扮演的角色都会回应你。', en: 'Just type below — ask questions, share suspicions. The AI characters will answer.' },
  botc: { zh: '白天直接在下面打字发言就行,说说你怀疑谁;其他座位的 AI 也会回应。', en: 'During the day, just type below — say who you suspect. The AI players will respond.' },
  td: { zh: '直接在下面打字就行,轮到谁 AI 会提示。', en: 'Just type below — the AI will tell you whose turn it is.' },
};

export default function FirstHint({ mode, en, playing }: { mode: string; en: boolean; playing: boolean }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!playing || !TIPS[mode]) return;
    let done = false; try { done = localStorage.getItem(KEY) === '1'; } catch {}
    if (done) return;
    const mark = (e: Event) => { const t = e.target as HTMLElement | null; if (t && /^(TEXTAREA|INPUT)$/.test(t.tagName)) { try { localStorage.setItem(KEY, '1'); } catch {} setShow(false); window.clearTimeout(timer); } };
    const timer = window.setTimeout(() => setShow(true), 20000);
    document.addEventListener('keydown', mark, true);
    return () => { window.clearTimeout(timer); document.removeEventListener('keydown', mark, true); };
  }, [mode, playing]);
  if (!show) return null;
  const tip = TIPS[mode];
  return (
    <div className="fixed left-1/2 -translate-x-1/2 bottom-[92px] z-40 w-[min(92vw,420px)] rounded-2xl border border-[#c9a96e]/40 bg-[#14151b]/95 backdrop-blur px-4 py-3 text-[13.5px] leading-relaxed text-parchment/85 shadow-lg">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 text-[#c9a96e]">✦</span>
        <span className="flex-1">{en ? tip.en : tip.zh}</span>
        <button onClick={() => { setShow(false); try { localStorage.setItem(KEY, '1'); } catch {} }} className="text-parchment/40 hover:text-parchment text-base leading-none px-1" aria-label="close">×</button>
      </div>
    </div>
  );
}
