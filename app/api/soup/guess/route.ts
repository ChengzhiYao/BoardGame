// 玩家揭晓答案 → 判定是否说中汤底核心；中了就通关并揭晓汤底。
import { NextResponse } from 'next/server';
import { sendRecap } from '@/lib/linger/companion';
import { recordDaily } from '@/lib/soup/daily';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';
import { callLLMJson } from '@/lib/llm';
import { buildSoupJudgePrompt } from '@/lib/soup/prompt';
import { langDirective } from '@/lib/i18n';

export const maxDuration = 60;

export async function POST(req: Request) {
  const supabase = createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const { roomId, guess } = await req.json().catch(() => ({} as any));
  if (!roomId || !guess?.trim()) return NextResponse.json({ error: '缺少参数' }, { status: 400 });

  const admin = createAdminClient();
  const { data: me } = await admin.from('players').select('id').eq('room_id', roomId).eq('user_id', user.id).maybeSingle();
  if (!me) return NextResponse.json({ error: '你不在这个房间' }, { status: 403 });

  const { data: puzzle } = await admin.from('soup_puzzles').select('*').eq('room_id', roomId).maybeSingle();
  if (!puzzle || puzzle.status !== 'playing') return NextResponse.json({ error: '当前没有进行中的谜题' }, { status: 409 });
  const { data: bot } = await admin.from('soup_bottoms').select('bottom').eq('puzzle_id', puzzle.id).maybeSingle();
  const { data: rm } = await admin.from('rooms').select('language').eq('id', roomId).maybeSingle();
  const lang = rm?.language || 'zh';

  await admin.from('messages').insert({ room_id: roomId, sender_type: 'player', sender_player_id: me.id, action_type: 'free', content: '【揭晓】' + guess.trim(), turn_no: 0, visibility: 'public' });

  try {
    const { data, usage } = await callLLMJson<any>({
      system: buildSoupJudgePrompt(puzzle.surface, bot?.bottom || '') + langDirective(lang),
      messages: [{ role: 'user', content: '玩家的猜测：' + guess.trim() }],
      tier: 'main', temperature: 0.2, maxTokens: 300,
    });
    await admin.from('api_usage').insert({ room_id: roomId, kind: 'llm_main', model: usage.model, prompt_tokens: usage.promptTokens, completion_tokens: usage.completionTokens, latency_ms: usage.latencyMs });

    // 兜底防剧透:没猜中时,点评里出现了不少汤底独有、汤面和玩家猜测里都没有的词 → 换成通用提示
    if (!data.solved && data.comment) { if (leaks(String(data.comment), bot?.bottom || '', puzzle.surface + ' ' + guess)) data.comment = lang === 'en' ? 'Part of it is on track, but the core cause-and-effect isn\'t there yet — keep asking.' : '方向有一部分对了，但核心的因果还没对上，再多问几个问题吧。'; }
    await admin.from('messages').insert({ room_id: roomId, sender_type: 'kp', turn_no: 0, content: (data.solved ? (lang === 'en' ? '✅ Correct!' : '✅ 答对了！') : (lang === 'en' ? '❌ Not quite.' : '❌ 还差一点。')) + (data.comment ? ' ' + data.comment : ''), payload: { type: 'soup_answer' } });

    if (data.solved) {
      await admin.from('soup_puzzles').update({ status: 'solved' }).eq('id', puzzle.id);
      try { if ((puzzle as any).lib_id) { const { data: l } = await admin.from('soup_library').select('solved').eq('id', (puzzle as any).lib_id).maybeSingle(); await admin.from('soup_library').update({ solved: (l?.solved || 0) + 1 }).eq('id', (puzzle as any).lib_id); } } catch {}
      await admin.from('rooms').update({ game_state: 'ended' }).eq('id', roomId);
      await admin.from('messages').insert({ room_id: roomId, sender_type: 'system', turn_no: 0, content: bot?.bottom || '', payload: { type: 'soup_reveal', audio: await libAudio(admin, (puzzle as any).lib_id) } });
      await recordDaily(admin, roomId, true);
      await sendRecap(admin, roomId, '对方(真人玩家)猜中了汤底:' + String(bot?.bottom || '').slice(0, 200));
    }
    return NextResponse.json({ ok: true, solved: !!data.solved });
  } catch (e: any) {
    return NextResponse.json({ error: '判定出错：' + e.message }, { status: 500 });
  }
}

async function libAudio(admin: any, libId?: string | null): Promise<string | undefined> {
  if (!libId) return undefined;
  const { data } = await admin.from('soup_library').select('bottom_audio').eq('id', libId).maybeSingle();
  return data?.bottom_audio || undefined;
}

// 点评里有几个词只在汤底出现(汤面和玩家猜测都没有)→ 算剧透
function leaks(comment: string, bottom: string, known: string): boolean {
  if (!bottom) return false;
  const zh = (t: string) => { const out = new Set<string>(); const s = t.replace(/[^\u4e00-\u9fff]/g, ' '); for (const w of s.split(/\s+/)) for (let i = 0; i + 1 < w.length; i++) out.add(w.slice(i, i + 2)); return out; };
  const en = (t: string) => new Set((t.toLowerCase().match(/[a-z]{5,}/g) || []));
  const k = new Set([...zh(known), ...en(known)]);
  const b = new Set([...zh(bottom), ...en(bottom)]);
  const fresh = [...zh(comment), ...en(comment)].filter((x) => b.has(x) && !k.has(x));
  return new Set(fresh).size >= 3;
}
