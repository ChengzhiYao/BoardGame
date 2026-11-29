// 玩家选的聊天气泡,存在 app_kv(key = bubble:<userId>,value = 气泡 id)。只在服务端用。
// 以后要是给 users 表加了 bubble 列,把这里换成读那一列就行,别处不用改。
export const bubbleKey = (uid: string) => `bubble:${uid}`;
export async function getBubbles(admin: any, ids: string[]): Promise<Record<string, string>> {
  const uniq = Array.from(new Set(ids.filter(Boolean)));
  if (!uniq.length) return {};
  try {
    const { data } = await admin.from('app_kv').select('key, value').in('key', uniq.map(bubbleKey));
    const out: Record<string, string> = {};
    for (const r of data || []) if (typeof r.value === 'string' && r.value) out[String(r.key).slice(7)] = r.value;
    return out;
  } catch { return {}; }
}
export async function getBubble(admin: any, id: string): Promise<string | null> { return (await getBubbles(admin, [id]))[id] || null; }
export async function setBubble(admin: any, id: string, bubble: string | null) {
  if (!bubble) await admin.from('app_kv').delete().eq('key', bubbleKey(id));
  else await admin.from('app_kv').upsert({ key: bubbleKey(id), value: bubble });
}
