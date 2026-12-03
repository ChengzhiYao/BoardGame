// 侦探社提醒邮件（每小时跑一次）：玩家离开后有案子办完了，发一封「结案报告到了」。
// 只发给：有真实邮箱、没退订、离开时案子还没办完、最近 14 天来过、过去 20 小时没收过这封的人。每次最多 40 封。
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { sendMail } from '@/lib/mail';
import { unsubUrl } from '@/lib/agency/mailtoken';
import { bossWaiting } from '@/lib/agency/trail';
import { etWeek } from '@/lib/agency/engine';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const esc = (s: string) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c]);

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get('authorization') !== `Bearer ${secret}`) return NextResponse.json({ ok: false }, { status: 401 });
  const admin = createAdminClient();
  const now = Date.now();
  const { data: rows, error } = await admin.from('agencies').select('user_id, state, next_done, seen_at, mailed_at')
    .lte('next_done', new Date(now).toISOString()).gte('seen_at', new Date(now - 14 * 86400e3).toISOString())
    .or(`mailed_at.is.null,mailed_at.lt.${new Date(now - 20 * 3600e3).toISOString()}`).eq('no_mail', false).limit(40);
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  let sent = 0, skipped = 0;
  for (const r of rows || []) {
    // 离开的时候案子还没办完才算（在页面上看着办完的不提醒）
    if (!r.seen_at || new Date(r.seen_at).getTime() >= new Date(r.next_done).getTime()) { skipped++; await admin.from('agencies').update({ next_done: null }).eq('user_id', r.user_id); continue; }
    const { data: u } = await admin.auth.admin.getUserById(r.user_id);
    const email = u?.user?.email; if (!email || u?.user?.is_anonymous) { skipped++; await admin.from('agencies').update({ next_done: null }).eq('user_id', r.user_id); continue; }
    const A: any = r.state || {}; const en = !!A.en;
    const done = (A.active || []).filter((c: any) => (c.end || 0) <= now);
    const names = (A.dets || []).filter((d: any) => done.some((c: any) => (c.team || []).includes(d.id))).map((d: any) => d.name).slice(0, 3);
    const titles = done.map((c: any) => (en ? c.titleEn : c.title)).slice(0, 3);
    const boss = bossWaiting(A, etWeek(now), now);
    if (!titles.length && !boss) { skipped++; await admin.from('agencies').update({ next_done: null }).eq('user_id', r.user_id); continue; }
    const bossLine = boss ? (en ? `On the Case Trail, your detectives fought their way to Stage ${boss.n}. The ${boss.en} is blocking the road — they're waiting for you to give the order.` : `悬案长廊上，侦探们一路破到了第 ${boss.n} 关，${boss.zh}拦在路上，就等你下令挑战。`) : '';
    const subject = titles.length ? (en ? `Case closed: ${titles[0]}` : `结案报告：${titles[0]}`) : (en ? `Boss at Stage ${boss!.n}: the ${boss!.en} is waiting` : `第 ${boss!.n} 关 Boss：${boss!.zh}在等你`);
    const lead = titles.length ? (en ? `${names.join(', ') || 'Your detectives'} came back while you were away.` : `你不在的时候，${names.join('、') || '你的侦探'}办完案子回来了。`) : bossLine;
    const unsub = unsubUrl(r.user_id);
    const html = `<div style="background:#0c0d10;padding:28px 20px;font-family:-apple-system,'PingFang SC',sans-serif;color:#e8e0d0"><div style="max-width:440px;margin:0 auto">
<div style="font-size:11px;letter-spacing:.2em;color:#c9a96e">${en ? 'FOG HARBOR · 1920' : '雾港 · 1920'}</div>
<div style="font-size:20px;margin:6px 0 14px;font-family:Georgia,serif">${esc(A.name || (en ? 'Your agency' : '你的侦探社'))}</div>
<p style="font-size:14px;line-height:1.7;margin:0 0 10px">${esc(lead)}</p>
<ul style="font-size:14px;line-height:1.8;padding-left:18px;margin:0 0 18px">${titles.map((t: string) => `<li>${esc(t)}</li>`).join('')}</ul>
${titles.length && bossLine ? `<p style="font-size:14px;line-height:1.7;margin:0 0 14px">${esc(bossLine)}</p>` : ''}
<p style="font-size:13px;color:#a8a090;margin:0 0 18px">${!titles.length ? (en ? 'It takes about 15 seconds. Win and they keep pushing up the trail.' : '一场大约 15 秒，赢了侦探们接着往前破。') : en ? 'The report is on your desk — open it to see whether they cracked it, collect the pay, and send them out again.' : '报告在桌上了：成没成、赏金多少，打开就知道。顺手再派他们出去一趟。'}</p>
<a href="https://www.mystnight.com/agency" style="display:inline-block;background:#c9a96e;color:#14120e;text-decoration:none;padding:11px 22px;border-radius:999px;font-size:14px;font-weight:600">${titles.length ? (en ? 'Read the report' : '看结案报告') : (en ? 'Challenge the boss' : '去挑战 Boss')}</a>
<p style="font-size:11px;color:#6f6a60;margin-top:26px">${en ? 'At most one of these a day.' : '这类提醒每天最多一封。'} <a href="${unsub}" style="color:#8a8478">${en ? 'Unsubscribe' : '不再提醒'}</a></p></div></div>`;
    const text = `${lead}${titles.length && bossLine ? '\n' + bossLine : ''}\n${titles.map((t: string) => '· ' + t).join('\n')}\n\nhttps://www.mystnight.com/agency\n\n${en ? 'Unsubscribe' : '不再提醒'}: ${unsub}`;
    const res = await sendMail({ to: email, subject, html, text, headers: { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } });
    if (res.ok) { sent++; await admin.from('agencies').update({ mailed_at: new Date().toISOString(), next_done: null }).eq('user_id', r.user_id); }
    else console.warn('[agency notify]', res.provider, res.status, res.detail);
  }
  return NextResponse.json({ ok: true, sent, skipped });
}
