// 图片生成适配器（OpenAI）。风格由调用方通过 lib/image/style 的 builder 注入，
// 保证头像与场景图共用同一套锁定风格。
import OpenAI from 'openai';

let _client: OpenAI | null = null;
function client() {
  if (!_client)
    _client = new OpenAI({ apiKey: process.env.IMAGE_API_KEY || process.env.OPENAI_API_KEY });
  return _client;
}

// prompt 应已由 buildScenePrompt / buildAvatarPrompt 套好统一风格。
// 不传 response_format（不同模型支持不一）：返回 b64 就解码，返回 url 就下载，通用。
// 多模型兜底：首选 IMAGE_MODEL，失败则退到 gpt-image-1 / dall-e-3，避免某个模型名无效就全军覆没。
export type ImageOpts = { quality?: 'low' | 'medium' | 'high'; jpeg?: number }; // jpeg = 压缩质量 0-100(越小压缩越狠)
export async function generateImage(prompt: string, opts: ImageOpts = {}): Promise<Buffer> {
  // 省钱默认：低画质 + JPEG 压缩（手机上看不出差别）；调用方要更高画质必须显式指定
  opts = { quality: 'low', jpeg: 62, ...opts };
  if (!(process.env.IMAGE_API_KEY || process.env.OPENAI_API_KEY)) {
    throw new Error('未配置 OPENAI_API_KEY（或 IMAGE_API_KEY），无法生成图片');
  }
  // OpenAI 在 2026-12-01 下线 gpt-image-1-mini。改用 gpt-image-2（low 档一张约 $0.006,和 mini 差不多）,
  // 不行再试同价的 gpt-image-2.5-flare;都失败就不画。不会退到更贵的档位。
  const models = Array.from(new Set([process.env.IMAGE_MODEL || 'gpt-image-2', 'gpt-image-2', 'gpt-image-2.5-flare']));
  let lastErr: any = null;
  for (const model of models) {
    try {
      const extra: any = {};
      // 只有 gpt-image 系列支持画质档位和 JPEG 压缩;dall-e-3 不传
      if (model.startsWith('gpt-image')) {
        if (opts.quality) extra.quality = opts.quality;
        if (typeof opts.jpeg === 'number') { extra.output_format = 'jpeg'; extra.output_compression = Math.max(0, Math.min(100, Math.round(opts.jpeg))); }
      }
      const res = await client().images.generate({ model, prompt, size: '1024x1024', n: 1, ...extra } as any);
      const d: any = res.data?.[0];
      if (d?.b64_json) return Buffer.from(d.b64_json, 'base64');
      if (d?.url) {
        const r = await fetch(d.url);
        if (!r.ok) throw new Error('下载生成图片失败');
        return Buffer.from(await r.arrayBuffer());
      }
      throw new Error('图片生成未返回数据');
    } catch (e: any) {
      lastErr = e;
    }
  }
  throw new Error(lastErr?.message || '图片生成失败');
}
