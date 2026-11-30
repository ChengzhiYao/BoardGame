'use client';
// 按住背景（不是面板/按钮的空白处）拖动 → 转动 3D 背景的视角。松手后停在那个角度。
// 手机上横向拖动转视角，竖向照常滚动页面（touch-action: pan-y）。
import { useCallback, useRef } from 'react';

const SKIP = 'a,button,input,textarea,select,label,[role="button"],[data-nodrag],.mn-fp,header,nav';

export function useOrbit(frame: React.MutableRefObject<HTMLIFrameElement | null>) {
  const ang = useRef({ yaw: 0, pitch: 0 });
  const moved = useRef(false);
  const send = () => { try { frame.current?.contentWindow?.postMessage({ type: 'orbit', yaw: ang.current.yaw, pitch: ang.current.pitch }, '*'); } catch {} };
  const onPointerDown = useCallback((e: React.PointerEvent, force = false) => {
    if (e.button !== 0) return;
    if (!force && (e.target as HTMLElement).closest(SKIP)) return;
    const sx = e.clientX, sy = e.clientY, a0 = { ...ang.current };
    const touch = e.pointerType !== 'mouse';
    moved.current = false;
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!moved.current && Math.hypot(dx, dy) < 6) return;
      if (!moved.current) { moved.current = true; document.body.style.userSelect = 'none'; document.body.style.cursor = 'grabbing'; }
      ang.current = {
        yaw: Math.max(-1.1, Math.min(1.1, a0.yaw + dx * (touch ? 0.006 : 0.004))),
        pitch: touch ? a0.pitch : Math.max(-0.4, Math.min(0.4, a0.pitch + dy * 0.003)),
      };
      send();
    };
    const up = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      document.body.style.userSelect = ''; document.body.style.cursor = '';
      if (moved.current) setTimeout(() => { moved.current = false; }, 0);
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return { onPointerDown, moved };
}
