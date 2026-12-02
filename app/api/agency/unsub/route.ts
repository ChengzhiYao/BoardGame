// 退订侦探社提醒邮件
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { unsubToken } from '@/lib/agency/mailtoken';
export const dynamic = 'force-dynamic';

async function handle(req: Request) {
  const u = new URL(req.url); const id = u.searchParams.get('u') || ''; const t = u.searchParams.get('t') || '';
  if (!/^[0-9a-f-]{36}$/.test(id) || t !== unsubToken(id)) return new NextResponse('Invalid link', { status: 400 });
  await createAdminClient().from('agencies').update({ no_mail: true }).eq('user_id', id);
  return new NextResponse('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="background:#0c0d10;color:#e8e0d0;font-family:sans-serif;text-align:center;padding:60px 20px"><p>已退订侦探社提醒邮件。</p><p style="opacity:.6">You have unsubscribed from agency reminders.</p><p><a style="color:#c9a96e" href="https://www.mystnight.com/agency">回到侦探社 · Back to the agency</a></p></body>', { headers: { 'content-type': 'text/html; charset=utf-8' } });
}
export const GET = handle;
export const POST = handle; // 邮箱客户端一键退订（List-Unsubscribe-Post）
