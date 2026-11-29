'use client';
// 站长专用:画贴纸高清原图。第 1 步每组一张角色参考图;第 2 步 60 张一张一张画(同时 3 张)。
// 链接带 ?redo=nyx/3,boo/7 会自动只重画这几张。画完告诉 Claude,它会加描边配字上线。
import { useEffect, useRef, useState } from 'react';
import { STICKER_GROUPS } from '@/lib/stickers';

type St = { state: string; url?: string; err?: string };
const ALL = STICKER_GROUPS.flatMap((g) => g.items.map((it, i) => ({ k: `${g.id}/${i}`, group: g.id, i, cap: it.zh })));

export default function StickerAdmin() {
  const [st, setSt] = useState<Record<string, St>>({});
  const [busy, setBusy] = useState(false);
  const started = useRef(false);
  const set = (k: string, v: St) => setSt((s) => ({ ...s, [k]: v }));
  async function call(k: string, body: any) {
    set(k, { state: '画画中…' });
    try {
      const r = await fetch('/api/admin/stickers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({}));
      set(k, r.ok ? { state: '完成', url: d.url } : { state: '失败', err: d.error || String(r.status) });
      return r.ok;
    } catch (e: any) { set(k, { state: '失败', err: e?.message }); return false; }
  }
  async function pool(jobs: (() => Promise<any>)[], n = 3) { let at = 0; await Promise.all(Array.from({ length: n }, async () => { while (at < jobs.length) { const j = jobs[at++]; await j(); } })); }
  async function refs() { setBusy(true); await pool(STICKER_GROUPS.map((g) => () => call(`${g.id}/ref`, { group: g.id, mode: 'ref' }))); setBusy(false); }
  async function all(only?: string[]) {
    setBusy(true);
    const list = ALL.filter((x) => !only || only.includes(x.k));
    let todo = list;
    for (let t = 0; t < 2 && todo.length; t++) { // 失败的自动再试一次
      const failed: typeof list = [];
      await pool(todo.map((x) => async () => { if (!(await call(x.k, { group: x.group, i: x.i }))) failed.push(x); }));
      todo = failed;
    }
    setBusy(false);
  }
  useEffect(() => {
    if (started.current) return; started.current = true;
    const r = new URLSearchParams(location.search).get('redo');
    if (r) all(r.split(',').map((x) => x.trim()).filter(Boolean));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const Tile = ({ k, label }: { k: string; label: string }) => { const s = st[k]; return (
    <div className="rounded-xl border border-white/10 p-1.5 bg-white/[0.03]">
      <div className="text-[11px] flex justify-between gap-1"><span className="truncate">{label}</span><span className="text-parchment/50 shrink-0">{s?.state || ''}</span></div>
      {s?.url && /* eslint-disable-next-line @next/next/no-img-element */ <img src={s.url} alt="" className="mt-1 w-full aspect-square object-contain rounded-lg bg-[#2a2b33]" />}
      {s?.err && <div className="text-[10px] text-red-400 mt-1 break-words">{s.err}</div>}
      {!busy && s && <button onClick={() => (k.endsWith('/ref') ? call(k, { group: k.split('/')[0], mode: 'ref' }) : all([k]))} className="mt-1 text-[11px] underline text-parchment/60">重画</button>}
    </div>); };
  return (
    <main className="min-h-screen bg-[#0d0e12] text-parchment p-4 max-w-5xl mx-auto">
      <h1 className="font-serif text-xl mb-1">贴纸高清重画</h1>
      <p className="text-sm text-parchment/60 mb-3">先点第 1 步(3 张参考图,约 1 分钟),看着没问题再点第 2 步(60 张,同时画 3 张,大约 15 分钟,别关页面)。画完告诉 Claude。</p>
      <div className="flex gap-2 flex-wrap">
        <button disabled={busy} onClick={refs} className="px-4 py-2 rounded-xl bg-white/10 border border-white/20 disabled:opacity-50">第 1 步:画角色参考图</button>
        <button disabled={busy} onClick={() => all()} className="px-4 py-2 rounded-xl bg-[#7d1d1d] border border-[#a83232] disabled:opacity-50">{busy ? '正在画…别关页面' : '第 2 步:画全部 60 张'}</button>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 max-w-md">{STICKER_GROUPS.map((g) => <Tile key={g.id} k={`${g.id}/ref`} label={`${g.zh} · 参考图`} />)}</div>
      <div className="mt-4 grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-6 gap-2">{ALL.map((x) => <Tile key={x.k} k={x.k} label={`${x.k} ${x.cap}`} />)}</div>
    </main>
  );
}
