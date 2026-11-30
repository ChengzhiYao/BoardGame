'use client';
// 房间里的"外观":玩家选的皮肤 + 每个人在收藏里选的聊天气泡。RoomShell 进房时 load 一次,各个房间的消息组件用 useBubble 拿到气泡 class。
import { useEffect, useState } from 'react';
import { skinFor, type SkinId } from '@/lib/skins';

type Look = { me: string | null; byPlayer: Record<string, string>; skin: string | null };
let look: Look = { me: null, byPlayer: {}, skin: null };
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
function useLook() { const [, f] = useState(0); useEffect(() => { const s = () => f((n) => n + 1); subs.add(s); return () => { subs.delete(s); }; }, []); return look; }

export async function loadRoomLook(roomId: string) {
  try { const loc = localStorage.getItem('mn_skin'); if (loc) { look = { ...look, skin: loc }; emit(); } } catch {}
  try {
    const r = await fetch('/api/room-look?roomId=' + encodeURIComponent(roomId)).then((x) => x.json());
    if (r?.ok) { look = { me: r.me || null, byPlayer: r.byPlayer || {}, skin: r.skin ?? look.skin }; emit(); try { if (r.skin) localStorage.setItem('mn_skin', r.skin); } catch {} }
  } catch {}
}
export function useSkin(mode: string): SkinId | null { const l = useLook(); return skinFor(mode, l.skin === 'auto' ? null : l.skin); }
export function useSkinPick(): string { return useLook().skin || 'auto'; }
export async function setSkinPick(id: string) {
  look = { ...look, skin: id }; emit();
  try { localStorage.setItem('mn_skin', id); } catch {}
  try { await fetch('/api/me/skin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ skin: id }) }); } catch {}
}
// 消息气泡:mine=true 用我自己的;否则按发言玩家的 id 找
export function useBubble(playerId?: string | null, mine?: boolean): string | null { const l = useLook(); return (mine ? l.me : playerId ? l.byPlayer[playerId] : null) || null; }
// 有气泡就换成 "bb bb-<id>"(底色/边框/光效都由气泡决定),没有就用房间原来的样式
export const bubCls = (bub: string | null, fallback: string) => (bub ? `bb bb-${bub} text-[#f4efe4]` : fallback);
