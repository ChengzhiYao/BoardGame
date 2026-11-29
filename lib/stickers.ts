// 谜夜专属贴纸:3 组 × 20 个,签到解锁(第 1、9、11、19、21、29 次的格子,一次解锁一组里的若干个,见 lib/progress)。
// 图片在 public/stickers/<组>/<序号>.webp(由 /admin/stickers 用便宜的生图模型画好、切图、配字后放进仓库)。
// 聊天里发出去的是一个标记:[st:<组>/<序号>],显示时换成图片。
export type StickerGroup = { id: string; zh: string; en: string; style: string; items: { pose: string; zh: string; en: string }[] };

// 三组共用的画风(保证统一),每组再加自己的角色和配色
export const STICKER_BASE_STYLE = 'cute chibi chat sticker, spooky-cute night mood, thick clean dark outline of even weight, flat cel shading with one soft shadow tone, simple shapes, big expressive eyes, centered, no text, no letters, no words';

export const STICKER_GROUPS: StickerGroup[] = [
  { id: 'boo', zh: '小幽灵', en: 'Boo', style: 'the same little white ghost character in every sticker: round marshmallow blob body with a wavy hem, two big glossy black oval eyes, tiny pink blush, small stubby arms; palette off-white, lavender shadows, accents of pumpkin orange and teal',
    items: [
      { pose: 'waving hello happily', zh: '嗨', en: 'Hi' }, { pose: 'laughing so hard it rolls over, tears of joy', zh: '哈哈哈', en: 'LOL' },
      { pose: 'crying loudly with two streams of tears', zh: '呜呜', en: 'Sob' }, { pose: 'screaming in terror, body stretched, eyes huge', zh: '吓死了', en: 'Eek!' },
      { pose: 'sleepy, wearing a striped nightcap, yawning', zh: '晚安', en: 'Night' }, { pose: 'hugging a big red heart', zh: '爱你', en: 'Love you' },
      { pose: 'angry with puffed cheeks and a little steam puff', zh: '生气', en: 'Grr' }, { pose: 'thinking, finger on chin, a question mark floating', zh: '嗯?', en: 'Hmm?' },
      { pose: 'peeking out from behind a wall edge, only half visible', zh: '偷看', en: 'Peek' }, { pose: 'cheering with both arms up and sparkles', zh: '好耶', en: 'Yay' },
      { pose: 'nodding with a thumbs up and a green check mark', zh: '是', en: 'Yes' }, { pose: 'shaking its head with arms crossed in an X', zh: '不是', en: 'No' },
      { pose: 'shrugging with a blank face', zh: '无关', en: 'Irrelevant' }, { pose: 'a light bulb glowing above its head, eureka face', zh: '懂了!', en: 'Got it!' },
      { pose: 'pointing dramatically at the viewer, detective hat', zh: '凶手是你', en: "It's you" }, { pose: 'blank dead-eyed stare, a single sweat drop', zh: '无语', en: '...' },
      { pose: 'blushing and covering its face shyly', zh: '害羞', en: 'Shy' }, { pose: 'running away fast, motion lines, dust cloud', zh: '溜了', en: 'Bye!' },
      { pose: 'cuddling a pillow, content smile', zh: '贴贴', en: 'Cuddle' }, { pose: 'knocking on a tiny floating door', zh: '在吗', en: 'U there?' },
    ] },
  { id: 'nyx', zh: '黑猫', en: 'Nyx', style: 'the same small black cat character in every sticker: round chubby body, big glowing amber-yellow eyes, tiny fangs, a little purple ribbon collar with a bell, curly tail; palette deep black with blue-grey highlights, amber eyes, purple accents',
    items: [
      { pose: 'sitting neatly, saying meow with a small smile', zh: '喵', en: 'Meow' }, { pose: 'turning its head away haughtily, nose up', zh: '哼', en: 'Hmph' },
      { pose: 'staring intensely with huge round eyes', zh: '盯', en: 'Stare' }, { pose: 'being patted on the head by a hand, eyes closed happily', zh: '摸摸', en: 'Pat pat' },
      { pose: 'fur puffed up in fright, arched back', zh: '炸毛', en: 'Spooked' }, { pose: 'curled into a ball sleeping with Zzz', zh: '困', en: 'Sleepy' },
      { pose: 'holding an empty food bowl with teary eyes', zh: '饿', en: 'Hungry' }, { pose: 'casting a purple curse spell with a paw, glowing runes', zh: '诅咒你', en: 'Cursed!' },
      { pose: 'making an OK sign with its paw, wink', zh: '好的', en: 'OK' }, { pose: 'pushing something away with both paws', zh: '不要', en: 'Nope' },
      { pose: 'purring with closed eyes and little hearts', zh: '开心', en: 'Purr' }, { pose: 'jaw dropped in shock, eyes popping', zh: '震惊', en: 'What?!' },
      { pose: 'knocking a cup off a table edge with a paw, sly face', zh: '故意的', en: 'Oops' }, { pose: 'deadpan half-closed eyes, ellipsis bubble', zh: '无聊', en: 'Bored' },
      { pose: 'holding a fan of playing cards, smug', zh: '来玩', en: "Let's play" }, { pose: 'wearing a tiny gold crown, triumphant', zh: '赢了', en: 'I win' },
      { pose: 'lying flat face-down like a puddle, defeated', zh: '输了', en: 'Lost' }, { pose: 'hiding inside a cardboard box, only eyes visible', zh: '躲起来', en: 'Hiding' },
      { pose: 'arms open wide asking for a hug', zh: '抱抱', en: 'Hug' }, { pose: 'waving a paw goodbye under a crescent moon', zh: '晚安喵', en: 'Night meow' },
    ] },
  { id: 'zix', zh: '小异客', en: 'Zix', style: 'the same tiny alien character in every sticker: mint-green round head with two bobbly antennae, huge black almond eyes with white highlights, tiny body in a silver suit; sometimes a small silver flying saucer; palette mint green, silver, deep navy, neon cyan accents',
    items: [
      { pose: 'waving from a little flying saucer', zh: '你好地球人', en: 'Hi earthling' }, { pose: 'antennae glowing, receiving a signal with wave lines', zh: '收到', en: 'Copy' },
      { pose: 'beaming something up with a saucer tractor beam, mischievous', zh: '抓走你', en: 'Abducted' }, { pose: 'dizzy with spiral eyes and stars circling', zh: '晕', en: 'Dizzy' },
      { pose: 'clapping excitedly with sparkles', zh: '厉害', en: 'Wow' }, { pose: 'tilting head confused, three question marks', zh: '不懂', en: 'Huh?' },
      { pose: 'crying with big glossy tears dripping', zh: '哭哭', en: 'Cry' }, { pose: 'riding a small rocket at full speed', zh: '冲!', en: 'Go!' },
      { pose: 'finger on lips saying shh, secretive', zh: '嘘', en: 'Shh' }, { pose: 'looking through binoculars, observing', zh: '观察中', en: 'Observing' },
      { pose: 'flying away in the saucer, waving goodbye', zh: '再见', en: 'Bye' }, { pose: 'jumping with joy, both arms up', zh: '好耶', en: 'Yay' },
      { pose: 'laughing so hard it floats upside down', zh: '笑死', en: 'Dying lol' }, { pose: 'angry, antennae sparking red', zh: '生气', en: 'Mad' },
      { pose: 'waving a small white flag, surrendering', zh: '投降', en: 'I give up' }, { pose: 'slurping a bowl of soup with a spoon', zh: '喝汤', en: 'Soup time' },
      { pose: 'rolling a big glowing twenty-sided die', zh: '掷骰子', en: 'Roll!' }, { pose: 'hugging a glowing heart', zh: '比心', en: 'Love' },
      { pose: 'peeking out of a crater with only eyes and antennae visible', zh: '偷看', en: 'Peek' }, { pose: 'sleeping inside the saucer under a blanket, Zzz', zh: '晚安', en: 'Night' },
    ] },
];
export const stickerToken = (group: string, i: number) => `[st:${group}/${i}]`;
export const STICKER_RE = /^\[st:([a-z]+)\/(\d{1,2})\]$/;
export const stickerSrc = (group: string, i: number) => `/stickers/${group}/${i}.webp`;
export const stickerOf = (text: string) => { const m = String(text || '').trim().match(STICKER_RE); if (!m) return null; const g = STICKER_GROUPS.find((x) => x.id === m[1]); const i = Number(m[2]); return g && g.items[i] ? { group: g.id, i, item: g.items[i] } : null; };
// 签到解锁:每个贴纸格子解锁 STICKERS_PER_NODE 个,按 组0 的 0..19、组1 的 0..19 … 的顺序
export const STICKERS_PER_NODE = 4;
export const ALL_STICKERS = STICKER_GROUPS.flatMap((g) => g.items.map((_, i) => `${g.id}/${i}`));
