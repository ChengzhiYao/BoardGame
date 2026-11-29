// 站长专用:用最便宜的生图模型(gpt-image-1-mini)画贴纸原图,一次一张拼图,存到 R2 的 stickers-src/<组>/<张>.png。
// 每组 3 张:前两张各 3×3 = 9 个,第三张 2 个。第 2、3 张拿第 1 张当参考图去画,保证同一组画风一致。
// 画好后由开发者下载、切图、配字,放进 public/stickers/(这个接口不直接上线贴纸)。
import { NextResponse } from 'next/server';
import OpenAI, { toFile } from 'openai';
import { createServerClient } from '@/lib/supabase/server';
import { r2, r2On } from '@/lib/store';
import { STICKER_GROUPS, STICKER_BASE_STYLE } from '@/lib/stickers';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const ADMIN = (process.env.ADMIN_EMAIL || 'yxhzdm@gmail.com').toLowerCase();
const SHEETS = [[0, 9], [9, 18], [18, 20]];

export async function POST(req: Request) {
  const { data: { user } } = await createServerClient().auth.getUser();
  if (!user?.email || user.email.toLowerCase() !== ADMIN) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  if (!r2On()) return NextResponse.json({ error: 'R2 not configured' }, { status: 500 });
  const body = await req.json().catch(() => ({} as any));
  const g = STICKER_GROUPS.find((x) => x.id === body.group); const sheet = Number(body.sheet);
  if (!g || !(sheet >= 0 && sheet < SHEETS.length)) return NextResponse.json({ error: 'bad request' }, { status: 400 });
  const [a, b] = SHEETS[sheet]; const poses = g.items.slice(a, b);
  const grid = poses.length === 9 ? 'a 3x3 grid of 9 separate stickers, three rows of three' : 'two separate stickers side by side, left and right';
  const list = poses.map((p, i) => `${i + 1}) ${p.pose}`).join('; ');
  const prompt = `Sticker sheet on a fully transparent background: ${grid}, evenly spaced with wide empty gaps, each sticker fully inside its own cell and never touching another or the image edge. Each sticker has a clean white die-cut outline. Style: ${STICKER_BASE_STYLE}. Character: ${g.style}. Keep the character's design, proportions, colors and line weight identical in every sticker. Poses, in reading order (left to right, top to bottom): ${list}.`;
  const key = process.env.IMAGE_API_KEY || process.env.OPENAI_API_KEY;
  if (!key) return NextResponse.json({ error: 'no image key' }, { status: 500 });
  const client = new OpenAI({ apiKey: key });
  const size = poses.length === 9 ? '1024x1024' : '1536x1024';
  try {
    let res: any;
    const ref = sheet > 0 ? await r2('GET', `stickers-src/${g.id}/0.png`) : null;
    if (ref && ref.ok) {
      const buf = Buffer.from(await ref.arrayBuffer());
      res = await client.images.edit({ model: 'gpt-image-1-mini', image: await toFile(buf, 'ref.png', { type: 'image/png' }), prompt: `Use the attached sticker sheet only as the style and character reference (same character, same drawing style, same colors). Draw a NEW sheet. ${prompt}`, size, quality: 'medium', background: 'transparent', output_format: 'png' } as any);
    } else {
      res = await client.images.generate({ model: 'gpt-image-1-mini', prompt, size, quality: 'medium', background: 'transparent', output_format: 'png', n: 1 } as any);
    }
    const d = res?.data?.[0];
    const png = d?.b64_json ? Buffer.from(d.b64_json, 'base64') : d?.url ? Buffer.from(await (await fetch(d.url)).arrayBuffer()) : null;
    if (!png) return NextResponse.json({ error: 'no image returned' }, { status: 500 });
    const k = `stickers-src/${g.id}/${sheet}.png`;
    const up = await r2('PUT', k, png, 'image/png');
    if (!up.ok) return NextResponse.json({ error: 'upload failed ' + up.status }, { status: 500 });
    return NextResponse.json({ ok: true, url: `${String(process.env.R2_PUBLIC_URL || '').trim().replace(/\/+$/, '')}/${k}?t=${Date.now()}` });
  } catch (e: any) { return NextResponse.json({ error: e?.message || 'failed' }, { status: 500 }); }
}
