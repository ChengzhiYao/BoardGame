// 侦探社 · 新侦探的人设：招募那一刻按「他从哪一局来」调一次模型生成，之后不再改。
import { callLLMJson } from '@/lib/llm';
import { roomContext } from './credits';
import type { Det } from './engine';
import { SCHOOLS } from './data';

const ROLE: Record<string, [string, string]> = {
  soup: ['从这碗海龟汤的故事里走出来的人：可以是汤里的某个人物、目击者、幸存者，或者当年经手这件事的人。性格古怪、冷静，擅长「看起来不可能」的案子。', 'someone who stepped out of this lateral-thinking puzzle’s story: a character in it, a witness, a survivor, or whoever handled the case back then. Odd, calm, good at "impossible" cases.'],
  jbs: ['来自这场剧本杀：可以是剧本里的某个角色，或者被玩家揪出来、后来改过自新当了线人的凶手。偏刑侦，懂动机、会审讯、看人准。', 'from this murder mystery: one of its characters, or the culprit the player caught who later turned informant. A homicide type — reads motives, interrogates, sizes people up.'],
  botc: ['来自这局血染钟楼的小镇：熬过了恶魔之夜的镇民、守夜人或猎人。胆大手快，擅长追捕、潜入、动手。', 'from this Bloodbound village: a townsfolk, watchman or hunter who survived the demon’s nights. Bold and quick — good at chases, break-ins and fights.'],
  coc: ['这次克苏鲁调查里见过「那个东西」的幸存者，带着后遗症（某种恐惧、理智上的裂缝、奇怪的习惯）。专接灵异、失踪、邪教的案子。', 'a survivor of this Call of Cthulhu investigation who saw "the thing", carrying scars (a phobia, a crack in their sanity, an odd habit). Takes occult, disappearance and cult cases.'],
  dnd: ['这次冒险里的同伴或被救下的人，后来流落到 1920 年代的雾港。擅长追捕、潜入、动手。', 'a companion or rescued NPC from this adventure who later washed up in 1920s Fog Harbor. Good at chases, break-ins and fights.'],
};

export async function makePersona(admin: any, userId: string, d: Det, en: boolean): Promise<void> {
  const mode = d.origin?.mode || 'soup';
  const ctx = await roomContext(admin, userId, mode, d.origin?.room || '');
  const useEn = en || ctx.lang === 'en';
  const S = SCHOOLS[d.school];
  try {
    const { data } = await callLLMJson<any>({
      tier: 'aux', temperature: 0.9, maxTokens: 900, retry: true,
      system: useEn
        ? `You create a detective for a 1920s detective-agency game. The detective comes from a game the player just finished. They are ${ROLE[mode]?.[1]} Ground the backstory in the actual events below (names, places, what happened), but don't spoil the twist outright. Keep it to the game's own original characters — no real people, no famous fictional characters. Return JSON: {"name": short name, "bio": 2 sentences, under 60 words, how they came from that story to the agency, "quirk": one odd habit or scar, under 15 words, "line": their catchphrase, under 12 words, "look": {"sex": "m"|"f", "age": "young"|"mid"|"old", "hat": "fedora"|"cap"|"bowler"|"cloche"|"beret"|"none", "glasses": "none"|"round"|"monocle", "beard": "none"|"mustache"|"full"|"goatee"|"stubble", "hair": "black"|"brown"|"chestnut"|"blond"|"red"|"gray"|"white", "outfit": "trench"|"suit"|"vest"|"dress"|"sweater"} matching who they are}.`
        : `你在为一个 1920 年代侦探社经营游戏创造一名侦探。他来自玩家刚刚玩完的一局游戏，是${ROLE[mode]?.[0]}背景要扎根在下面这局的真实内容里（人名、地点、发生了什么），但不要直接剧透核心反转。只用这局游戏里的原创人物，不要用真实人物或知名作品的角色。返回 JSON：{"name": 名字（2-4 个字，可以是外号）, "bio": 两句话、60 字以内，说他怎么从那个故事来到侦探社, "quirk": 一个怪癖或后遗症，15 字以内, "line": 口头禅，12 字以内, "look": {"sex": "m"|"f", "age": "young"|"mid"|"old", "hat": "fedora"|"cap"|"bowler"|"cloche"|"beret"|"none", "glasses": "none"|"round"|"monocle", "beard": "none"|"mustache"|"full"|"goatee"|"stubble", "hair": "black"|"brown"|"chestnut"|"blond"|"red"|"gray"|"white", "outfit": "trench"|"suit"|"vest"|"dress"|"sweater"}（外形要和人设对得上，枚举值照抄英文）}。`,
      messages: [{ role: 'user', content: `${useEn ? 'Game' : '游戏'}：${ctx.title}\n${ctx.text || (useEn ? '(no details)' : '（没有细节）')}` }],
    });
    d.name = String(data?.name || '').slice(0, 24) || fallback(d, useEn).name;
    d.bio = String(data?.bio || '').slice(0, 200) || fallback(d, useEn).bio;
    d.quirk = String(data?.quirk || '').slice(0, 60);
    d.line = String(data?.line || '').slice(0, 50);
    const lk = data?.look || {}; const one = (v: any, xs: string[]) => (xs.includes(String(v)) ? String(v) : undefined);
    d.look = { sex: one(lk.sex, ['m', 'f']) as any, age: one(lk.age, ['young', 'mid', 'old']) as any, hat: one(lk.hat, ['fedora', 'cap', 'bowler', 'cloche', 'beret', 'none']), glasses: one(lk.glasses, ['none', 'round', 'monocle']), beard: one(lk.beard, ['none', 'mustache', 'full', 'goatee', 'stubble']), hair: one(lk.hair, ['black', 'brown', 'chestnut', 'blond', 'red', 'gray', 'white']), outfit: one(lk.outfit, ['trench', 'suit', 'vest', 'dress', 'sweater']) };
  } catch {
    Object.assign(d, fallback(d, useEn));
  }
  if (d.origin) d.origin.title = ctx.title;
  d.pending = false;
  void S;
}

const NAMES_ZH = ['阿七', '白先生', '灰鸦', '沈小姐', '老钟', '无名', '小满', '陆医生'];
const NAMES_EN = ['Crow', 'Miss Shaw', 'Old Bell', 'Nameless', 'Dr. Lu', 'Moth', 'Wren', 'Mr. Grey'];
function fallback(d: Det, en: boolean) {
  const i = (d.id.charCodeAt(d.id.length - 1) || 0) % 8;
  const S = SCHOOLS[d.school];
  return {
    name: (en ? NAMES_EN : NAMES_ZH).at(i) || '?',
    bio: en ? `Came to the agency after a case you two worked together (${S.from[1]}). Doesn't talk about it much.` : `和你一起经历过一局${S.from[0]}之后，就跟来了侦探社。很少提起那件事。`,
    quirk: en ? 'Keeps a souvenir from that night.' : '一直留着那晚的一件小东西。',
    line: en ? 'I remember how this ends.' : '这种结局，我见过。',
  };
}
