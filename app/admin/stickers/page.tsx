'use client';
// 站长专用:一键用便宜的生图模型画 3 组贴纸原图(共 9 张拼图,约 $0.1),画完开发者切图上线。
import { useState } from 'react';
import { STICKER_GROUPS } from '@/lib/stickers';

const JOBS = STICKER_GROUPS.flatMap((g) => [0, 1, 2].map((s) => ({ group: g.id, name: g.zh, sheet: s })));

export default function StickerAdmin() {
  const [st, setSt] = useState<Record<string, { state: string; url?: string; err?: string }>>({});
  const [busy, setBusy] = useState(false);
  async function run(only?: string) {
    setBusy(true);
    for (const j of JOBS) {
      const k = `${j.group}/${j.sheet}`; if (only && only !== k) continue;
      setSt((s) => ({ ...s, [k]: { state: '生成中…' } }));
      try {
        const r = await fetch('/api/admin/stickers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ group: j.group, sheet: j.sheet }) });
        const d = await r.json();
        setSt((s) => ({ ...s, [k]: r.ok ? { state: '完成', url: d.url } : { state: '失败', err: d.error || String(r.status) } }));
      } catch (e: any) { setSt((s) => ({ ...s, [k]: { state: '失败', err: e?.message } })); }
    }
    setBusy(false);
  }
  return (
    <main className="min-h-screen bg-[#0d0e12] text-parchment p-4 max-w-3xl mx-auto">
      <h1 className="font-serif text-xl mb-1">贴纸生成</h1>
      <p className="text-sm text-parchment/60 mb-3">3 组 × 3 张拼图,每张大约半分钟。画完告诉 Claude,它会切图、配字、上线。</p>
      <button disabled={busy} onClick={() => run()} className="px-4 py-2 rounded-xl bg-[#7d1d1d] border border-[#a83232] disabled:opacity-50">{busy ? '正在画…别关页面' : '开始生成全部'}</button>
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        {JOBS.map((j) => { const k = `${j.group}/${j.sheet}`; const s = st[k]; return (
          <div key={k} className="rounded-xl border border-white/10 p-2 bg-white/[0.03]">
            <div className="text-xs flex justify-between"><span>{j.name} · 第 {j.sheet + 1} 张</span><span className="text-parchment/50">{s?.state || '未开始'}</span></div>
            {s?.url && /* eslint-disable-next-line @next/next/no-img-element */ <img src={s.url} alt="" className="mt-2 w-full rounded-lg bg-[repeating-conic-gradient(#333_0_25%,#222_0_50%)] bg-[length:16px_16px]" />}
            {s?.err && <div className="text-xs text-red-400 mt-1 break-words">{s.err}</div>}
            {s && s.state !== '生成中…' && !busy && <button onClick={() => run(k)} className="mt-1 text-xs underline text-parchment/60">重画这张</button>}
          </div>); })}
      </div>
    </main>
  );
}
