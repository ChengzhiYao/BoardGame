// 身价段位:身价越高,头像框/名字/卡片越华丽。身价场、大厅、资料卡都可以用同一套。
export type TierId = 'commoner' | 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'sovereign';
export type Tier = { id: TierId; min: number; zh: string; en: string; color: string; glow: string };
export const TIERS: Tier[] = [
  { id: 'commoner', min: 0, zh: '平民', en: 'Commoner', color: '#9aa0a8', glow: 'rgba(154,160,168,.0)' },
  { id: 'bronze', min: 800, zh: '青铜', en: 'Bronze', color: '#d39a6a', glow: 'rgba(211,154,106,.45)' },
  { id: 'silver', min: 1500, zh: '白银', en: 'Silver', color: '#dfe6ee', glow: 'rgba(223,230,238,.5)' },
  { id: 'gold', min: 3000, zh: '黄金', en: 'Gold', color: '#f2cf6b', glow: 'rgba(242,207,107,.6)' },
  { id: 'platinum', min: 6000, zh: '铂金', en: 'Platinum', color: '#8fe3e0', glow: 'rgba(143,227,224,.6)' },
  { id: 'diamond', min: 12000, zh: '钻石', en: 'Diamond', color: '#b8a6ff', glow: 'rgba(184,166,255,.7)' },
  { id: 'sovereign', min: 25000, zh: '至尊', en: 'Sovereign', color: '#ff8a5b', glow: 'rgba(255,120,80,.75)' },
];
export function tierOf(price: number): Tier { let t = TIERS[0]; for (const x of TIERS) if ((price || 0) >= x.min) t = x; return t; }
export function nextTier(price: number): Tier | null { return TIERS.find((x) => x.min > (price || 0)) || null; }
export const tierIndex = (id: TierId) => TIERS.findIndex((t) => t.id === id);
