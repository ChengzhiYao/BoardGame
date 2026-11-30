// 房间皮肤:所有游戏房间共用同一套外壳(顶栏 / 消息区 / 输入栏),外观可以换。
// 每个玩法有默认皮肤;玩家也可以选一个皮肤用到所有房间(存在 app_kv:skin:<userId>)。
// 以后加新皮肤:在这里加一项 + globals.css 里写 html[data-room-skin="<id>"] 那一套;要卖就把 unlock 改成 'paid' 并接上购买。
export type SkinId = 'cthulhu' | 'fog' | 'dossier';
export type Skin = { id: SkinId; zh: string; en: string; dzh: string; den: string; swatch: string[]; unlock: 'free' | 'paid' };
export const SKINS: Skin[] = [
  { id: 'cthulhu', zh: '深渊', en: 'The Deep', dzh: '墨绿深海、黄铜边框、触手攀在输入栏上', den: 'Abyssal green, tarnished brass, tentacles gripping the composer', swatch: ['#0b1714', '#1d4a3d', '#a08a55'], unlock: 'free' },
  { id: 'fog', zh: '雾汤', en: 'Fog Bowl', dzh: '冷雾缓缓飘过,一碗冒着热气的汤', den: 'Cold drifting fog and a steaming bowl', swatch: ['#0e1416', '#3c5458', '#c9d8d6'], unlock: 'free' },
  { id: 'dossier', zh: '卷宗', en: 'Case File', dzh: '牛皮纸卷宗、打字机字体、红色封条', den: 'Manila case file, typewriter text, red seal tape', swatch: ['#16110c', '#5a4228', '#a3322a'], unlock: 'free' },
];
// 各玩法默认皮肤(没写的玩法保持原样)
export const MODE_SKIN: Record<string, SkinId> = { coc: 'cthulhu', dnd: 'cthulhu', soup: 'fog', jbs: 'dossier', botc: 'dossier' };
export const isSkin = (x: any): x is SkinId => SKINS.some((s) => s.id === x);
export const skinKey = (uid: string) => `skin:${uid}`;
export function skinFor(mode: string, pick: string | null | undefined): SkinId | null { return isSkin(pick) ? pick : MODE_SKIN[mode] || null; }
