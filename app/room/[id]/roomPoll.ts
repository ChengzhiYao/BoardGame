'use client';
// 省流量的轮询兜底(数据库免费版每月只有 5GB 流量)。
// 以前:每 4 秒把最多 300 条消息整份重拉一遍,或者整页重新渲染一遍。
// 现在:只拉上次之后新增的消息;整页刷新前先查几个很小的「时间戳」,有变化才刷新。
import { useEffect, useRef } from 'react';

type SB = any;

// 只取比手上最新一条更新的消息;每 15 次(约 1 分钟)顺带取最后 10 条,补上偶尔因为时间先后错过的。
export function useNewMessagePoll(supabase: SB, roomId: string, messages: any[], add: (rows: any[]) => void, ms = 4000) {
  const cur = useRef(messages); cur.current = messages;
  const addRef = useRef(add); addRef.current = add;
  useEffect(() => {
    let n = 0;
    const tick = async () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      n++;
      let latest = '';
      for (const m of cur.current) if (m?.created_at && m.created_at > latest) latest = m.created_at;
      const base = supabase.from('messages').select('*').eq('room_id', roomId);
      const { data } = !latest || n % 15 === 0
        ? await base.order('created_at', { ascending: false }).limit(latest ? 10 : 30)
        : await base.gt('created_at', latest).order('created_at', { ascending: true }).limit(100);
      const rows = (data || []).slice().sort((a: any, b: any) => (a.created_at < b.created_at ? -1 : 1));
      if (rows.length) addRef.current(rows);
    };
    const id = setInterval(tick, ms);
    return () => clearInterval(id);
  }, [supabase, roomId, ms]);
}

// 整页刷新的兜底:每隔几秒查房间/最新消息/状态表的时间戳(各几十字节),变了才 router.refresh()。
export function useRoomWatch(supabase: SB, roomId: string, refresh: () => void, stateTable?: string, ms = 4000) {
  const r = useRef(refresh); r.current = refresh;
  useEffect(() => {
    let last: string | null = null;
    const tick = async () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      const [a, b, c] = await Promise.all([
        supabase.from('rooms').select('updated_at').eq('id', roomId).maybeSingle(),
        supabase.from('messages').select('created_at').eq('room_id', roomId).order('created_at', { ascending: false }).limit(1),
        stateTable ? supabase.from(stateTable).select('updated_at').eq('room_id', roomId).maybeSingle() : Promise.resolve({ data: null }),
      ]);
      if (a.error && b.error) return;
      const fp = `${a.data?.updated_at || ''}|${b.data?.[0]?.created_at || ''}|${(c as any).data?.updated_at || ''}`;
      if (last !== null && fp !== last) r.current();
      last = fp;
    };
    tick();
    const id = setInterval(tick, ms);
    return () => clearInterval(id);
  }, [supabase, roomId, stateTable, ms]);
}
