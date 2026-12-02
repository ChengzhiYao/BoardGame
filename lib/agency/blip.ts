'use client';
// 侦探的语气音：拉一次片段表，点到谁就随机放他那个声音的一段
let clips: Record<string, string[]> | null = null; let loading: Promise<void> | null = null;
export function loadBlips() { if (clips || loading) return loading; loading = fetch('/api/agency/voices').then((r) => r.json()).then((j) => { clips = j.clips || {}; }).catch(() => { clips = {}; }); return loading; }
let cur: HTMLAudioElement | null = null;
export async function blip(voice?: string) {
  if (!voice) return; await loadBlips();
  const xs = clips?.[voice]; if (!xs?.length) return;
  try { cur?.pause(); cur = new Audio(xs[Math.floor(Math.random() * xs.length)]); cur.volume = 0.85; await cur.play(); } catch {}
}
