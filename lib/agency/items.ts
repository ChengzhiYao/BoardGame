// 侦探社物品：家具（商城用赏金买，摆在侦探屋里）、战利品（玩局随机掉落，放进陈列柜）、装备（玩局随机掉落，穿在侦探身上加属性）。
// 家具按「款式 × 配色」生成一百多款；装备每件掉落时随机品质和加成。纯数据 + 纯函数，前后端共用。
import { ATTRS, type Attr } from './data';
import { rng } from './engine';

export type Rarity = 0 | 1 | 2 | 3;
export const RARITY = [
  { zh: '普通', en: 'Common', color: '#b9b2a3' },
  { zh: '稀有', en: 'Rare', color: '#6fa8dc' },
  { zh: '史诗', en: 'Epic', color: '#a78bfa' },
  { zh: '神话', en: 'Mythic', color: '#f0b44c' },
];

// —— 家具
export type DecorSlot = 'lamp' | 'chair' | 'sofa' | 'rug' | 'wall1' | 'wall2' | 'plant' | 'curio' | 'curtain' | 'desk';
export const DECOR_SLOTS: { id: DecorSlot; zh: string; en: string }[] = [
  { id: 'lamp', zh: '台灯', en: 'Desk lamp' }, { id: 'chair', zh: '办公椅', en: 'Desk chair' }, { id: 'sofa', zh: '沙发', en: 'Sofa' }, { id: 'rug', zh: '地毯', en: 'Rug' },
  { id: 'wall1', zh: '挂画', en: 'Wall art' }, { id: 'wall2', zh: '挂钟', en: 'Wall clock' }, { id: 'plant', zh: '盆栽', en: 'Plant' }, { id: 'curio', zh: '摆件', en: 'Floor piece' },
  { id: 'curtain', zh: '窗帘', en: 'Curtains' }, { id: 'desk', zh: '桌面', en: 'Desk item' },
];
type Fam = { slot: DecorSlot; shapes: [string, string, string, number][]; colors: [string, string, number, number][] }; // shape: [id, zh, en, 基础价]; color: [zh, en, hex, 价格系数]
const WOODS: [string, string, number, number][] = [['胡桃木', 'Walnut', 0x5a3a24, 1], ['橡木', 'Oak', 0x8a6a42, 1], ['乌木', 'Ebony', 0x2a1c14, 1.3], ['樱桃木', 'Cherry', 0x7a3424, 1.15]];
const CLOTH: [string, string, number, number][] = [['酒红', 'Burgundy', 0x6a1e24, 1.1], ['墨绿', 'Forest', 0x24402e, 1.1], ['驼色', 'Camel', 0x9a7448, 1], ['午夜蓝', 'Midnight', 0x1e2a46, 1.15], ['象牙白', 'Ivory', 0xd8ccb0, 1.2]];
const METAL: [string, string, number, number][] = [['黄铜', 'Brass', 0xb89a5a, 1], ['古铜', 'Bronze', 0x7a5a34, 1], ['银', 'Silver', 0xb8bcc4, 1.3], ['镀金', 'Gilded', 0xe0b850, 1.8]];
const FAMS: Fam[] = [
  { slot: 'lamp', shapes: [['banker', '银行家台灯', "Banker's lamp", 60], ['tiffany', '彩绘玻璃台灯', 'Stained-glass lamp', 180], ['goose', '鹅颈台灯', 'Gooseneck lamp', 90], ['oil', '煤油灯', 'Oil lamp', 50], ['globe', '球形台灯', 'Globe lamp', 140]], colors: [['翠绿', 'Emerald', 0x2a6a4a, 1], ['琥珀', 'Amber', 0xb8782a, 1.1], ['宝蓝', 'Sapphire', 0x2a4a8a, 1.2], ['猩红', 'Crimson', 0x8a2a2a, 1.2]] },
  { slot: 'sofa', shapes: [['chester', '切斯特菲尔德沙发', 'Chesterfield sofa', 400], ['chaise', '贵妃榻', 'Chaise longue', 320], ['loveseat', '双人布艺沙发', 'Loveseat', 220], ['wing', '高背扶手椅', 'Wingback chair', 260], ['bench', '长木凳', 'Long bench', 80]], colors: CLOTH },
  { slot: 'chair', shapes: [['swivel', '木质转椅', 'Swivel chair', 70], ['leather', '皮质办公椅', 'Leather chair', 220], ['windsor', '温莎椅', 'Windsor chair', 110], ['rattan', '藤椅', 'Rattan chair', 90]], colors: WOODS },
  { slot: 'rug', shapes: [['persian', '波斯地毯', 'Persian rug', 260], ['round', '圆形编织毯', 'Round braided rug', 90], ['check', '格纹地毯', 'Check rug', 120], ['runner', '长条走廊毯', 'Runner', 70]], colors: CLOTH },
  { slot: 'wall1', shapes: [['landscape', '风景油画', 'Landscape painting', 150], ['portrait', '肖像油画', 'Portrait', 180], ['map', '雾港老地图', 'Old harbor map', 120], ['wanted', '通缉令墙', 'Wanted posters', 60], ['antlers', '鹿角挂饰', 'Antler mount', 200]], colors: [['金框', 'Gold frame', 0xc9a96e, 1.3], ['黑框', 'Black frame', 0x1a1612, 1], ['木框', 'Wood frame', 0x6a4a2e, 1]] },
  { slot: 'wall2', shapes: [['round', '圆挂钟', 'Round clock', 70], ['cuckoo', '布谷鸟钟', 'Cuckoo clock', 160], ['astro', '星象盘', 'Astrolabe', 240], ['barometer', '气压计', 'Barometer', 130]], colors: METAL.slice(0, 3) },
  { slot: 'plant', shapes: [['monstera', '龟背竹', 'Monstera', 70], ['cactus', '仙人掌', 'Cactus', 40], ['fern', '吊篮蕨', 'Hanging fern', 60], ['palm', '室内棕榈', 'Parlor palm', 110], ['branches', '枯枝花瓶', 'Dry branches vase', 80]], colors: [['陶土盆', 'Terracotta', 0x9a5a3a, 1], ['青瓷盆', 'Celadon', 0x7a9a8a, 1.2], ['黑釉盆', 'Black glaze', 0x1e1e22, 1.1]] },
  { slot: 'curio', shapes: [['gramophone', '留声机', 'Gramophone', 300], ['globe', '地球仪', 'Floor globe', 240], ['armor', '骑士盔甲', 'Suit of armor', 600], ['safe', '老式保险箱', 'Old safe', 200], ['clock', '落地钟', 'Grandfather clock', 450]], colors: [['黄铜', 'Brass', 0xb89a5a, 1], ['胡桃木', 'Walnut', 0x5a3a24, 1], ['镀金', 'Gilded', 0xe0b850, 1.8]] },
  { slot: 'curtain', shapes: [['velvet', '天鹅绒窗帘', 'Velvet drapes', 160], ['lace', '蕾丝窗帘', 'Lace curtains', 90], ['blinds', '百叶窗', 'Blinds', 70]], colors: CLOTH },
  { slot: 'desk', shapes: [['quill', '墨水瓶和羽毛笔', 'Inkwell & quill', 40], ['lens', '放大镜架', 'Magnifier stand', 80], ['skull', '研究用头骨', 'Study skull', 120], ['candle', '三头烛台', 'Candelabra', 90], ['cigar', '雪茄盒', 'Cigar box', 60]], colors: METAL.slice(0, 2) },
];
export type DecorDef = { id: string; kind: 'decor'; slot: DecorSlot; shape: string; zh: string; en: string; color: number; price: number; tier: 0 | 1 | 2 };
export const DECOR: DecorDef[] = FAMS.flatMap((f) => f.shapes.flatMap(([sid, szh, sen, base]) => f.colors.map(([czh, cen, hex, k], ci) => {
  const price = Math.round((base * k) / 10) * 10;
  return { id: `${f.slot}.${sid}.${ci}`, kind: 'decor' as const, slot: f.slot, shape: sid, zh: `${czh}${szh}`, en: `${cen} ${sen.toLowerCase()}`, color: hex, price, tier: (price >= 350 ? 2 : price >= 150 ? 1 : 0) as 0 | 1 | 2 };
})));

// —— 战利品：玩局掉落，只能掉不能买，放在陈列柜里
export type TrophyDef = { id: string; kind: 'trophy'; mode: string; zh: string; en: string; color: number; shape: string };
export const TROPHIES: TrophyDef[] = [
  { id: 't.soup.bowl', mode: 'soup', zh: '金汤碗', en: 'Golden soup bowl', color: 0xe0b850, shape: 'bowl' },
  { id: 't.soup.spoon', mode: 'soup', zh: '玉汤勺', en: 'Jade ladle', color: 0x6aa88a, shape: 'spoon' },
  { id: 't.soup.turtle', mode: 'soup', zh: '海龟铜像', en: 'Bronze turtle', color: 0x7a5a34, shape: 'turtle' },
  { id: 't.soup.bottle', mode: 'soup', zh: '装着谜题的漂流瓶', en: 'Message in a bottle', color: 0x8ab8c8, shape: 'bottle' },
  { id: 't.coc.idol', mode: 'coc', zh: '古神石像', en: 'Eldritch idol', color: 0x3a5a4a, shape: 'idol' },
  { id: 't.coc.sign', mode: 'coc', zh: '旧印石板', en: 'Elder sign tablet', color: 0x8a8478, shape: 'tablet' },
  { id: 't.coc.mask', mode: 'coc', zh: '深潜者面具', en: 'Deep One mask', color: 0x2a5a5a, shape: 'mask' },
  { id: 't.coc.meteor', mode: 'coc', zh: '发光的陨石', en: 'Glowing meteorite', color: 0x9a6aff, shape: 'orb' },
  { id: 't.jbs.dagger', mode: 'jbs', zh: '玻璃罩里的证物匕首', en: 'Evidence dagger under glass', color: 0xb8bcc4, shape: 'dagger' },
  { id: 't.jbs.watch', mode: 'jbs', zh: '停在午夜的怀表', en: 'Watch stopped at midnight', color: 0xc9a96e, shape: 'watch' },
  { id: 't.jbs.mask', mode: 'jbs', zh: '剧场面具', en: 'Theater mask', color: 0xe8e0d0, shape: 'mask' },
  { id: 't.jbs.letter', mode: 'jbs', zh: '封蜡密信', en: 'Wax-sealed letter', color: 0x8a2a2a, shape: 'letter' },
  { id: 't.botc.bell', mode: 'botc', zh: '钟楼铜铃', en: 'Clock tower bell', color: 0xb8782a, shape: 'bell' },
  { id: 't.botc.horn', mode: 'botc', zh: '恶魔之角', en: "Demon's horn", color: 0x5a1a1a, shape: 'horn' },
  { id: 't.botc.seal', mode: 'botc', zh: '镇长印章', en: "Mayor's seal", color: 0xc9a96e, shape: 'seal' },
  { id: 't.botc.bullet', mode: 'botc', zh: '猎人的银弹', en: "Hunter's silver bullet", color: 0xd0d4dc, shape: 'bullet' },
].map((t) => ({ ...t, kind: 'trophy' as const }));
export const TROPHY_SLOTS = 3;

// —— 装备
export type GearSlot = 'hat' | 'coat' | 'pants' | 'acc';
export const GEAR_SLOTS: { id: GearSlot; zh: string; en: string }[] = [{ id: 'hat', zh: '帽子', en: 'Hat' }, { id: 'coat', zh: '外套', en: 'Coat' }, { id: 'pants', zh: '裤子', en: 'Trousers' }, { id: 'acc', zh: '饰品', en: 'Accessory' }];
export const GEAR_TYPES: Record<GearSlot, [string, string, string][]> = {
  hat: [['fedora', '软呢帽', 'Fedora'], ['cap', '鸭舌帽', 'Flat cap'], ['bowler', '圆顶礼帽', 'Bowler'], ['cloche', '钟形帽', 'Cloche'], ['beret', '贝雷帽', 'Beret'], ['deerstalker', '猎鹿帽', 'Deerstalker']],
  coat: [['trench', '风衣', 'Trench coat'], ['suit', '西装', 'Suit'], ['vest', '马甲', 'Waistcoat'], ['sweater', '毛衣', 'Sweater'], ['cape', '斗篷', 'Cape']],
  pants: [['slacks', '西裤', 'Slacks'], ['check', '格纹裤', 'Check trousers'], ['breeches', '马裤', 'Breeches'], ['work', '工装裤', 'Work pants']],
  acc: [['pipe', '烟斗', 'Pipe'], ['watch', '怀表', 'Pocket watch'], ['brooch', '胸针', 'Brooch'], ['scarf', '围巾', 'Scarf'], ['cane', '手杖', 'Cane'], ['lens', '放大镜', 'Magnifying glass']],
};
const GEAR_COLORS = [0x3a3d44, 0x5a4636, 0x2c3a52, 0x5a2a2e, 0x4b5236, 0x8a6a45, 0x6d6a66, 0x1f2a2a, 0xb8a888];
const PREFIX: [string, string][] = [['', ''], ['考究的', 'Fine '], ['名探的', "Master's "], ['传说·', 'Legendary ']];
export type Item = { uid: string; def: string; at: number; r?: Rarity; color?: number; bonus?: Partial<Record<Attr, number>>; from?: string };

export function gearName(it: Item, en: boolean) {
  const [slot, type] = it.def.split('.') as [GearSlot, string];
  const t = GEAR_TYPES[slot]?.find((x) => x[0] === type); if (!t) return it.def;
  const p = PREFIX[it.r || 0];
  return en ? `${p[1]}${t[2]}` : `${p[0]}${t[1]}`;
}
export const decorDef = (id: string) => DECOR.find((d) => d.id === id) || null;
export const trophyDef = (id: string) => TROPHIES.find((d) => d.id === id) || null;

// 掉落：每一局有一定概率掉一件装备（大多普通，偶尔稀有，少见史诗，极少神话），偶尔掉一件这个玩法的战利品
export function rollDrops(seed: string, mode: string, now: number): Item[] {
  const r = rng(`drop:${seed}`); const out: Item[] = [];
  if (r() < 0.7) {
    const roll = r(); const rar: Rarity = roll < 0.01 ? 3 : roll < 0.08 ? 2 : roll < 0.32 ? 1 : 0;
    const slots = Object.keys(GEAR_TYPES) as GearSlot[]; const slot = slots.at(Math.floor(r() * slots.length)) as GearSlot;
    const types = GEAR_TYPES[slot]; const type = types.at(Math.floor(r() * types.length))![0];
    const a1 = ATTRS.at(Math.floor(r() * 4)) as Attr; const a2 = ATTRS.at((ATTRS.indexOf(a1) + 1 + Math.floor(r() * 3)) % 4) as Attr;
    const bonus: Partial<Record<Attr, number>> = {};
    const span = [[2, 4], [5, 8], [9, 13], [15, 20]][rar]; bonus[a1] = span[0] + Math.floor(r() * (span[1] - span[0] + 1));
    if (rar >= 1) bonus[a2] = (bonus[a2] || 0) + [0, 2, 4, 8][rar] + Math.floor(r() * 2);
    if (rar === 3) { const a3 = ATTRS.find((a) => a !== a1 && a !== a2)!; bonus[a3] = 4; }
    out.push({ uid: `g${now.toString(36)}${Math.floor(r() * 1e6).toString(36)}`, def: `${slot}.${type}`, at: now, r: rar, color: GEAR_COLORS.at(Math.floor(r() * GEAR_COLORS.length)), bonus, from: mode });
  }
  if (r() < 0.14) {
    const pool = TROPHIES.filter((t) => t.mode === mode); const t = pool.at(Math.floor(r() * pool.length));
    if (t) { const roll = r(); out.push({ uid: `t${now.toString(36)}${Math.floor(r() * 1e6).toString(36)}`, def: t.id, at: now, r: (roll < 0.05 ? 3 : roll < 0.2 ? 2 : roll < 0.5 ? 1 : 0) as Rarity, from: mode }); }
  }
  return out;
}
