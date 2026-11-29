// 当前账号的开房额度状态（给收费页 / 落地页用）。走 getEntitlement，确保一次性免费额度在登录看首页时就发放。
import { myStickers } from '@/lib/stickerAccess';
import { getBubble } from '@/lib/bubbleStore';
import { NextResponse } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';
import { getEntitlement } from '@/lib/billing/entitlement';
import { clientIp } from '@/lib/net';

export async function GET(req: Request) {
  const supabase = createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous || !user.email) {
    return NextResponse.json({ loggedIn: false });
  }
  const admin = createAdminClient();
  const ent = await getEntitlement(admin, user, clientIp(req));
  // 顺便记录最近在线 + 城市（Vercel geo header），不依赖前端 JS 版本
  try {
    const dec = (h: string) => { const v = req.headers.get(h) || ''; try { return decodeURIComponent(v); } catch { return v; } };
    const city = dec('x-vercel-ip-city');
    const region = (req.headers.get('x-vercel-ip-country-region') || '').toUpperCase();
    const country = (req.headers.get('x-vercel-ip-country') || '').toUpperCase();
    const patch: any = { last_seen: new Date().toISOString() };
    if (city) patch.city = city;
    if (region) patch.region = region;
    if (country) patch.country = country;
    admin.from('users').update(patch).eq('id', user.id).then(() => {}, () => {});
  } catch { admin.from('users').update({ last_seen: new Date().toISOString() }).eq('id', user.id).then(() => {}, () => {}); }
  // 推广链接:新用户登录后记到推广人名下(cookie 由 /api/ref/hit 写)
  try { const { cookies } = await import('next/headers'); const rc = cookies().get('mn_ref')?.value; if (rc) { const { claimReferral } = await import('@/lib/referral'); await claimReferral(admin, user, rc); } } catch {}
  const { data: prof } = await admin.from('users').select('display_name, bio, avatar_url, frame').eq('id', user.id).maybeSingle();
  // 首次用 Google 登录：没有头像/昵称时，用 Google 账号的头像与名字作默认（之后自己上传/改名会覆盖，这里只在为空时填）
  let displayName = prof?.display_name || null;
  let avatarUrl = prof?.avatar_url || null;
  try {
    const meta: any = (user as any).user_metadata || {};
    const gpic = meta.avatar_url || meta.picture || '';
    const gname = meta.full_name || meta.name || '';
    const up: any = {};
    if (!avatarUrl && gpic) { up.avatar_url = gpic; avatarUrl = gpic; }
    if (!displayName && gname) { up.display_name = String(gname).slice(0, 40); displayName = up.display_name; }
    if (Object.keys(up).length) admin.from('users').update(up).eq('id', user.id).then(() => {}, () => {});
  } catch {}
  return NextResponse.json({ loggedIn: true, userId: user.id, email: ent.email, whitelisted: ent.whitelisted, member: ent.member, credits: ent.credits, freeSecondsUsed: ent.freeSecondsUsed, freeSecondsLimit: ent.freeSecondsLimit, memberPremiumUsed: ent.memberPremiumUsed, memberPremiumLimit: ent.memberPremiumLimit, partyUntil: ent.partyUntil, customCredits: (await admin.from('profiles').select('custom_credits').eq('user_id', user.id).maybeSingle()).data?.custom_credits || 0, displayName, bio: prof?.bio || null, avatarUrl, frame: (prof as any)?.frame || null, bubble: await getBubble(admin, user.id), stickers: await myStickers(admin, user.id, user.email) });
}
