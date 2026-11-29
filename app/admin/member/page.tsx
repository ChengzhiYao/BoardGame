'use client';
// 站长专用:按邮箱开会员。链接可以带 ?emails=a@x.com,b@y.com&days=90 预先填好。
import { useEffect, useState } from 'react';

export default function MemberAdmin() {
  const [emails, setEmails] = useState('');
  const [days, setDays] = useState(90);
  const [rows, setRows] = useState<any[] | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const list = () => emails.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);

  async function check(es = list()) {
    if (!es.length) return;
    const r = await fetch(`/api/admin/member?emails=${encodeURIComponent(es.join(','))}`, { cache: 'no-store' });
    const d = await r.json().catch(() => ({}));
    if (r.status === 403) { setMsg('需要用站长账号登录谜夜'); return; }
    setRows(d.users || []);
  }
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const e = q.get('emails') || ''; const dd = Number(q.get('days'));
    if (e) setEmails(e.split(',').join(', '));
    if (dd > 0) setDays(dd);
    if (e) check(e.split(','));
  }, []);

  async function grant() {
    setBusy(true); setMsg('');
    const r = await fetch('/api/admin/member', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ emails: list(), days }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setMsg(r.status === 403 ? '需要用站长账号登录谜夜' : (d.error || '失败')); return; }
    const bad = (d.results || []).filter((x: any) => !x.ok);
    setMsg(bad.length ? `有 ${bad.length} 个没开成:${bad.map((x: any) => `${x.email}(${x.reason === 'not_found' ? '还没注册' : x.reason})`).join('、')}` : (() => { const pre = (d.results || []).filter((x: any) => x.pre_created).map((x: any) => x.email); return pre.length ? `已开通(${pre.join('、')} 还没注册,已替他建好账号;他用这个邮箱登录就有会员)` : '已开通'; })());
    check();
  }

  const fmt = (s: string | null) => (s ? new Date(s).toLocaleDateString('zh-CN') : '无');
  return (
    <main className="min-h-screen bg-[#0e0f13] text-[#efe6d2] px-5 py-10">
      <div className="max-w-md mx-auto">
        <h1 className="text-xl font-semibold mb-1">开会员</h1>
        <p className="text-sm text-white/50 mb-6">按注册邮箱给玩家开或延长会员。已有会员的,在原到期日上往后加。</p>
        <label className="block text-sm mb-1">邮箱(多个用逗号隔开)</label>
        <textarea value={emails} onChange={(e) => setEmails(e.target.value)} rows={3} className="w-full rounded-lg bg-white/5 border border-white/10 p-3 text-sm mb-4" />
        <label className="block text-sm mb-1">天数</label>
        <input type="number" min={1} value={days} onChange={(e) => setDays(Number(e.target.value))} className="w-32 rounded-lg bg-white/5 border border-white/10 p-2 text-sm mb-6" />
        <div className="flex gap-3">
          <button onClick={() => check()} className="h-10 px-4 rounded-full border border-white/20 text-sm">查看现状</button>
          <button onClick={grant} disabled={busy || !list().length || !(days > 0)} className="h-10 px-5 rounded-full bg-[#c9a96e] text-[#1a140a] text-sm font-semibold disabled:opacity-40">{busy ? '…' : `开 ${days} 天会员`}</button>
        </div>
        {msg && <p className="mt-4 text-sm text-[#e6c76e]">{msg}</p>}
        {rows && (
          <ul className="mt-6 space-y-2 text-sm">
            {rows.map((r) => (
              <li key={r.email} className="flex justify-between border-b border-white/10 pb-2">
                <span>{r.email}</span>
                <span className="text-white/60">{!r.found ? '还没注册' : `会员到 ${fmt(r.member_until)}`}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
