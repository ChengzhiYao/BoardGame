// 一次性任务(做完一次就永久完成,入口消失)。完成记录存在 app_kv:quest:<任务>:<userId>。只在服务端用。
import { LINGER_URL } from '@/lib/linger/companion';
export const QUESTS = [
  { id: 'linger', bg: 'future' }, // 去 Linger 用同一个邮箱注册并建好 TA → 专属 3D 背景「星穹」
];
const qk = (id: string, uid: string) => `quest:${id}:${uid}`;
export async function questDone(admin: any, uid: string, id: string): Promise<boolean> {
  try { const { data } = await admin.from('app_kv').select('key').eq('key', qk(id, uid)).maybeSingle(); return !!data; } catch { return false; }
}
export async function markQuest(admin: any, uid: string, id: string) {
  await admin.from('app_kv').upsert({ key: qk(id, uid), value: { at: new Date().toISOString() } });
}
// 问 Linger:这个邮箱有没有账号、有没有建好 TA
export async function lingerStatus(email: string): Promise<{ ok: boolean; registered?: boolean; onboarded?: boolean }> {
  try {
    const r = await fetch(`${LINGER_URL}/api/mystnight/quest`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-linger-key': process.env.LINGER_BRIDGE_KEY || '' }, body: JSON.stringify({ email }), cache: 'no-store' });
    if (!r.ok) return { ok: false };
    const d = await r.json(); return { ok: !!d.ok, registered: !!d.registered, onboarded: !!d.onboarded };
  } catch { return { ok: false }; }
}
