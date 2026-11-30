'use client';
// 房间皮肤:进房时套上(html[data-room-skin]),左上角「离开」旁边的按钮可以换。
import { useEffect, useState } from 'react';
import { SKINS, MODE_SKIN } from '@/lib/skins';
import { loadRoomLook, useSkin, useSkinPick, setSkinPick } from '@/lib/roomLook';

export default function RoomSkin({ roomId, mode, en }: { roomId: string; mode: string; en: boolean }) {
  const skin = useSkin(mode); const pick = useSkinPick();
  const [open, setOpen] = useState(false);
  useEffect(() => { loadRoomLook(roomId); }, [roomId]);
  useEffect(() => {
    const el = document.documentElement;
    if (skin) el.setAttribute('data-room-skin', skin); else el.removeAttribute('data-room-skin');
    return () => el.removeAttribute('data-room-skin');
  }, [skin]);
  if (!MODE_SKIN[mode]) return null; // 还没接皮肤的玩法不显示按钮
  const def = SKINS.find((s) => s.id === MODE_SKIN[mode]);
  const opts = [{ id: 'auto', zh: `跟随玩法（${def?.zh}）`, en: `Match the game (${def?.en})`, dzh: '每个玩法用自己的默认皮肤', den: 'Each game uses its own default', swatch: def?.swatch || [] }, ...SKINS];
  return (
    <>
      <button onClick={() => setOpen(true)} title={en ? 'Room skin' : '房间皮肤'}
        className="mn-skin-btn fixed z-[60] h-9 w-9 rounded-full flex items-center justify-center text-parchment/80 bg-[#0b0c0f]/75 backdrop-blur border border-[#d8c7a8]/15 hover:border-[#c9a96e]/50"
        style={{ top: 'max(10px, env(safe-area-inset-top))', left: 84 }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.9-.6-1.3-.6-2.1 0-.9.7-1.5 1.6-1.5H17a4 4 0 0 0 4-4C21 6.5 17 3 12 3z" /><circle cx="7.5" cy="11" r="1.2" /><circle cx="10.5" cy="7.5" r="1.2" /><circle cx="15" cy="7.5" r="1.2" /></svg>
      </button>
      {open && (
        <div className="fixed inset-0 z-[90] bg-black/60 flex items-end sm:items-center justify-center" onClick={() => setOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full sm:w-[420px] max-h-[80svh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#101114] border border-white/10 p-5" style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}>
            <div className="flex items-center justify-between mb-1">
              <div className="font-serif text-[18px] text-[#f2ead9]">{en ? 'Room skin' : '房间皮肤'}</div>
              <button onClick={() => setOpen(false)} className="w-8 h-8 rounded-full text-parchment/50">✕</button>
            </div>
            <p className="text-[12.5px] text-parchment/45 mb-4">{en ? 'Applies to every game room. More skins coming.' : '选一个会用到所有游戏房间。更多皮肤陆续上新。'}</p>
            <div className="space-y-2">
              {opts.map((o) => {
                const on = pick === o.id || (o.id === 'auto' && !SKINS.some((s) => s.id === pick));
                return (
                  <button key={o.id} onClick={() => { setSkinPick(o.id); }} className={`w-full flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left ${on ? 'border-[#c9a96e]/60 bg-[#c9a96e]/[0.08]' : 'border-white/10 hover:border-white/25'}`}>
                    <span className="shrink-0 w-12 h-12 rounded-lg overflow-hidden flex flex-col border border-white/10">{o.swatch.map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-[14.5px] text-[#efe6d2]">{en ? o.en : o.zh}</span>
                      <span className="block text-[12px] text-parchment/45 truncate">{en ? o.den : o.dzh}</span>
                    </span>
                    {on && <span className="text-[#c9a96e] text-[13px]">✓</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
