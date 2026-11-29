// 站长专用:画贴纸原图(最便宜的 gpt-image-1-mini,高画质档),存到 R2 的 stickers-hd/<组>/…png,开发者再加描边配字放进仓库。
// 做法:每组先画一张「角色参考图」(正面、表情平静、五官严格对称),之后每个贴纸单独一张 1024 图,都拿参考图当样子去画,
// 这样同一组的眼睛大小、高光位置、配色都一致(以前 9 个挤在一张图里,每个只有 300 像素,细节会糊、会走样)。
import { NextResponse } from 'next/server';
import OpenAI, { toFile } from 'openai';
import { createServerClient } from '@/lib/supabase/server';
import { r2, r2On } from '@/lib/store';
import { STICKER_GROUPS, STICKER_BASE_STYLE } from '@/lib/stickers';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const ADMIN = (process.env.ADMIN_EMAIL || 'yxhzdm@gmail.com').toLowerCase();
const pub = () => String(process.env.R2_PUBLIC_URL || '').trim().split(/\s+/)[0].replace(/\/+$/, '');

export async function POST(req: Request) {
  const { data: { user } } = await createServerClient().auth.getUser();
  if (!user?.email || user.email.toLowerCase() !== ADMIN) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  if (!r2On()) return NextResponse.json({ error: 'R2 not configured' }, { status: 500 });
  const body = await req.json().catch(() => ({} as any));
  const g = STICKER_GROUPS.find((x) => x.id === body.group);
  if (!g) return NextResponse.json({ error: 'bad group' }, { status: 400 });
  const key = process.env.IMAGE_API_KEY || process.env.OPENAI_API_KEY;
  if (!key) return NextResponse.json({ error: 'no image key' }, { status: 500 });
  const client = new OpenAI({ apiKey: key });
  // 不用模型自带的透明背景:它会把白色的地方(小幽灵的身体、眼睛高光)也一起挖空。
  // 改成纯洋红底(三个角色都没有这个颜色),开发者再从四边把洋红抠掉。
  const opts = { model: 'gpt-image-1-mini', size: '1024x1024', quality: 'high', background: 'opaque', output_format: 'png' };
  const BG = ' BACKGROUND: one flat solid pure magenta color #FF00FF filling the whole canvas edge to edge, no gradient, no pattern, no shadow, no floor.';
  try {
    let res: any; let k: string;
    if (body.mode === 'ref') {
      k = `stickers-hd/${g.id}/ref.png`;
      res = await client.images.generate({ ...opts, n: 1, prompt: `${STICKER_BASE_STYLE} ${g.style} Pose: CHARACTER REFERENCE — standing or sitting facing the viewer straight on, neutral friendly expression with a small closed-mouth smile, arms relaxed, perfectly symmetric.${BG}` } as any);
    } else {
      const i = Number(body.i); const it = g.items[i];
      if (!it) return NextResponse.json({ error: 'bad index' }, { status: 400 });
      k = `stickers-hd/${g.id}/${i}.png`;
      const ref = await r2('GET', `stickers-hd/${g.id}/ref.png`);
      if (!ref.ok) return NextResponse.json({ error: 'no reference image yet — make the reference first' }, { status: 400 });
      const buf = Buffer.from(await ref.arrayBuffer());
      res = await client.images.edit({ ...opts, image: await toFile(buf, 'ref.png', { type: 'image/png' }),
        prompt: `The attached image is the official character reference. Draw the SAME character with exactly the same design, proportions, colors, outline weight, eye shape, eye size and highlight position — only the pose and expression change. ${STICKER_BASE_STYLE} ${g.style} Pose and expression: ${it.pose}.${BG}` } as any);
    }
    const d = res?.data?.[0];
    const png = d?.b64_json ? Buffer.from(d.b64_json, 'base64') : d?.url ? Buffer.from(await (await fetch(d.url)).arrayBuffer()) : null;
    if (!png) return NextResponse.json({ error: 'no image returned' }, { status: 500 });
    const up = await r2('PUT', k, png, 'image/png');
    if (!up.ok) return NextResponse.json({ error: 'upload failed ' + up.status }, { status: 500 });
    return NextResponse.json({ ok: true, url: `${pub()}/${k}?t=${Date.now()}` });
  } catch (e: any) { return NextResponse.json({ error: e?.message || 'failed' }, { status: 500 }); }
}
