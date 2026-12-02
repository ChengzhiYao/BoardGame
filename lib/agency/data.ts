// 侦探社：静态数据（流派、属性、设施、案件词库、起始侦探）。纯数据，前后端都能 import。

export type Attr = 'logic' | 'insight' | 'nerve' | 'might';
export type School = 'rookie' | 'logic' | 'insight' | 'occult' | 'action';

export const ATTRS: Attr[] = ['logic', 'insight', 'nerve', 'might'];
export const ATTR_NAME: Record<Attr, [string, string]> = {
  logic: ['逻辑', 'Logic'], insight: ['洞察', 'Insight'], nerve: ['胆识', 'Nerve'], might: ['身手', 'Grit'],
};

// 每个流派：主属性 + 各属性的起点和每级成长
export const SCHOOLS: Record<School, { zh: string; en: string; from: [string, string]; color: string; base: Record<Attr, number>; grow: Record<Attr, number> }> = {
  rookie: { zh: '事务所元老', en: 'Founding staff', from: ['开社就在', 'Here from day one'], color: '#b9b2a3', base: { logic: 6, insight: 6, nerve: 6, might: 6 }, grow: { logic: 1, insight: 1, nerve: 1, might: 1 } },
  logic: { zh: '谜题派', en: 'Puzzler', from: ['海龟汤', 'Soup puzzles'], color: '#7fb8d8', base: { logic: 12, insight: 6, nerve: 4, might: 3 }, grow: { logic: 3, insight: 1, nerve: 1, might: 0.5 } },
  insight: { zh: '刑侦派', en: 'Homicide', from: ['剧本杀 · 血染钟楼', 'Murder mystery · Bloodbound'], color: '#d88f7f', base: { logic: 7, insight: 12, nerve: 5, might: 5 }, grow: { logic: 1.5, insight: 3, nerve: 1, might: 1 } },
  occult: { zh: '神秘学派', en: 'Occultist', from: ['克苏鲁跑团', 'Call of Cthulhu'], color: '#a78bfa', base: { logic: 6, insight: 6, nerve: 12, might: 4 }, grow: { logic: 1, insight: 1, nerve: 3, might: 1 } },
  action: { zh: '行动派', en: 'Field agent', from: ['DnD 冒险', 'D&D adventures'], color: '#9fbf7f', base: { logic: 3, insight: 5, nerve: 7, might: 12 }, grow: { logic: 0.5, insight: 1, nerve: 1.5, might: 3 } },
};

// 玩法 → 流派
export const MODE_SCHOOL: Record<string, School> = { soup: 'logic', jbs: 'insight', botc: 'insight', coc: 'occult', dnd: 'action' };
// 去哪玩能招到这个流派的人
export const SCHOOL_LINK: Record<Exclude<School, 'rookie'>, { href: string; zh: string; en: string }> = {
  logic: { href: '/daily', zh: '喝一碗海龟汤', en: 'Solve a soup' },
  insight: { href: '/play', zh: '玩一场剧本杀或血染钟楼', en: 'Play a murder mystery or Bloodbound' },
  occult: { href: '/play', zh: '跑一次克苏鲁', en: 'Play a Call of Cthulhu story' },
  action: { href: '/play', zh: '打一次 DnD 冒险', en: 'Play a D&D adventure' },
};

export const MAX_LV = 30;
export const xpNeed = (lv: number) => Math.round(80 * Math.pow(lv, 1.4));
// 声望 → 事务所等级
export const REP_LV = [0, 40, 120, 300, 600, 1000, 1600, 2500, 3800, 5500, 8000];
export const agencyLevel = (rep: number) => { let l = 0; for (const t of REP_LV) if (rep >= t) l++; return l; };

// 设施：档案室=案件栏位，办公室=侦探上限，训练室=训练效率
export const FAC = {
  archive: { zh: '档案室', en: 'Archive', dzh: '多一个案件栏位', den: '+1 case on the board', cost: [150, 500, 1500], val: (l: number) => 3 + l },
  office: { zh: '办公室', en: 'Office', dzh: '多雇一名侦探', den: '+1 detective slot', cost: [120, 400, 1000, 2500], val: (l: number) => 4 + l },
  gym: { zh: '训练室', en: 'Training room', dzh: '训练同样的钱，经验更多', den: 'More XP per coin spent training', cost: [200, 700, 2000], val: (l: number) => [2, 2.5, 3, 4][l] },
} as const;
export type Fac = keyof typeof FAC;
export const TRAIN_COST = 50;

// 每局给的经验基数
export const CREDIT_XP: Record<School, number> = { rookie: 0, logic: 60, insight: 90, occult: 120, action: 110 };
export const DAILY_CAP = 4; // 每个流派每天最多算几局
// 招人要靠多玩：同一流派累计玩到这些局数时各招一名（第 1 名要 3 局，越往后越难）
export const RECRUIT_AT = [3, 8, 15, 25, 40, 60];
export const nextRecruitAt = (recruited: number) => RECRUIT_AT.at(recruited);

// —— 案件词库（地点 × 事件，按主属性分）
export const PLACES: [string, string][] = [
  ['雾港码头', 'the Fog Harbor docks'], ['旧剧院', 'the old theater'], ['钟楼', 'the clock tower'], ['红磨坊酒馆', 'the Red Mill tavern'],
  ['圣玛丽医院', "St. Mary's hospital"], ['山顶庄园', 'the hilltop manor'], ['夜班电车', 'the night tram'], ['中央车站', 'Central Station'],
  ['古董店', 'the antique shop'], ['大学图书馆', 'the university library'], ['渔村', 'the fishing village'], ['马戏团', 'the circus'],
  ['疗养院', 'the sanatorium'], ['银行金库', 'the bank vault'], ['灯塔', 'the lighthouse'], ['大使馆', 'the embassy'],
];
export const EVENTS: Record<Attr, [string, string][]> = {
  logic: [['密室命案', 'Locked-Room Death'], ['离奇遗嘱', 'Strange Will'], ['消失的钥匙', 'Missing Key'], ['不可能的不在场证明', 'Impossible Alibi'], ['倒走的钟', 'Clock That Ran Backwards'], ['无字信', 'Blank Letter']],
  insight: [['毒杀案', 'Poisoning'], ['继承人之死', "Heir's Death"], ['匿名勒索信', 'Blackmail Letters'], ['背叛的合伙人', 'Betrayed Partner'], ['假死疑云', 'Faked Death'], ['宴会上的枪声', 'Gunshot at the Party']],
  nerve: [['闹鬼传闻', 'Haunting'], ['集体失踪', 'Vanishings'], ['午夜诵经声', 'Midnight Chanting'], ['水里的东西', 'Thing in the Water'], ['不会腐烂的尸体', 'Body That Won’t Decay'], ['镜中人', 'Man in the Mirror']],
  might: [['越狱追捕', 'Jailbreak Manhunt'], ['走私交易', 'Smuggling Deal'], ['绑架案', 'Kidnapping'], ['屋顶追逐', 'Rooftop Chase'], ['护送证人', 'Witness Escort'], ['夜袭仓库', 'Warehouse Raid']],
};

// 起始侦探（不用模型生成）
export const STARTERS = (en: boolean) => [
  {
    id: 's1', school: 'rookie' as School, look: { sex: 'm', age: 'old', hat: 'fedora', glasses: 'none', beard: 'mustache', hair: 'gray', outfit: 'trench' } as Look,
    name: en ? 'Walt Harper' : '老周',
    bio: en ? 'Thirty years on the force, retired with a bad knee and a worse temper. Took this job because the pension is a joke.' : '干了三十年刑警，退休时带着一条伤腿和一肚子脾气。来侦探社是因为退休金实在不够花。',
    quirk: en ? 'Writes everything in a pocket notebook, never reads it again.' : '什么都记在随身小本上，但从来不翻。',
    line: en ? 'Seen worse. Not by much.' : '比这更糟的我也见过。没糟多少。',
  },
  {
    id: 's2', school: 'rookie' as School, look: { sex: 'f', age: 'young', hat: 'none', glasses: 'round', beard: 'none', hair: 'black', outfit: 'sweater', style: 'bob' } as Look,
    name: en ? 'Ivy Lin' : '小林',
    bio: en ? 'A law student who answered the "help wanted" sign by mistake and never left. Fast, nosy, and terrible at keeping secrets.' : '法学院学生，本来是来问路的，结果就留下来打杂了。手脚快、好奇心重，嘴巴不太严。',
    quirk: en ? 'Can’t walk past a closed drawer without opening it.' : '看到关着的抽屉就忍不住要拉开看看。',
    line: en ? 'Wait — can I look?' : '等一下，让我看看！',
  },
];

export type Look = { sex?: 'm' | 'f'; age?: 'young' | 'mid' | 'old'; hat?: string; glasses?: string; beard?: string; hair?: string; outfit?: string; style?: string };

// —— 侦探的声音：Fish 真人声音池（Linger 挑过的，都不是动漫 / 明星声音）。每个侦探按性别、年龄固定分一个。
export type VoiceAge = 'young' | 'mid' | 'old';
export const VOICES: { id: string; sex: 'm' | 'f'; age: VoiceAge }[] = [
  { id: '591cbde691fd40ebac212f16d05bf334', sex: 'm', age: 'old' }, // 资深导师
  { id: 'c5f56a6cc2ec4fa8920cb4c5889a3fb7', sex: 'm', age: 'old' },
  { id: '7366dec081304feb8a7c97b0be8c7ab3', sex: 'm', age: 'mid' }, // 冷淡男主
  { id: '6b7a5c52b74f4857af47e650e50f9861', sex: 'm', age: 'mid' }, // 温柔男友
  { id: '3778d9610ede45cda7976d2dc51ed369', sex: 'm', age: 'mid' },
  { id: '7a02aebcd8f94d8283a02842ce4ddd33', sex: 'm', age: 'young' }, // 少年感
  { id: '22dd5bf942eb4aab962cc45c2211cb38', sex: 'm', age: 'young' }, // 小群
  { id: 'd346bcafdd4e4da986090b556f551542', sex: 'm', age: 'young' }, // 阳光少年
  { id: 'e1774c82a5b84fc3906fa1cf8a1092a0', sex: 'm', age: 'young' }, // 冷峻少年
  { id: '7f92f8afb8ec43bf81429cc1c9199cb1', sex: 'f', age: 'mid' }, // AD学姐
  { id: '6d3b9742ddb841088cb9ff2dd43fa1a2', sex: 'f', age: 'mid' }, // 高冷御姐
  { id: 'd07fa5f0fa974967bfc2c1256c8c2034', sex: 'f', age: 'old' }, // 配音清冷
  { id: '60d377ebaae44829ad4425033b94fdea', sex: 'f', age: 'old' }, // 慵懒姐姐
  { id: '3d6ab498555245338c55a6a268a44659', sex: 'f', age: 'mid' }, // 低沉台湾女生
  { id: '23e171c3bbaa4642badf9c98ca31835c', sex: 'f', age: 'young' }, // 温柔少女
  { id: '97b816cc8f924ea5b5e1b3327927f346', sex: 'f', age: 'young' }, // 活泼台湾女生
  { id: '2c0b44c053ed40788650a9d9d90d1f20', sex: 'f', age: 'young' }, // 邻家开朗女生
  { id: '74c6aba5cbf94a15bbdc547ffce5cb38', sex: 'f', age: 'mid' }, // 干脆利落女声
  { id: '5a5f9f8cd244462493916d5652e7c913', sex: 'f', age: 'young' }, // 甜美女声
  { id: '9a57d4b15e80433da1191abd881ed6ea', sex: 'f', age: 'young' }, // 清冷女声
];
// 每个声音预先录 6 段「不说人话」的语气音：点侦探时随机放一段
export const BLIPS = ['嗯？', '{chuckling} 呵呵。', '{sighing} 唉……', '{clears throat} 咳，咳咳。', '哎！', '{humming} 嗯哼~'];
export const blipPath = (voice: string, k: number) => `agency-voice/${voice}-${k}.mp3`;
