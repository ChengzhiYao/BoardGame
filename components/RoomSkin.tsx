'use client';
// 进房时套上皮肤(html[data-room-skin]),顺便拉一次房间里每个人的聊天气泡。换皮肤在收藏页(/me)。
import { useEffect } from 'react';
import { loadRoomLook, useSkin } from '@/lib/roomLook';

export default function RoomSkin({ roomId, mode }: { roomId: string; mode: string }) {
  const skin = useSkin(mode);
  useEffect(() => { loadRoomLook(roomId); }, [roomId]);
  useEffect(() => {
    const el = document.documentElement; el.setAttribute('data-room-skin', skin);
    return () => el.removeAttribute('data-room-skin');
  }, [skin]);
  return null;
}
