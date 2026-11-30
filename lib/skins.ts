// 房间皮肤:所有游戏房间共用同一套外壳(顶栏 / 消息区 / 输入栏),外观可以换。
// 现在所有房间默认都是「深渊」(克苏鲁)。玩家拿到新皮肤以后,可以在收藏页给每个玩法单独指定皮肤。
// 偏好存在 app_kv:skin:<userId>,值是 JSON 字符串 {"soup":"fog","*":"cthulhu"}("*" = 所有玩法)。
// 以后上新皮肤:把 unlock 从 'soon' 改成 'free'(或接上购买/抽取后按拥有判断),globals.css 里已有对应样式。
export type SkinId = 'cthulhu' | 'fog' | 'dossier';
export type Skin = { id: SkinId; zh: string; en: string; dzh: string; den: string; swatch: string[]; unlock: 'free' | 'soon' };
export const SKINS: Skin[] = [
  { id: 'cthulhu', zh: '深渊', en: 'The Deep', dzh: '墨绿深海、黄铜边框、触手攀在输入栏上', den: 'Abyssal green, tarnished brass, tentacles gripping the composer', swatch: ['#0b1714', '#1d4a3d', '#a08a55'], unlock: 'free' },
  { id: 'fog', zh: '雾汤', en: 'Fog Bowl', dzh: '冷雾缓缓飘过,一碗冒着热气的汤', den: 'Cold drifting fog and a steaming bowl', swatch: ['#0e1416', '#3c5458', '#c9d8d6'], unlock: 'soon' },
  { id: 'dossier', zh: '卷宗', en: 'Case File', dzh: '牛皮纸卷宗、打字机字体、红色封条', den: 'Manila case file, typewriter text, red seal tape', swatch: ['#16110c', '#5a4228', '#a3322a'], unlock: 'soon' },
];
export const DEFAULT_SKIN: SkinId = 'cthulhu';
// 可以单独指定皮肤的玩法(收藏页按这个顺序列)
export const SKIN_MODES: { id: string; zh: string; en: string }[] = [
  { id: 'soup', zh: '海龟汤', en: 'Lateral Puzzles' }, { id: 'jbs', zh: '剧本杀', en: 'Murder Mystery' }, { id: 'coc', zh: '克苏鲁跑团', en: 'Call of Cthulhu' },
  { id: 'botc', zh: '血染钟楼', en: 'Bloodbound' }, { id: 'td', zh: '真心话大冒险', en: 'Truth or Dare' }, { id: 'mcc', zh: '午夜猫诅咒', en: 'Cat Curse' }, { id: 'story', zh: '讲故事', en: 'Storyteller' },
];
export type SkinPrefs = Record<string, string>;
export const isSkin = (x: any): x is SkinId => SKINS.some((s) => s.id === x);
export const ownedSkins = (): SkinId[] => SKINS.filter((s) => s.unlock === 'free').map((s) => s.id); // 以后按玩家拥有的算
export const skinKey = (uid: string) => `skin:${uid}`;
export function parsePrefs(v: any): SkinPrefs { try { const o = typeof v === 'string' ? JSON.parse(v) : v; return o && typeof o === 'object' ? o : {}; } catch { return {}; } }
// 这个玩法用哪套皮肤:玩法单独指定的 > 全部玩法的 > 默认深渊;没拥有的皮肤一律不算
export function skinFor(mode: string, prefs: SkinPrefs | null | undefined, owned: string[] = ownedSkins()): SkinId {
  const ok = (x: any) => isSkin(x) && owned.includes(x);
  const p = prefs || {};
  return ok(p[mode]) ? (p[mode] as SkinId) : ok(p['*']) ? (p['*'] as SkinId) : DEFAULT_SKIN;
}
