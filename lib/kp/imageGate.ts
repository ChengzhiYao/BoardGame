// 配图把关:KP 每回合都可能建议配图,这里只放行真正的关键时刻,避免"每个动作一张图"。
// 放行:进入新地点 / 怪物现身 / 关键实物证据 / 关键事件;普通环境图和 NPC 肖像要隔开几回合。
export async function allowImage(admin: any, roomId: string, round: number, type: string, newPlace: boolean): Promise<boolean> {
  const { data: recent } = await admin.from('images').select('image_type, turn_no').eq('room_id', roomId).order('turn_no', { ascending: false }).limit(20);
  const rows = (recent || []) as { image_type: string; turn_no: number }[];
  const last = rows[0]?.turn_no ?? -99;
  if (last >= round) return false; // 一回合最多一张
  const gap = round - last;
  if (type === 'monster_image') return true;                       // 怪物第一次露面,必画
  if (type === 'clue_evidence' || type === 'event_illustration') return gap >= 2;
  if (type === 'scene_image') {
    if (!rows.some((r) => r.image_type === 'scene_image')) return true; // 第一张场景图
    return newPlace && gap >= 2;                                   // 只有换到新地点才再画环境
  }
  if (type === 'npc_portrait') return gap >= 3;
  return gap >= 3;
}
