'use client';
// 电脑版：「下载电脑版」把谜夜装成独立应用（独立窗口、没有地址栏和标签页，开机可从程序坞/开始菜单打开）。
// Chrome / Edge 直接弹系统安装框；Mac Safari 用「添加到程序坞」；其他浏览器给出做法。
// 已经在应用里打开时，换成「全屏」按钮。
import { useEffect, useState } from 'react';

export default function DesktopApp({ en, right }: { en: boolean; right: number }) {
  const [mode, setMode] = useState<'install' | 'app' | null>(null);
  const [full, setFull] = useState(false);
  const [help, setHelp] = useState<null | 'safari' | 'other'>(null);
  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: minimal-ui)').matches;
    setMode(standalone ? 'app' : 'install');
    const f = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', f);
    const inst = () => setMode('app');
    window.addEventListener('appinstalled', inst);
    return () => { document.removeEventListener('fullscreenchange', f); window.removeEventListener('appinstalled', inst); };
  }, []);
  if (!mode) return null;

  const click = async () => {
    if (mode === 'app') {
      try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch {}
      return;
    }
    const bip = (window as any).__mnBIP;
    if (bip) { try { await bip.prompt(); const r = await bip.userChoice; if (r?.outcome === 'accepted') (window as any).__mnBIP = null; } catch {} return; }
    const ua = navigator.userAgent;
    setHelp(/Safari/.test(ua) && !/Chrome|Chromium|Edg\//.test(ua) ? 'safari' : 'other');
  };

  const label = mode === 'app' ? (full ? (en ? 'Exit full screen' : '退出全屏') : (en ? 'Full screen' : '全屏')) : (en ? 'Get the desktop app' : '下载电脑版');
  return (
    <>
      <button onClick={click} className="fixed z-30 flex items-center gap-2 h-9 pl-3 pr-3.5 rounded-full bg-black/35 backdrop-blur-md border border-white/15 text-[12px] tracking-[.08em] text-parchment/80 hover:text-parchment" style={{ right, bottom: 'calc(env(safe-area-inset-bottom) + 18px)' }}>
        {mode === 'app'
          ? <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
          : <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4M12 7v5M9.5 9.5 12 12l2.5-2.5" /></svg>}
        {label}
      </button>
      {help && (
        <div className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setHelp(null)}>
          <div className="max-w-sm w-full rounded-2xl bg-[#0f1013]/95 border border-[#d8c7a8]/15 p-6 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="font-serif text-lg text-[#efe6d2]">{en ? 'Install MystNight on this computer' : '把谜夜装到电脑上'}</div>
            {help === 'safari'
              ? <p className="text-[14px] leading-relaxed text-parchment/70">{en ? 'In Safari’s menu bar choose File → Add to Dock, then click Add. MystNight opens in its own window from your Dock.' : '在 Safari 顶部菜单选「文件 → 添加到程序坞」，再点「添加」。以后从程序坞点开，谜夜就是一个独立窗口。'}</p>
              : <p className="text-[14px] leading-relaxed text-parchment/70">{en ? 'Open mystnight.com in Chrome or Edge, then click the install icon at the right end of the address bar (or menu → Install MystNight).' : '用 Chrome 或 Edge 打开 mystnight.com，点地址栏最右边的「安装」图标（或右上角菜单 →「安装谜夜」）。'}</p>}
            <button onClick={() => setHelp(null)} className="w-full py-2.5 rounded-xl border border-[#d8c7a8]/20 text-parchment/80 text-sm">{en ? 'Got it' : '知道了'}</button>
          </div>
        </div>
      )}
    </>
  );
}
