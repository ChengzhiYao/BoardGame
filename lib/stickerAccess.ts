// 某个玩家已经解锁的贴纸(服务端用):站长全有;其他人按累计签到次数算。
import { checkinLoot } from '@/lib/progress';
import { ALL_STICKERS, stickerOf } from '@/lib/stickers';
const ADMIN = () => (process.env.ADMIN_EMAIL || 'yxhzdm@gmail.com').toLowerCase();
export async function myStickers(admin: any, userId: string, email?: string | null): Promise<string[]> {
  if (email && email.toLowerCase() === ADMIN()) return ALL_STICKERS;
  try {
    const { count } = await admin.from('checkins').select('day', { count: 'exact', head: true }).eq('user_id', userId);
    return checkinLoot(count || 0).stickers;
  } catch { return []; }
}
// 发出来的是贴纸标记:没解锁的不让发(返回 false);不是贴纸返回 true
export async function stickerAllowed(admin: any, userId: string, email: string | null | undefined, text: string): Promise<boolean> {
  const st = stickerOf(text); if (!st) return !/^\[st:/.test(text.trim());
  return (await myStickers(admin, userId, email)).includes(`${st.group}/${st.i}`);
}
