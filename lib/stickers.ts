// 谜夜专属贴纸:3 组 × 20 个,签到解锁(第 1、9、11、19、21、29 次的格子,一次解锁一组里的若干个,见 lib/progress)。
// 图片在 public/stickers/<组>/<序号>.webp(由 /admin/stickers 用便宜的生图模型画好、切图、配字后放进仓库)。
// 聊天里发出去的是一个标记:[st:<组>/<序号>],显示时换成图片。
export type StickerGroup = { id: string; zh: string; en: string; style: string; items: { pose: string; zh: string; en: string }[] };

// 三组共用的画风(保证统一),每组再加自己的角色和配色
export const STICKER_BASE_STYLE = 'Single cute chibi chat sticker of ONE character, clean flat vector illustration like a polished mobile-app sticker pack. Smooth thick dark outline of perfectly even weight, flat colors with exactly one soft cel-shading tone, no texture, no noise, no grain, no gradients, no sketch lines. ANATOMY: the character has exactly two arms (the cat: exactly two front paws) in total — when an arm or paw does a gesture it is one of those two, never an extra one; no extra hands, arms, paws or limbs anywhere. Perfectly symmetric face construction: both eyes the same size, same shape and on the same horizontal line, each with one identical white highlight dot in the same upper-left position. Character centered, filling about 80% of the frame, full body visible, nothing cut off. No white border, no sticker outline, no shadow on the ground, no text, no letters, no numbers.';

export const STICKER_GROUPS: StickerGroup[] = [
  { id: 'boo', zh: '小幽灵', en: 'Boo', style: 'CHARACTER \'Boo\': a small white ghost. Round dome head flowing into a body with a wavy 3-bump hem, two short stubby arms. Face: two solid dark-navy vertical oval eyes of identical size placed perfectly level and symmetric, each with exactly one small round white highlight in its upper-left; two small pink blush ovals under the eyes; simple small mouth. Colors: body warm off-white #FBF7EC with soft lavender shading, dark navy outline #22223A.',
    items: [
      { pose: "waving hello with one hand, cheerful open smile", zh: "嗨", en: "Hi" },
      { pose: "laughing hard with eyes squeezed shut and happy tears flying", zh: "哈哈哈", en: "LOL" },
      { pose: "crying loudly, two streams of tears, mouth open wailing", zh: "呜呜", en: "Sob" },
      { pose: "shocked scream, eyes wide, mouth a big round O, body stretched", zh: "吓死了", en: "Eek!" },
      { pose: "angry frown with furrowed brows, puffing a little steam cloud", zh: "生气", en: "Grr" },
      { pose: "sleepy wearing a striped nightcap, eyes closed, yawning", zh: "晚安", en: "Night" },
      { pose: "tilting its head to one side with eyes looking up and a small puzzled mouth, a question mark floating beside its head, both arms relaxed at its sides", zh: "嗯?", en: "Hmm?" },
      { pose: "peeking out from behind a small free-standing dark purple door that is fully visible inside the image, only half of the ghost showing, curious eyes", zh: "偷看", en: "Peek" },
      { pose: "hugging a big red heart, happy closed-mouth smile", zh: "爱你", en: "Love you" },
      { pose: "shaking its head no, small sad frown, a small red X beside it", zh: "不是", en: "No" },
      { pose: "eureka face with a small glowing light bulb above its head", zh: "懂了!", en: "Got it!" },
      { pose: "blissful relaxed face with closed eyes and a content smile", zh: "好舒服", en: "Comfy" },
      { pose: "giving a thumbs up with a confident smile, a small green check mark beside it", zh: "是", en: "Yes" },
      { pose: "eyes closed and nose up, cheeks puffed, face turned slightly away, a tiny puff of air beside its mouth, both arms relaxed at its sides", zh: "哼", en: "Hmph" },
      { pose: "blank deadpan face shrugging both arms, totally neutral", zh: "无关", en: "Irrelevant" },
      { pose: "blushing strongly with big pink cheeks, eyes squeezed shut, small wavy embarrassed mouth, two tiny hearts floating near its head, both arms relaxed at its sides", zh: "害羞", en: "Shy" },
      { pose: "wearing a small orange detective cap, pointing straight at the viewer", zh: "凶手是你", en: "It's you" },
      { pose: "running away fast to the side with motion lines and a small dust puff", zh: "溜了", en: "Bye!" },
      { pose: "cuddling a soft purple pillow with eyes closed, very content", zh: "贴贴", en: "Cuddle" },
      { pose: "knocking on a small floating purple door, curious face", zh: "在吗", en: "U there?" },
    ] },
  { id: 'nyx', zh: '黑猫', en: 'Nyx', style: 'CHARACTER \'Nyx\': a chubby black kitten. Round head, two pointed ears with dark-grey inner ear, short round body, curly tail, white whiskers (three per side). Face: two large round amber-yellow eyes #F5C451 of identical size placed perfectly level and symmetric, each with a round black pupil centered and exactly one small round white highlight in its upper-left; tiny dark nose; simple mouth. A purple collar #6B4FA0 with a small gold bell. Colors: fur charcoal-black #2A2A35 with slightly lighter #3A3A48 shading, outline near-black #15151C.',
    items: [
      { pose: "sitting neatly facing forward, small closed-mouth smile", zh: "喵", en: "Meow" },
      { pose: "sitting sideways, turning its head away with nose up, eyes closed haughtily", zh: "哼", en: "Hmph" },
      { pose: "sitting facing forward, staring intensely with big round wide-open eyes, no smile", zh: "盯", en: "Stare" },
      { pose: "eyes closed happily while a human hand pats its head", zh: "摸摸", en: "Pat pat" },
      { pose: "playful crouch with tail up and a mischievous grin", zh: "嘿嘿", en: "Hehe" },
      { pose: "sitting, winking one eye with a confident smile, a small green check mark floating beside its head, both front paws on the ground", zh: "好的", en: "OK" },
      { pose: "curled up in a ball sleeping with a small Zzz", zh: "困", en: "Sleepy" },
      { pose: "sitting with an empty grey food bowl in front, teary pleading eyes", zh: "饿", en: "Hungry" },
      { pose: "sitting with a sly evil grin and narrowed eyes, clearly surrounded by swirling glowing purple magic sparkles, a glowing purple rune circle on the ground under it, both front paws on the ground", zh: "诅咒你", en: "Cursed!" },
      { pose: "tilting its head with a small question mark, curious", zh: "嗯?", en: "Hmm?" },
      { pose: "eyes closed in a big happy smile with two tiny hearts", zh: "开心", en: "Happy" },
      { pose: "shocked face, eyes wide, mouth open, ears flattened back", zh: "震惊", en: "What?!" },
      { pose: "bored half-closed eyes, lying down with chin on paws", zh: "无聊", en: "Bored" },
      { pose: "sitting with a grumpy unconvinced face, half-closed eyes and a flat mouth, both front paws on the ground", zh: "不服", en: "Not fair" },
      { pose: "sitting behind a fan of purple playing cards lying on the ground in front of it, smug look, both front paws on the ground", zh: "来玩", en: "Let's play" },
      { pose: "wearing a small gold crown, proud triumphant smile", zh: "赢了", en: "I win" },
      { pose: "lying completely flat on its belly like a puddle, defeated face resting on the ground with X X eyes", zh: "输了", en: "Lost" },
      { pose: "hiding inside a cardboard box with only the top of the head and eyes peeking out", zh: "躲起来", en: "Hiding" },
      { pose: "standing on hind legs with both arms open wide for a hug, happy open mouth", zh: "抱抱", en: "Hug" },
      { pose: "sitting with sleepy half-closed eyes and a gentle smile, a small crescent moon behind it, both front paws on the ground", zh: "晚安喵", en: "Night meow" },
    ] },
  { id: 'zix', zh: '小异客', en: 'Zix', style: 'CHARACTER \'Zix\': a tiny alien. Big round mint-green head #5FD3B0, two thin antennae each ending in a small round ball, small round body in a light grey-blue suit #9AAFBF. Face: two large glossy black almond eyes of identical size, placed perfectly level and mirror-symmetric, slanted slightly, each with exactly one small round white highlight in its upper-left; tiny mouth. Silver-grey saucer #8FA3B3 with cyan #5FF0E0 lights when present. Outline dark teal-navy #123040.',
    items: [
      { pose: "sitting in the small silver saucer with a big friendly open smile, antennae wiggling with little motion lines, both hands resting on its lap", zh: "你好地球人", en: "Hi earthling" },
      { pose: "antennae tips glowing with small signal wave lines, attentive face", zh: "收到", en: "Copy" },
      { pose: "small silver flying saucer above with a cyan tractor beam lifting a tiny cow", zh: "抓走你", en: "Abducted" },
      { pose: "dizzy with spiral eyes and little stars circling its head", zh: "晕", en: "Dizzy" },
      { pose: "crying with big glossy tears, wobbly mouth", zh: "哭哭", en: "Cry" },
      { pose: "grinning with eyes closed happily, both hands clasped", zh: "嘿嘿", en: "Hehe" },
      { pose: "thinking with a hand on its chin, eyes looking up", zh: "思考中", en: "Thinking" },
      { pose: "tilting its head confused with two small question marks", zh: "不懂", en: "Huh?" },
      { pose: "riding a small silver rocket at full speed with a cyan flame", zh: "冲!", en: "Go!" },
      { pose: "finger on its lips saying shh, eyes glancing to the side", zh: "嘘", en: "Shh" },
      { pose: "sitting in the silver saucer zooming away to the side with speed lines, looking back over its shoulder with a smile, both hands holding the saucer rim", zh: "再见", en: "Bye" },
      { pose: "jumping with joy, both arms raised, big open smile", zh: "好耶", en: "Yay" },
      { pose: "sitting in the saucer with eyes narrowed in concentration, a cyan scanning beam fanning out from its antenna tips, both hands resting on its lap", zh: "观察中", en: "Observing" },
      { pose: "sleepy half-closed eyes, head drooping, a small Zzz", zh: "瞌睡", en: "Drowsy" },
      { pose: "holding a glowing cyan heart with both hands, soft smile", zh: "比心", en: "Love" },
      { pose: "angry frown, antennae sparking small red sparks", zh: "生气", en: "Mad" },
      { pose: "staring straight at the viewer with big unblinking eyes, no smile", zh: "盯", en: "Stare" },
      { pose: "eyes closed smiling, hugging a cyan heart to its chest", zh: "爱你", en: "Love you" },
      { pose: "peeking out from the rim of a dark round crater, only head and antennae visible", zh: "偷看", en: "Peek" },
      { pose: "sleeping curled up inside the glass dome of the saucer, a small Zzz", zh: "晚安", en: "Night" },
    ] },
];
export const stickerToken = (group: string, i: number) => `[st:${group}/${i}]`;
export const STICKER_RE = /^\[st:([a-z]+)\/(\d{1,2})\]$/;
export const stickerSrc = (group: string, i: number) => `/stickers/${group}/${i}.webp`;
export const stickerOf = (text: string) => { const m = String(text || '').trim().match(STICKER_RE); if (!m) return null; const g = STICKER_GROUPS.find((x) => x.id === m[1]); const i = Number(m[2]); return g && g.items[i] ? { group: g.id, i, item: g.items[i] } : null; };
// 签到解锁:每个贴纸格子解锁 STICKERS_PER_NODE 张,顺序见 ALL_STICKERS
export const STICKERS_PER_NODE = 1; // 一格一张:一轮 6 张,60 张大约 10 轮发完
// 解锁顺序:三组轮流,一格发一张(幽灵第 1 张、黑猫第 1 张、异客第 1 张、幽灵第 2 张 …)
export const ALL_STICKERS: string[] = (() => { const out: string[] = []; for (let i = 0; i < 20; i++) for (const g of STICKER_GROUPS) out.push(`${g.id}/${i}`); return out; })();
export const stickerSrcOf = (key: string) => `/stickers/${key}.webp`;
export const stickerPreview = (text: string, en = false) => (stickerOf(text) ? (en ? '[Sticker]' : '[贴纸]') : text);
