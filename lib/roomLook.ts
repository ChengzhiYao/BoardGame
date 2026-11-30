'use client';
// 房间里的"外观":皮肤(按玩法)+ 每个人在收藏里选的聊天气泡。RoomShell 进房时 load 一次,各个房间的消息组件用 useBubble 拿到气泡 class。
import { useEffect, useState } from 'react';
import { skinFor, parsePrefs, type SkinId, type SkinPrefs } from '@/lib/skins';

type Look = { me: string | null; byPlayer: Record<string, string>; skins: SkinPrefs };
let look: Look = { me: null, byPlayer: {}, skins: {} };
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
function useLook() { const [, f] = useState(0); useEffect(() => { const s = () => f((n) => n + 1); subs.add(s); return () => { subs.delete(s); }; }, []); return look; }

export async function loadRoomLook(roomId: string) {
  try { const loc = localStorage.getItem('mn_skins'); if (loc) { look = { ...look, skins: parsePrefs(loc) }; emit(); } } catch {}
  try {
    const r = await fetch('/api/room-look?roomId=' + encodeURIComponent(roomId)).then((x) => x.json());
    if (r?.ok) { look = { me: r.me || null, byPlayer: r.byPlayer || {}, skins: r.skins || {} }; emit(); try { localStorage.setItem('mn_skins', JSON.stringify(look.skins)); } catch {} }
  } catch {}
}
export function useSkin(mode: string): SkinId { return skinFor(mode, useLook().skins); }
// 消息气泡:mine=true 用我自己的;否则按发言玩家的 id 找
export function useBubble(playerId?: string | null, mine?: boolean): string | null { const l = useLook(); return (mine ? l.me : playerId ? l.byPlayer[playerId] : null) || null; }
// 有气泡就换成 "bb bb-<id>"(底色/边框/光效都由气泡决定),没有就用房间原来的样式
export const bubCls = (bub: string | null, fallback: string) => (bub ? `bb bb-${bub} text-[#f4efe4]` : fallback);
