'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import ChatView, { type ChatMsg } from '@/components/ChatView';
import { FrameAvatar, LvTag } from '@/components/Progress';
import { titleOf } from '@/lib/progress';
import { getClientLang } from '@/lib/i18n';

// 这个账号不进公共大厅 / 玩家目录 / 好友图（只保留白名单好友功能，男友侧仍可见）。
const HIDDEN = 'hattieichinose@gmail.com';
const MODE_LABEL: Record<string, { zh: string; en: string }> = {
  coc: { zh: '调查跑团', en: 'Cthulhu' }, soup: { zh: '海龟汤', en: 'Soup' }, td: { zh: '真心话大冒险', en: 'Truth or Dare' },
  jbs: { zh: '剧本杀', en: 'Murder Mystery' }, botc: { zh: '血染钟楼', en: 'Bloodbound' }, mcc: { zh: '午夜猫诅咒', en: 'Cat Curse' },
  dnd: { zh: '龙与地下城', en: 'D&D' }, story: { zh: '讲故事', en: 'Storyteller' },
};
const MODE_EN: Record<string, string> = { coc: 'Call of Cthulhu', soup: 'Lateral Thinking', td: 'Truth or Dare', jbs: 'Murder Mystery', botc: 'Bloodbound', mcc: 'Midnight Cat Curse', dnd: 'D&D', story: 'Storyteller' };

type Msg = { text: string; ts: number; mine: boolean };
type Peer = { uid: string; name: string; roomId?: string; userId?: string; avatar?: string | null; loc?: string; mode?: string; frame?: string | null };
type Node = { id: string; name: string; lastSeen?: number | null; avatar?: string | null; loc?: string };
type Notif = { id: string; text: string; ts: number };

function anonId() {
  try { let v = localStorage.getItem('lobbyUid'); if (!v) { v = 'g_' + Math.random().toString(36).slice(2, 9); localStorage.setItem('lobbyUid', v); } return v; }
  catch { return 'g_' + Math.random().toString(36).slice(2, 9); }
}
function guestName() {
  try { const n = localStorage.getItem('name'); if (n && n.trim()) return n.trim(); } catch {}
  return '访客' + anonId().slice(-4);
}

function Avatar({ url, name, online, frame }: { url?: string | null; name: string; online?: boolean; frame?: string | null }) {
  return (
    <div className="relative shrink-0">
      {frame ? <FrameAvatar url={url} name={name} frame={frame} size={28} /> : url
        ? <img src={url} alt="" className="w-7 h-7 rounded-full object-cover border border-white/10" />
        : <span className="w-7 h-7 rounded-full bg-white/[0.06] flex items-center justify-center text-[11px] text-parchment">{(name || '?').slice(0, 1).toUpperCase()}</span>}
      {online && <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-green-400 border-2 border-fog" />}
    </div>
  );
}

function ago(ts?: number | null, en?: boolean) {
  if (!ts) return '';
  const m = Math.floor((Date.now() - ts) / 60000);
  if (m < 1) return en ? 'just now' : '刚刚'; if (m < 60) return m + (en ? 'm ago' : ' 分钟前');
  const h = Math.floor(m / 60); if (h < 24) return h + (en ? 'h ago' : ' 小时前');
  const d = Math.floor(h / 24); if (d < 30) return d + (en ? 'd ago' : ' 天前');
  const mo = Math.floor(d / 30); if (mo < 12) return mo + (en ? 'mo ago' : ' 个月前');
  return Math.floor(mo / 12) + (en ? 'y ago' : ' 年前');
}

export default function FriendDock() {
  const router = useRouter();
  const pathname = usePathname();
  const [en, setEn] = useState(false);
  useEffect(() => { let l: 'zh' | 'en' = 'zh'; if (pathname && pathname.startsWith('/en')) l = 'en'; else if (pathname && pathname.startsWith('/zh')) l = 'zh'; else { try { l = getClientLang(); } catch {} } setEn(l === 'en'); }, [pathname]);
  const L = (zh: string, e: string) => (en ? e : zh);
  const [me, setMe] = useState<{ uid: string; userId?: string; name: string; email: string | null; whitelisted: boolean; avatar?: string | null } | null>(null);
  // 在「我的」里换了聊天气泡,这里立刻跟着换
  useEffect(() => { const on = (e: any) => setMe((m) => (m ? ({ ...m, bubble: e?.detail || null } as any) : m)); window.addEventListener('mn-bubble', on); return () => window.removeEventListener('mn-bubble', on); }, []);
  const [tab, setTab] = useState<'friends' | 'online' | 'players' | 'messages' | 'lobby'>('online');
  const [open, setOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const inRoom = !!pathname && pathname.startsWith('/room/');
  // 大厅电脑版的悬浮面板：在这里放「恢复默认 / 保存排版」两个小按钮
  const [spaceOn, setSpaceOn] = useState(false);
  useEffect(() => { const f = () => setSpaceOn(!!(window as any).__mnSpace); f(); window.addEventListener('mn-space', f); return () => window.removeEventListener('mn-space', f); }, []);
  const layoutCmd = (a: 'reset' | 'save') => window.dispatchEvent(new CustomEvent('mn-layout', { detail: a }));
  const [dockMin, setDockMin] = useState(false);
  const [dockPos, setDockPos] = useState<{ x: number; y: number }>({ x: 12, y: 64 });
  const [myLoc, setMyLoc] = useState('');
  const [myMode, setMyMode] = useState('');
  const [playing, setPlaying] = useState<Record<string, { roomId: string; mode: string }>>({});
  const dragRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const [unread, setUnread] = useState(0);
  const [knockIn, setKnockIn] = useState<{ fromUid: string; fromName: string; fromUserId: string; roomId: string } | null>(null);
  const [knockOut, setKnockOut] = useState<{ roomId: string; name: string } | null>(null);
  const [knockBusy, setKnockBusy] = useState(false);
  const [playInvite, setPlayInvite] = useState<{ fromName: string; roomId: string; token: string; mode: string } | null>(null);
  const [piBusy, setPiBusy] = useState(false);
  const [tip, setTip] = useState('');

  const [roster, setRoster] = useState<string[]>([]);
  const [fOnline, setFOnline] = useState<Record<string, { roomId?: string }>>({});
  const [gMsgs, setGMsgs] = useState<Msg[]>([]);
  const [lobby, setLobby] = useState<{ msgs: ChatMsg[]; canPost: boolean; isAdmin: boolean; loaded: boolean }>({ msgs: [], canPost: false, isAdmin: false, loaded: false });
  const [lobbyText, setLobbyText] = useState('');
  const lobbyAt = useRef<string>('');
  const [gText, setGText] = useState('');

  const [people, setPeople] = useState<Peer[]>([]);
  const [lobbyById, setLobbyById] = useState<Record<string, { uid: string; name: string; roomId?: string; avatar?: string | null; loc?: string; mode?: string }>>({});
  const [peer, setPeer] = useState<Peer | null>(null);
  // 私聊对象的头像 / 头像框(在线列表里可能没有),打开时补一下
  const [peerInfo, setPeerInfo] = useState<{ avatar?: string | null; frame?: string | null; bubble?: string | null } | null>(null);
  useEffect(() => {
    setPeerInfo(null); const id = peer?.userId; if (!id) return; let on = true;
    fetch('/api/player?id=' + encodeURIComponent(id)).then((r) => r.json()).then((d) => { if (on && d?.ok) setPeerInfo({ avatar: d.avatar, frame: d.frame, bubble: d.bubble || null }); }).catch(() => {});
    return () => { on = false; };
  }, [peer?.userId]);
  const [dms, setDms] = useState<Record<string, { name: string; msgs: Msg[] }>>({});
  const [dmText, setDmText] = useState('');
  const [thread, setThread] = useState<Record<string, Msg[]>>({});
  const [inbox, setInbox] = useState<{ userId: string; name: string; unread: number; lastTs: number; lastText: string }[]>([]);
  const [threadGated, setThreadGated] = useState(false);

  const [dir, setDir] = useState<Node[] | null>(null);
  const [invited, setInvited] = useState<Record<string, 'sending' | 'ok' | string>>({});

  const [comps, setComps] = useState<{ id: string; name: string; avatar: string | null }[]>([]); // 你的 Linger 伴侣(游客也能私信)
  const [graph, setGraph] = useState<{ friends: Node[]; incoming: Node[]; outgoing: Node[] }>({ friends: [], incoming: [], outgoing: [] });
  const [addState, setAddState] = useState<Record<string, string>>({});

  const [notifs, setNotifs] = useState<Notif[]>([]);
  const [bellOpen, setBellOpen] = useState(false);
  const [seenTs, setSeenTs] = useState(0);
  const [profile, setProfile] = useState<any | null>(null);
  const [lfg, setLfg] = useState<any[]>([]);
  const [lfgOpen, setLfgOpen] = useState(false);
  const [lfgForm, setLfgForm] = useState(false);
  const [lfgGame, setLfgGame] = useState(''); const [lfgTimes, setLfgTimes] = useState(''); const [lfgNote, setLfgNote] = useState('');
  const [applyFor, setApplyFor] = useState<string | null>(null); const [applyMsg, setApplyMsg] = useState('');
  const [lfgExpand, setLfgExpand] = useState<string | null>(null);
  const [changelog, setChangelog] = useState<any[]>([]);
  const [clAdmin, setClAdmin] = useState(false);
  const [clOpen, setClOpen] = useState(false);
  const [clForm, setClForm] = useState(false);
  const [clOpenId, setClOpenId] = useState<string | null>(null);
  const [clTitle, setClTitle] = useState(''); const [clBody, setClBody] = useState('');
  const [clSeenTs, setClSeenTs] = useState<number>(() => { try { return Number(localStorage.getItem('cl_seen_ts') || 0); } catch { return 0; } });

  const fChan = useRef<any>(null);
  const lChan = useRef<any>(null);
  const roomRef = useRef<string | undefined>(undefined);
  const openRef = useRef(false);
  const peerRef = useRef<string | null>(null);
  const prevOnlineRef = useRef<Set<string> | null>(null);
  const dmSending = useRef(false);
  useEffect(() => { openRef.current = open; if (open) setUnread(0); }, [open]);
  useEffect(() => { peerRef.current = peer?.uid || null; }, [peer]);

  const roomId = (() => { const m = pathname && pathname.match(/^\/room\/([^/?#]+)/); return m ? m[1] : undefined; })();
  useEffect(() => { roomRef.current = roomId; }, [roomId]);

  function pushNotif(id: string, text: string) {
    setNotifs((prev) => (prev.some((n) => n.id === id) ? prev : [{ id, text, ts: Date.now() }, ...prev].slice(0, 30)));
  }

  // 身份
  useEffect(() => {
    let on = true;
    const anon = () => { if (on) { setMe({ uid: anonId(), name: guestName(), email: null, whitelisted: false }); setTab('online'); } };
    // Linger 伴侣:没登录也拿得到(游客会话),这样游客也能私信 TA
    fetch('/api/linger/my-companions').then((r) => r.json()).then((d) => {
      if (!on || !d?.companions?.length) return;
      setComps(d.companions);
      setMe((m) => (m && !m.userId && d.userId ? { ...m, userId: d.userId } : m));
    }).catch(() => {});
    fetch('/api/billing/status').then((r) => r.json()).then((d) => {
      if (!on) return;
      if (d && d.loggedIn && d.email) {
        const wl = !!d.whitelisted;
        setMe({ uid: d.email, userId: d.userId, name: String(d.email).split('@')[0], email: d.email, whitelisted: wl, avatar: d.avatarUrl || null, frame: d.frame || null, bubble: d.bubble || null, stickers: d.stickers || [] } as any);
        setTab(wl ? 'friends' : 'online');
        if (wl) {
          try { const k = 'mn_announce_at'; const last = Number(localStorage.getItem(k) || 0); if (Date.now() - last > 600000) { localStorage.setItem(k, String(Date.now())); fetch('/api/announce-online', { method: 'POST' }).catch(() => {}); } } catch {}
          fetch('/api/friends').then((x) => x.json()).then((fr) => { if (on) setRoster((fr.emails || []).filter((e: string) => e && e !== d.email)); }).catch(() => {});
        }
        loadGraph();
      } else anon();
    }).catch(anon);
    return () => { on = false; };
  }, []);

  // 白名单好友频道：在线状态 + 群聊
  useEffect(() => {
    if (!me || !me.whitelisted) return;
    const supabase = createClient();
    const ch = supabase.channel('friend-dock', { config: { presence: { key: me.email! } } });
    fChan.current = ch;
    fetch('/api/group-chat?channel=whitelist').then((r) => r.json()).then((d) => { if (d.messages) setGMsgs(d.messages.map((m: any) => ({ text: m.text, ts: m.ts, mine: m.mine }))); }).catch(() => {});
    const sync = () => { const st = ch.presenceState() as Record<string, any[]>; const map: Record<string, { roomId?: string }> = {}; Object.keys(st).forEach((key) => { if (key === me.email) return; const meta = (st[key] && st[key][0]) || {}; map[key] = { roomId: meta.roomId }; }); setFOnline(map); };
    ch.on('presence', { event: 'sync' }, sync);
    ch.on('broadcast', { event: 'msg' }, (p: any) => { const m = (p && p.payload) || {}; if (m.from === me.email) return; setGMsgs((prev) => [...prev.slice(-59), { text: m.text, ts: m.ts, mine: false }]); if (!openRef.current) setUnread((u) => u + 1); });
    ch.subscribe((s: string) => { if (s === 'SUBSCRIBED') ch.track({ name: me.name, roomId: roomRef.current, ts: Date.now() }); });
    return () => { try { supabase.removeChannel(ch); } catch {} fChan.current = null; };
  }, [me]);

  // 公共大厅：在线玩家 + 私聊（hattie 除外）
  useEffect(() => {
    if (!me || me.email === HIDDEN) return;
    const supabase = createClient();
    const ch = supabase.channel('lobby', { config: { presence: { key: me.uid } } });
    lChan.current = ch;
    const sync = () => {
      const st = ch.presenceState() as Record<string, any[]>;
      const list: Peer[] = []; const byId: Record<string, { uid: string; name: string; roomId?: string; avatar?: string | null; loc?: string; mode?: string }> = {};
      Object.keys(st).forEach((key) => {
        const meta = (st[key] && st[key][0]) || {};
        if (meta.userId && key !== me.uid) byId[meta.userId] = { uid: key, name: meta.name || '访客', roomId: meta.roomId, avatar: meta.avatar, frame: meta.frame, loc: meta.loc, mode: meta.mode };
        if (key === me.uid) return;
        if (meta.email === HIDDEN) return;
        list.push({ uid: key, name: meta.name || '访客', roomId: meta.roomId, userId: meta.userId, avatar: meta.avatar, frame: meta.frame, loc: meta.loc, mode: meta.mode });
      });
      setPeople(list); setLobbyById(byId);
    };
    ch.on('presence', { event: 'sync' }, sync);
    ch.on('broadcast', { event: 'dm' }, (p: any) => {
      const m = (p && p.payload) || {}; if (m.to !== me.uid) return;
      setDms((prev) => { const c = prev[m.from] || { name: m.fromName || '访客', msgs: [] }; return { ...prev, [m.from]: { name: m.fromName || c.name, msgs: [...c.msgs.slice(-59), { text: m.text, ts: m.ts, mine: false }] } }; });
      if (!openRef.current || peerRef.current !== m.from) setUnread((u) => u + 1);
    });
    ch.on('broadcast', { event: 'dm-ping' }, (p: any) => {
      const m = (p && p.payload) || {};
      if (m.to && me.userId && m.to === me.userId) loadInbox();
    });
    // 敲门：有人申请加入我所在的房间
    ch.on('broadcast', { event: 'knock' }, (p: any) => {
      const m = (p && p.payload) || {};
      if (!m.roomId || m.roomId !== roomRef.current) return;
      if (!me.userId || m.fromUserId === me.userId) return;
      setKnockIn({ fromUid: m.fromUid, fromName: m.fromName || '玩家', fromUserId: m.fromUserId, roomId: m.roomId });
    });
    // 敲门回复：房主同意/拒绝了我的申请
    ch.on('broadcast', { event: 'knock-reply' }, (p: any) => {
      const m = (p && p.payload) || {};
      if (m.toUid !== me.uid) return;
      setKnockOut(null);
      if (m.ok && m.roomId) { router.push('/room/' + m.roomId); }
      else { pushNotif('knockno:' + Date.now(), m.reason === 'full' ? (en ? 'Room is full' : '房间已满') : (en ? 'Request declined' : '对方拒绝了你的加入申请')); }
    });
    // 好友邀请我一起玩
    ch.on('broadcast', { event: 'play-invite' }, (p: any) => {
      const m = (p && p.payload) || {};
      if (m.toUid !== me.uid || !m.token) return;
      setPlayInvite({ fromName: m.fromName || '好友', roomId: m.roomId, token: m.token, mode: m.mode || '' });
    });
    ch.subscribe((s: string) => { if (s === 'SUBSCRIBED') ch.track({ uid: me.uid, userId: me.userId, name: me.name, email: me.email, avatar: me.avatar, frame: (me as any).frame, loc: myLoc, mode: myMode, roomId: roomRef.current, ts: Date.now() }); });
    return () => { try { supabase.removeChannel(ch); } catch {} lChan.current = null; };
  }, [me]);

  useEffect(() => {
    if (!me) return;
    if (fChan.current && me.whitelisted) fChan.current.track({ name: me.name, roomId, ts: Date.now() }).catch(() => {});
    if (lChan.current && me.email !== HIDDEN) lChan.current.track({ uid: me.uid, userId: me.userId, name: me.name, email: me.email, avatar: me.avatar, frame: (me as any).frame, loc: myLoc, mode: myMode, roomId, ts: Date.now() }).catch(() => {});
  }, [roomId, me, myLoc, myMode]);

  // 好友图轮询
  async function loadGraph() { try { const r = await fetch('/api/friends/graph'); const d = await r.json(); setGraph({ friends: d.friends || [], incoming: d.incoming || [], outgoing: d.outgoing || [] }); } catch {} }
  useEffect(() => { if (!me || !me.email) return; const id = setInterval(loadGraph, 20000); return () => clearInterval(id); }, [me]);
  useEffect(() => { if (!me || !me.email) return; loadInbox(); const id = setInterval(loadInbox, 8000); return () => clearInterval(id); }, [me]);
  useEffect(() => { if (!me || !me.email || me.email === HIDDEN) return; loadLfg(); const id = setInterval(loadLfg, 30000); return () => clearInterval(id); }, [me]);
  useEffect(() => { if (!me) return; loadChangelog(); const id = setInterval(loadChangelog, 120000); return () => clearInterval(id); }, [me]);
  useEffect(() => { if (!me?.userId || !peer?.userId) return; const id = setInterval(() => loadThread(peer.userId!), 6000); return () => clearInterval(id); }, [me, peer]);
  useEffect(() => { const mq = window.matchMedia('(min-width: 1024px)'); const on = () => setIsDesktop(mq.matches); on(); mq.addEventListener('change', on); return () => mq.removeEventListener('change', on); }, []);
  useEffect(() => { try { if (localStorage.getItem('dockMin') === '1') setDockMin(true); const pp = localStorage.getItem('dockPos'); if (pp) { const o = JSON.parse(pp); if (typeof o?.x === 'number' && typeof o?.y === 'number') setDockPos(o); } } catch {} }, []);
  useEffect(() => { try { localStorage.setItem('dockMin', dockMin ? '1' : '0'); } catch {} }, [dockMin]);
  useEffect(() => { try { localStorage.setItem('dockPos', JSON.stringify(dockPos)); } catch {} }, [dockPos]);
  useEffect(() => { fetch('/api/geo').then((r) => r.json()).then((d) => setMyLoc(d?.label || '')).catch(() => {}); }, []);
  useEffect(() => { if (!roomId) { setMyMode(''); return; } fetch('/api/room-mode?id=' + encodeURIComponent(roomId)).then((r) => r.json()).then((d) => setMyMode(d?.mode || '')).catch(() => {}); }, [roomId]);
  useEffect(() => {
    if (!me) return;
    const run = () => {
      const ids = Array.from(new Set([...people.map((p) => p.userId), ...graph.friends.map((f) => f.id)].filter(Boolean))) as string[];
      if (!ids.length) { setPlaying({}); return; }
      fetch('/api/playing', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids }) }).then((r) => r.json()).then((d) => setPlaying(d?.map || {})).catch(() => {});
    };
    run(); const id = setInterval(run, 10000); return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, people, graph.friends]);
  function startDrag(e: any) { if (!isDesktop) return; if (e.target && e.target.closest && e.target.closest('button,input,textarea,a')) return; try { e.currentTarget.setPointerCapture(e.pointerId); } catch {} dragRef.current = { x: e.clientX, y: e.clientY, px: dockPos.x, py: dockPos.y }; }
  function onDragMove(e: any) { const d = dragRef.current; if (!d) return; const x = Math.max(0, Math.min(window.innerWidth - 120, d.px + (e.clientX - d.x))); const y = Math.max(0, Math.min(window.innerHeight - 60, d.py + (e.clientY - d.y))); setDockPos({ x, y }); }
  function endDrag() { dragRef.current = null; }

  // 好友上线 → 推送通知（首个 sync 不通知）
  useEffect(() => {
    if (!me || !me.email) return;
    const cur = new Set<string>();
    const label: Record<string, string> = {};
    graph.friends.forEach((f) => { if (lobbyById[f.id]) { cur.add('g:' + f.id); label['g:' + f.id] = f.name; } });
    roster.forEach((e) => { if (fOnline[e]) { cur.add('w:' + e); label['w:' + e] = e.split('@')[0]; } });
    const prev = prevOnlineRef.current;
    if (prev) cur.forEach((k) => { if (!prev.has(k)) pushNotif('on:' + k + ':' + Math.floor(Date.now() / 60000), (en ? `${label[k]} is online` : `${label[k]} 上线了`)); });
    prevOnlineRef.current = cur;
  }, [lobbyById, fOnline, graph.friends, roster, me]);

  // 收到好友请求 → 通知
  useEffect(() => { graph.incoming.forEach((r) => pushNotif('req:' + r.id, (en ? `${r.name} sent you a friend request` : `${r.name} 请求加你好友`))); }, [graph.incoming]);

  function sendGroup() { const t = gText.trim(); if (!t || !fChan.current || !me) return; fChan.current.send({ type: 'broadcast', event: 'msg', payload: { from: me.email, fromName: me.name, text: t, ts: Date.now() } }); setGMsgs((prev) => [...prev.slice(-59), { text: t, ts: Date.now(), mine: true }]); setGText(''); fetch('/api/group-chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ channel: 'whitelist', text: t }) }).catch(() => {}); }
  function openDm(p: Peer) {
    if (me?.userId && p.userId) { openThread(p.userId, p.name, p); return; }
    setDms((prev) => (prev[p.uid] ? prev : { ...prev, [p.uid]: { name: p.name, msgs: [] } })); setPeer(p); setTab('online');
  }
  function openThread(userId: string, name: string, p?: Peer) {
    setThreadGated(false);
    setPeer({ uid: p?.uid || ('u:' + userId), name, userId, roomId: p?.roomId });
    setTab('online'); setOpen(true); setBellOpen(false);
    setInbox((prev) => prev.map((t) => (t.userId === userId ? { ...t, unread: 0 } : t)));
    loadThread(userId);
  }
  async function loadThread(userId: string) {
    try { const r = await fetch('/api/dm?with=' + encodeURIComponent(userId)); const d = await r.json(); setThread((prev) => ({ ...prev, [userId]: d.messages || [] })); } catch {}
  }
  async function loadInbox() { try { const r = await fetch('/api/dm/inbox'); const d = await r.json(); setInbox(d.threads || []); } catch {} }
  async function sendDbDm(userId: string, raw?: string) {
    const t = (raw ?? dmText).trim(); if (!t || dmSending.current) return;
    dmSending.current = true; if (raw === undefined) setDmText('');
    const r = await fetch('/api/dm', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ toUserId: userId, text: t }) }).catch(() => null);
    if (r && r.ok) { setThread((prev) => ({ ...prev, [userId]: [...(prev[userId] || []), { text: t, ts: Date.now(), mine: true }] })); loadInbox(); try { lChan.current?.send({ type: 'broadcast', event: 'dm-ping', payload: { to: userId, from: me?.userId, ts: Date.now() } }); } catch {} fetch('/api/linger/dm-reply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ toUserId: userId }) }).then((x) => x.json()).then((d) => { if (d?.replies) { loadThread(userId); loadInbox(); } }).catch(() => {}); }
    else { if (raw === undefined) setDmText(t); if (r && r.status === 403) setThreadGated(true); }
    dmSending.current = false;
  }
  function showTip(t: string) { setTip(t); setTimeout(() => setTip(''), 2400); }
  async function invitePlay(opts: { uid?: string; userId?: string; name: string; online: boolean }) {
    if (!me) return;
    if (opts.online && opts.uid) {
      if (!roomId) { showTip(en ? 'Join a game first, then invite' : '先进入一个游戏，再邀请好友'); return; }
      try {
        const r = await fetch('/api/rooms/my-token?id=' + encodeURIComponent(roomId)); const d = await r.json().catch(() => ({}));
        if (!d.token) { showTip(en ? 'Could not get invite' : '获取邀请失败'); return; }
        lChan.current?.send({ type: 'broadcast', event: 'play-invite', payload: { toUid: opts.uid, roomId, token: d.token, mode: d.mode || myMode, fromName: me.name } });
        showTip(en ? `Invited ${opts.name}` : `已邀请 ${opts.name} 加入`);
      } catch { showTip(en ? 'Failed' : '邀请失败'); }
    } else if (opts.userId) {
      showTip(en ? `Emailing ${opts.name}…` : `正在邮件邀请 ${opts.name}…`);
      try { const r = await fetch('/api/friends/invite-email', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: opts.userId }) }); const d = await r.json().catch(() => ({})); showTip(r.ok && d.ok ? (en ? `Emailed ${opts.name}` : `已邮件邀请 ${opts.name} 上线`) : (en ? 'Failed' : '邀请失败')); } catch { showTip(en ? 'Failed' : '邀请失败'); }
    }
  }
  async function acceptPlayInvite() {
    const pi = playInvite; if (!pi) return; setPiBusy(true);
    try { const r = await fetch('/api/rooms/join', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: pi.token }) }); const d = await r.json().catch(() => ({}));
      if (r.ok && d.roomId) { setPlayInvite(null); router.push('/room/' + d.roomId); } else { showTip(d.error || (en ? 'Could not join' : '无法加入')); setPiBusy(false); } }
    catch { showTip(en ? 'Network error' : '网络错误'); setPiBusy(false); }
  }
  function requestJoin(rid: string, name: string) {
    if (!rid || !lChan.current || !me) return;
    if (!me.email || !me.userId) { setOpen(true); setTab('online'); pushNotif('needlogin:' + Date.now(), en ? 'Log in to join a game' : '登录后才能加入游戏'); return; }
    lChan.current.send({ type: 'broadcast', event: 'knock', payload: { roomId: rid, fromUid: me.uid, fromUserId: me.userId, fromName: me.name } });
    setKnockOut({ roomId: rid, name });
  }
  async function replyKnock(accept: boolean) {
    const k = knockIn; if (!k) return; setKnockBusy(true);
    let ok = false, reason = '';
    if (accept) {
      try { const r = await fetch('/api/rooms/knock', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ roomId: k.roomId, userId: k.fromUserId }) }); const d = await r.json().catch(() => ({})); ok = !!(r.ok && d.ok); reason = d.reason || ''; } catch {}
    }
    try { lChan.current?.send({ type: 'broadcast', event: 'knock-reply', payload: { toUid: k.fromUid, ok, roomId: k.roomId, reason } }); } catch {}
    setKnockBusy(false); setKnockIn(null);
  }
  function sendDm(raw?: string) { const t = (raw ?? dmText).trim(); if (!t || !lChan.current || !me || !peer) return; const _pid = peer.userId; const _isFriend = !!_pid && graph.friends.some((f) => f.id === _pid); const _gated = !!me.email && me.email !== HIDDEN && !!_pid && !_isFriend; const _sent = (dms[peer.uid]?.msgs || []).filter((m) => m.mine).length; if (_gated && _sent >= 1) return; lChan.current.send({ type: 'broadcast', event: 'dm', payload: { to: peer.uid, from: me.uid, fromName: me.name, text: t, ts: Date.now() } }); setDms((prev) => { const c = prev[peer.uid] || { name: peer.name, msgs: [] }; return { ...prev, [peer.uid]: { name: c.name, msgs: [...c.msgs.slice(-59), { text: t, ts: Date.now(), mine: true }] } }; }); if (raw === undefined) setDmText(''); }

  async function loadChangelog() { try { const r = await fetch('/api/changelog'); const d = await r.json(); setChangelog(d.entries || []); setClAdmin(!!d.isAdmin); } catch {} }
  async function createCl() { if (!clTitle.trim() && !clBody.trim()) return; await fetch('/api/changelog', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: clTitle, body: clBody }) }).catch(() => {}); setClTitle(''); setClBody(''); setClForm(false); loadChangelog(); }
  async function delCl(id: string) { await fetch('/api/changelog?id=' + id, { method: 'DELETE' }).catch(() => {}); loadChangelog(); }
  function markClSeen() { const top = changelog[0]?.ts || Date.now(); try { localStorage.setItem('cl_seen_ts', String(top)); } catch {} setClSeenTs(top); }
  async function loadLfg() { try { const r = await fetch('/api/lfg'); const d = await r.json(); setLfg(d.posts || []); } catch {} }
  async function createLfg() { if (!lfgGame.trim() && !lfgNote.trim()) return; await fetch('/api/lfg', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ game: lfgGame, times: lfgTimes, note: lfgNote }) }).catch(() => {}); setLfgGame(''); setLfgTimes(''); setLfgNote(''); setLfgForm(false); loadLfg(); }
  async function closeLfg(id: string) { await fetch('/api/lfg?id=' + id, { method: 'DELETE' }).catch(() => {}); loadLfg(); }
  async function applyLfg(id: string) { await fetch('/api/lfg/apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ postId: id, message: applyMsg }) }).catch(() => {}); setApplyFor(null); setApplyMsg(''); loadLfg(); }
  // 别的页面（排行榜、每日一汤榜、大厅）点玩家名字 → 打开这张资料卡（加好友 / 私聊）
  useEffect(() => { const f = (e: any) => { const id = e?.detail?.id; if (id) openProfile(id); }; window.addEventListener('mn-profile', f); return () => window.removeEventListener('mn-profile', f); });
  // 大厅(公共频道):打开时每 4 秒拉一次新消息
  const lobbyOn = tab === 'lobby' && (open || isDesktop) && !(isDesktop && dockMin);
  async function loadLobby(full = false) {
    try {
      const q = !full && lobbyAt.current ? `&after=${encodeURIComponent(lobbyAt.current)}` : '';
      const d = await fetch(`/api/group-chat?channel=public${q}`, { cache: 'no-store' }).then((r) => r.json());
      const lastAt = (d.messages || []).slice(-1)[0]?.at; if (lastAt) lobbyAt.current = lastAt;
      const got: ChatMsg[] = (d.messages || []).map((m: any) => ({ id: m.id, text: m.text, ts: m.ts, mine: m.mine, name: m.name, avatar: m.avatar, userId: m.userId, at: m.at, level: m.level, frame: m.frame, bubble: m.bubble } as any));
      setLobby((L0) => {
        const base = full ? [] : L0.msgs.filter((m) => !(m.pending && got.some((g) => g.mine && g.text === m.text)));
        const seen = new Set(base.map((m) => m.id));
        return { msgs: [...base, ...got.filter((g) => !seen.has(g.id))].slice(-200), canPost: !!d.canPost, isAdmin: !!d.isAdmin, loaded: true };
      });
    } catch {}
  }
  useEffect(() => { if (!lobbyOn) return; if (!lobby.loaded) lobbyAt.current = ''; loadLobby(!lobby.loaded); const t = setInterval(() => loadLobby(false), 4000); return () => clearInterval(t); }, [lobbyOn]); // eslint-disable-line react-hooks/exhaustive-deps
  async function sendLobby(raw?: string) {
    const t = (raw ?? lobbyText).trim(); if (!t) return;
    const tmp = 'tmp' + Date.now(); if (raw === undefined) setLobbyText('');
    setLobby((L0) => ({ ...L0, msgs: [...L0.msgs, { id: tmp, text: t, ts: Date.now(), mine: true, name: me?.name, avatar: me?.avatar, frame: (me as any)?.frame, bubble: (me as any)?.bubble, userId: me?.userId, pending: true } as any] }));
    try {
      const r = await fetch('/api/group-chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ channel: 'public', text: t }) });
      const d = await r.json().catch(() => ({}));
      if (!d.ok) {
        setLobby((L0) => ({ ...L0, msgs: L0.msgs.map((m) => (m.id === tmp ? { ...m, pending: false, failed: true } : m)) }));
        const why: Record<string, string> = { login: L('登录后才能在大厅说话', 'Log in to chat in the lobby'), slow: L('说得太快了,歇几秒', 'Slow down a little'), rate: L('10 分钟内说得太多了,一会儿再来', 'Too many messages — try again in a bit'), sticker: L('这个贴纸还没解锁', "You haven't unlocked that sticker"), link: L('大厅里不能发外部链接', 'No outside links in the lobby'), blocked: L('这条消息没通过审核', "That message wasn't allowed"), muted: L('你暂时被禁言了', 'You are muted for now') };
        setTip(why[d.reason] || L('没发出去,再试一次', 'Not sent — try again')); setTimeout(() => setTip(''), 3000);
      } else loadLobby(false);
    } catch { setLobby((L0) => ({ ...L0, msgs: L0.msgs.map((m) => (m.id === tmp ? { ...m, pending: false, failed: true } : m)) })); }
  }
  async function lobbyAdmin(action: 'delete' | 'mute', m: ChatMsg) {
    await fetch('/api/group-chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ channel: 'public', action, id: m.id, userId: m.userId, hours: 24 }) }).catch(() => {});
    if (action === 'delete') setLobby((L0) => ({ ...L0, msgs: L0.msgs.filter((x) => x.id !== m.id) }));
    setTip(action === 'delete' ? L('已删除', 'Deleted') : L('已禁言 24 小时', 'Muted for 24h')); setTimeout(() => setTip(''), 2000);
  }

  function openProfile(id: string) {
    setProfile({ loading: true });
    fetch('/api/player?id=' + encodeURIComponent(id)).then(async (r) => { const d = await r.json().catch(() => ({})); setProfile(d && d.ok ? d : { error: true, why: r.status === 401 ? 'login' : d?.reason === 'notfound' ? 'guest' : '' }); }).catch(() => setProfile({ error: true }));
  }
  async function loadDir() { try { const r = await fetch('/api/players'); const d = await r.json(); setDir(d.players || []); const inv: Record<string, 'ok'> = {}; (d.invitedIds || []).forEach((id: string) => { inv[id] = 'ok'; }); setInvited((p) => ({ ...inv, ...p })); } catch { setDir([]); } }
  async function invite(id: string) {
    setInvited((p) => ({ ...p, [id]: 'sending' }));
    try {
      const r = await fetch('/api/invite', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ toUserId: id }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.ok) { setInvited((p) => ({ ...p, [id]: 'ok' })); return; }
      const det = String(d.detail || '').toLowerCase();
      const sendHint = det.includes('not verified') || det.includes('verify') ? L('域名未验证', 'Not verified') : det.includes('own email') || det.includes('testing emails') ? L('域名未验证(只能发你自己)', 'Not verified (own email only)') : det.includes('api key') || det.includes('unauthor') ? L('Key无效', 'Invalid key') : L('发送失败', 'Send failed');
      const msg = d.reason === 'dup' ? L('刚邀请过', 'Invited recently') : d.reason === 'limit' ? L('今日上限', 'Daily limit') : d.reason === 'no_provider' ? L('邮件未配置', 'Email not set up') : d.reason === 'send_failed' ? sendHint : L('失败', 'Failed');
      setInvited((p) => ({ ...p, [id]: msg }));
    } catch { setInvited((p) => ({ ...p, [id]: L('失败', 'Failed') })); }
  }
  async function addFriend(id: string) {
    setAddState((p) => ({ ...p, [id]: '...' }));
    try { const r = await fetch('/api/friends/request', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ toUserId: id }) }); const d = await r.json().catch(() => ({})); if (r.ok && d.ok) { setAddState((p) => ({ ...p, [id]: d.accepted ? L('已成为好友', 'Now friends') : L('已发送', 'Sent') })); loadGraph(); } else setAddState((p) => ({ ...p, [id]: d.reason === 'db' ? L('需建表', 'Run SQL') : L('失败', 'Failed') })); }
    catch { setAddState((p) => ({ ...p, [id]: L('失败', 'Failed') })); }
  }
  async function respondReq(fromUserId: string, accept: boolean) {
    try { await fetch('/api/friends/respond', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fromUserId, accept }) }); setNotifs((prev) => prev.filter((n) => n.id !== 'req:' + fromUserId)); loadGraph(); } catch {}
  }

  if (pathname && (pathname.startsWith('/companion') || pathname.startsWith('/tonight'))) return null; // 陪伴页全屏聊天，不显示社交浮窗
  if (!me) return null;
  const showFriends = !!me.email;              // 任何登录账号都有好友
  const showOnline = me.email !== HIDDEN;
  const showPlayers = !!me.email && me.email !== HIDDEN;
  const showLfg = !!me.email && me.email !== HIDDEN;
  const clHasNew = changelog.length > 0 && changelog[0].ts > clSeenTs;
  const activeDm = peer ? dms[peer.uid] : null;

  const friendIds = new Set(graph.friends.map((f) => f.id));
  const outIds = new Set(graph.outgoing.map((f) => f.id));
  const inIds = new Set(graph.incoming.map((f) => f.id));

  const anyFriendOnline = roster.some((e) => fOnline[e]) || graph.friends.some((f) => lobbyById[f.id]);
  const anyOnline = people.length > 0 || anyFriendOnline;
  const dmUnread = inbox.reduce((a, t) => a + t.unread, 0);
  const unseen = notifs.filter((n) => n.ts > seenTs).length + graph.incoming.length + dmUnread + unread;
  const peopleBadge = dmUnread + graph.incoming.length + unread;

  const messagesBody = (
          <div className="max-h-72 overflow-y-auto px-3 py-2 space-y-2">
            {inbox.filter((t) => t.unread > 0).map((t) => (
              <div key={'dm' + t.userId} className="flex items-center gap-1.5 text-xs">
                <span className="truncate flex-1">💬 <b>{t.name}</b> {en ? 'sent ' : '发来 '}{t.unread}{en ? ' msgs' : ' 条消息'}</span>
                <button onClick={() => openThread(t.userId, t.name)} className="px-2 py-0.5 rounded-xl bg-[#7d1d1d] hover:bg-[#8e2323] text-parchment shrink-0">{L('查看', 'View')}</button>
              </div>
            ))}
            {graph.incoming.map((r) => (
              <div key={'bi' + r.id} className="flex items-center gap-1.5 text-xs">
                <span className="truncate flex-1"><b>{r.name}</b>{en ? ' sent you a friend request' : ' 请求加你好友'}</span>
                <button onClick={() => respondReq(r.id, true)} className="px-2 py-0.5 rounded-xl bg-green-700/70 hover:bg-green-700 text-parchment shrink-0">{L('同意', 'Accept')}</button>
                <button onClick={() => respondReq(r.id, false)} className="px-2 py-0.5 rounded-xl bg-[#0e0f13]/70 border border-white/10 text-parchment/60 shrink-0">{L('拒绝', 'Decline')}</button>
              </div>
            ))}
            {notifs.filter((n) => !n.id.startsWith('req:')).length > 0 && (
              <div className="flex justify-end -mb-1"><button onClick={() => setNotifs((prev) => prev.filter((x) => x.id.startsWith('req:')))} className="text-[10px] text-parchment/40 hover:text-parchment/70">{L('清空', 'Clear all')}</button></div>
            )}
            {notifs.filter((n) => !n.id.startsWith('req:')).map((n) => {
              const d = new Date(n.ts); const today = new Date(); const sameDay = d.toDateString() === today.toDateString();
              const stamp = sameDay ? d.toLocaleTimeString(en ? 'en-US' : 'zh-CN', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString(en ? 'en-US' : 'zh-CN', { month: 'numeric', day: 'numeric' }) + ' ' + d.toLocaleTimeString(en ? 'en-US' : 'zh-CN', { hour: '2-digit', minute: '2-digit' });
              return (
                <div key={n.id} className="group text-xs text-parchment/80 flex items-baseline gap-1.5">
                  <span className="flex-1 min-w-0">🟢 {n.text}</span>
                  <span className="text-[10px] text-parchment/40 shrink-0">{stamp}</span>
                  <button onClick={() => setNotifs((prev) => prev.filter((x) => x.id !== n.id))} title={L('删除', 'Dismiss')} className="text-parchment/30 hover:text-parchment/80 shrink-0 leading-none">×</button>
                </div>
              );
            })}
            {graph.incoming.length === 0 && dmUnread === 0 && notifs.filter((n) => !n.id.startsWith('req:')).length === 0 && <div className="text-xs text-parchment/35 py-6 text-center">{L('暂无消息', 'No messages')}</div>}
          </div>
  );
  const lfgBody = (
    <div className="w-72 rounded-2xl border border-white/10 bg-[#121318] backdrop-blur shadow-2xl overflow-hidden flex flex-col max-h-[42vh]">
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/10 text-sm shrink-0">
        <span className="text-parchment/80">{L('找队友', 'Find players')}</span>
        <button onClick={() => setLfgForm((v) => !v)} className="text-xs px-2 py-0.5 rounded-xl bg-[#7d1d1d] hover:bg-[#8e2323] text-parchment">{lfgForm ? L('取消', 'Cancel') : L('＋ 发公告', '+ Post')}</button>
      </div>
      {lfgForm && (
        <div className="px-3 py-2 border-b border-white/10 space-y-1.5 shrink-0">
          <input value={lfgGame} onChange={(e) => setLfgGame(e.target.value)} placeholder={L('想玩什么游戏（如 剧本杀/海龟汤）', 'What game? (e.g. Murder Mystery)')} className="w-full px-2.5 py-1.5 rounded-xl bg-[#0e0f13] border border-white/10 text-parchment placeholder:text-parchment/30 text-xs outline-none focus:border-[#c9a96e]/50" />
          <input value={lfgTimes} onChange={(e) => setLfgTimes(e.target.value)} placeholder={L('常在线时间（如 晚上 8-11 点）', 'Usual online time (e.g. 8–11pm)')} className="w-full px-2.5 py-1.5 rounded-xl bg-[#0e0f13] border border-white/10 text-parchment placeholder:text-parchment/30 text-xs outline-none focus:border-[#c9a96e]/50" />
          <textarea value={lfgNote} onChange={(e) => setLfgNote(e.target.value)} rows={2} placeholder={L('想找什么样的队友…', 'What players are you looking for…')} className="w-full px-2.5 py-1.5 rounded-xl bg-[#0e0f13] border border-white/10 text-parchment placeholder:text-parchment/30 text-xs outline-none focus:border-[#c9a96e]/50 resize-none" />
          <button onClick={createLfg} className="w-full py-1.5 rounded-xl bg-[#c9a96e]/20 hover:bg-white/10 text-parchment text-xs">{L('发布公告', 'Post')}</button>
        </div>
      )}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 py-2 space-y-2.5">
        {lfg.length === 0 && <div className="text-xs text-parchment/35 py-8 text-center">{L('还没有组队公告 · 发一个吧', 'No posts yet · create one')}</div>}
        {lfg.map((post) => (
          <div key={post.id} className="border border-white/10 rounded-xl px-2.5 py-2">
            <div className="flex items-center gap-2">
              <Avatar url={post.author.avatar} name={post.author.name} />
              <div className="flex-1 min-w-0 leading-tight"><div className="truncate text-sm">{post.author.name}</div><div className="text-[10px] text-parchment/35">{ago(post.ts)}</div></div>
              {post.mine && <button onClick={() => closeLfg(post.id)} className="text-[10px] text-parchment/40 hover:text-parchment shrink-0">{L('关闭', 'Close')}</button>}
            </div>
            <div className="text-xs mt-1 space-y-0.5">
              {post.game && <div className="text-parchment/90">🎮 {post.game}</div>}
              {post.times && <div className="text-parchment/60">🕘 {post.times}</div>}
              {post.note && <div className="text-parchment/70 whitespace-pre-wrap">{post.note}</div>}
            </div>
            <div className="mt-1.5">
              {post.mine ? (
                <button onClick={() => setLfgExpand((e) => (e === post.id ? null : post.id))} className="text-[11px] text-[#c9a96e] hover:text-parchment">{post.applicantCount}{L(' 人申请', ' applied')}{post.applicantCount > 0 ? (lfgExpand === post.id ? ' ▲' : ' ▼') : ''}</button>
              ) : post.applied ? <span className="text-[11px] text-green-400">{L('✓ 已申请', '✓ Applied')}</span>
                : applyFor === post.id ? (
                  <div className="flex gap-1.5">
                    <input value={applyMsg} onChange={(e) => setApplyMsg(e.target.value)} placeholder={L('留言（可选）', 'Message (optional)')} className="flex-1 min-w-0 px-2 py-1 rounded-xl bg-[#0e0f13] border border-white/10 text-parchment placeholder:text-parchment/30 text-xs outline-none focus:border-[#c9a96e]/50" />
                    <button onClick={() => applyLfg(post.id)} className="text-xs px-2 py-1 rounded-xl bg-[#7d1d1d] hover:bg-[#8e2323] text-parchment shrink-0">{L('提交', 'Submit')}</button>
                  </div>
                ) : <button onClick={() => { setApplyFor(post.id); setApplyMsg(''); }} className="text-xs px-2.5 py-0.5 rounded-xl bg-[#7d1d1d] hover:bg-[#8e2323] text-parchment">{L('申请', 'Apply')}</button>}
            </div>
            {post.mine && lfgExpand === post.id && (post.applicants || []).map((ap: any) => {
              const rel = friendIds.has(ap.id) ? 'friend' : outIds.has(ap.id) ? 'out' : inIds.has(ap.id) ? 'in' : 'none';
              return (
                <div key={ap.id} className="mt-2 rounded-xl bg-white/[0.03] border border-white/[0.07] px-2.5 py-2">
                  <button onClick={() => openProfile(ap.id)} className="flex items-center gap-2 w-full text-left">
                    <Avatar url={ap.avatar} name={ap.name} />
                    <div className="flex-1 min-w-0 leading-tight"><div className="text-[13px] text-parchment truncate">{ap.name}</div>{ap.message && <div className="text-[11px] text-parchment/55 truncate">{ap.message}</div>}</div>
                  </button>
                  <div className="mt-1.5 flex gap-1.5">
                    <button onClick={() => invitePlay({ userId: ap.id, name: ap.name, online: !!lobbyById[ap.id], uid: lobbyById[ap.id]?.uid })} className="flex-1 text-[11.5px] py-1 rounded-lg bg-[#7d1d1d] hover:bg-[#8e2323] text-parchment">{L('邀请一起玩', 'Invite to play')}</button>
                    <button onClick={() => openThread(ap.id, ap.name)} className="flex-1 text-[11.5px] py-1 rounded-lg bg-white/[0.07] hover:bg-white/10 text-parchment">{L('私聊', 'Message')}</button>
                    {rel === 'friend' ? <span className="flex-1 text-center text-[11.5px] py-1 text-green-400">{L('已是好友', 'Friends')}</span>
                      : rel === 'out' ? <span className="flex-1 text-center text-[11.5px] py-1 text-parchment/45">{L('已申请好友', 'Requested')}</span>
                      : rel === 'in' ? <button onClick={() => respondReq(ap.id, true)} className="flex-1 text-[11.5px] py-1 rounded-lg bg-green-700/70 hover:bg-green-700 text-parchment">{L('同意好友', 'Accept')}</button>
                      : <button onClick={() => addFriend(ap.id)} className="flex-1 text-[11.5px] py-1 rounded-lg bg-white/[0.07] hover:bg-white/10 text-parchment">{addState[ap.id] || L('加好友', 'Add friend')}</button>}
                  </div>
                </div>
              ); })}
            {post.mine && lfgExpand === post.id && post.applicantCount === 0 && <div className="text-[11px] mt-1 text-parchment/35">{L('还没有人申请', 'No applicants yet')}</div>}
          </div>
        ))}
      </div>
    </div>
  );
  const changelogBody = (
    <div onClick={() => clHasNew && markClSeen()} className="w-72 rounded-2xl border border-white/10 bg-[#121318] backdrop-blur shadow-2xl overflow-hidden flex flex-col max-h-[38vh]">
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/10 text-sm shrink-0">
        <span className="text-parchment/80 flex items-center gap-1.5">{L('更新公告', "What's new")}{clHasNew && <span className="text-[9px] px-1 py-0.5 rounded-xl bg-[#7d1d1d] text-parchment">NEW</span>}</span>
        {clAdmin && <button onClick={(e) => { e.stopPropagation(); setClForm((v) => !v); }} className="text-xs px-2 py-0.5 rounded-xl bg-[#7d1d1d] hover:bg-[#8e2323] text-parchment">{clForm ? L('取消', 'Cancel') : L('＋ 发布', '+ Post')}</button>}
      </div>
      {clForm && clAdmin && (
        <div className="px-3 py-2 border-b border-white/10 space-y-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
          <input value={clTitle} onChange={(e) => setClTitle(e.target.value)} placeholder={L('标题', 'Title')} className="w-full px-2.5 py-1.5 rounded-xl bg-[#0e0f13] border border-white/10 text-parchment placeholder:text-parchment/30 text-xs outline-none focus:border-[#c9a96e]/50" />
          <textarea value={clBody} onChange={(e) => setClBody(e.target.value)} rows={3} placeholder={L('更新内容…', 'Update details…')} className="w-full px-2.5 py-1.5 rounded-xl bg-[#0e0f13] border border-white/10 text-parchment placeholder:text-parchment/30 text-xs outline-none focus:border-[#c9a96e]/50 resize-none" />
          <button onClick={createCl} className="w-full py-1.5 rounded-xl bg-[#c9a96e]/20 hover:bg-white/10 text-parchment text-xs">{L('发布更新', 'Publish')}</button>
        </div>
      )}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 py-1">
        {changelog.length === 0 && <div className="text-xs text-parchment/35 py-8 text-center">{L('暂无更新', 'No updates yet')}</div>}
        {changelog.map((e) => {
          const open = clOpenId === e.id;
          const fresh = Date.now() - e.ts < 7 * 86400000;
          const clean = (t: string) => String(t || '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/^\s+/, '');
          return (
          <div key={e.id} className="border-b border-white/10 last:border-0">
            <button onClick={(ev) => { ev.stopPropagation(); setClOpenId(open ? null : e.id); if (clHasNew) markClSeen(); }} className="w-full flex items-start gap-1.5 py-1.5 text-left group">
              {e.ts > clSeenTs && <span className="w-1.5 h-1.5 mt-[7px] rounded-full bg-[#e06060] shrink-0" />}
              <span className={`text-[13px] leading-snug text-parchment flex-1 min-w-0 ${open ? '' : 'line-clamp-2'}`}>{clean(e.title) || L('更新', 'Update')}</span>
              {fresh && <span className="mt-[2px] text-[9px] font-semibold tracking-wide px-1.5 py-[1px] rounded-md bg-[#7d1d1d] text-parchment shrink-0">NEW</span>}
              <svg viewBox="0 0 12 12" className={`w-3 h-3 mt-[4px] text-parchment/40 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            <div className="flex items-center gap-2 -mt-1 pb-1.5 pl-3">
              <span className="text-[10px] text-parchment/35">{ago(e.ts, en)}</span>
              {clAdmin && open && <button onClick={(ev) => { ev.stopPropagation(); delCl(e.id); }} className="text-[10px] text-parchment/30 hover:text-[#e06060]">{L('删除', 'Delete')}</button>}
            </div>
            {open && e.body && <div className="text-xs text-parchment/70 whitespace-pre-wrap pb-2.5 leading-relaxed">{clean(e.body)}</div>}
          </div>
          );
        })}
      </div>
    </div>
  );
  function toggleBell() { setLfgOpen(false); setClOpen(false); setBellOpen((v) => { const nv = !v; if (nv) { setOpen(false); setSeenTs(Date.now()); } return nv; }); }
  function toggleDock() { setLfgOpen(false); setClOpen(false); setOpen((v) => { const nv = !v; if (nv) setBellOpen(false); return nv; }); }
  function toggleLfg() { setClOpen(false); setLfgOpen((v) => { const nv = !v; if (nv) { setOpen(false); setBellOpen(false); if (lfg.length === 0) loadLfg(); } return nv; }); }
  function toggleCl() { setLfgOpen(false); setClOpen((v) => { const nv = !v; if (nv) { setOpen(false); setBellOpen(false); markClSeen(); } return nv; }); }

  return (
    <div className={isDesktop ? 'fixed z-40 text-parchment flex flex-col gap-2 w-72 overflow-y-auto' : inRoom ? 'mn-dock-room fixed right-[52px] top-[max(10px,env(safe-area-inset-top))] z-[55] text-parchment flex flex-col items-end' : 'fixed bottom-3 right-3 z-40 text-parchment'} style={isDesktop ? { left: dockPos.x, top: dockPos.y, maxHeight: `calc(100vh - ${dockPos.y + 12}px)` } : undefined}>
      {isDesktop && dockMin ? (
        <button onClick={() => setDockMin(false)} title="展开社交面板" className="relative w-12 h-12 rounded-full bg-[#121318] border border-white/10 backdrop-blur shadow-xl flex items-center justify-center hover:bg-[#121318]">
          {anyOnline && <span className="absolute inset-0 rounded-full border-2 border-green-400/70 animate-ping pointer-events-none" />}
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f2ead9" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>
          {(peopleBadge > 0 || clHasNew) && <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#7d1d1d] text-[10px] flex items-center justify-center border border-fog">{peopleBadge > 0 ? (peopleBadge > 99 ? '99+' : peopleBadge) : '!'}</span>}
        </button>
      ) : (<>
      {(open || isDesktop) && (
        <div className={`${isDesktop ? 'w-72 max-h-[50%] overflow-y-auto shrink-0' : 'mb-2 w-72 overflow-hidden'} rounded-2xl border border-white/10 bg-[#121318] backdrop-blur shadow-2xl`}>
          <div onPointerDown={startDrag} onPointerMove={onDragMove} onPointerUp={endDrag} className={`flex items-center gap-2 px-3 py-2 border-b border-white/10 sticky top-0 bg-[#121318] backdrop-blur z-10 ${isDesktop ? 'cursor-move touch-none' : ''}`} title={isDesktop ? '按住拖动面板' : undefined}>
            {isDesktop && <svg width="11" height="11" viewBox="0 0 10 16" fill="currentColor" className="text-parchment/40 shrink-0"><circle cx="2" cy="3" r="1.3" /><circle cx="8" cy="3" r="1.3" /><circle cx="2" cy="8" r="1.3" /><circle cx="8" cy="8" r="1.3" /><circle cx="2" cy="13" r="1.3" /><circle cx="8" cy="13" r="1.3" /></svg>}
            <div className="flex gap-2.5 text-[13px] flex-1 min-w-0 overflow-x-auto no-scrollbar whitespace-nowrap [&>button]:shrink-0">
              {isDesktop && showFriends && <button onClick={() => setTab('messages')} className={tab === 'messages' ? 'text-parchment font-medium' : 'text-parchment/40 hover:text-parchment'}>{L('消息', 'Messages')}{unseen > 0 && <span className="text-[#e06060]"> · {unseen}</span>}</button>}
              <button onClick={() => { setTab('lobby'); setPeer(null); }} className={tab === 'lobby' ? 'text-parchment font-medium' : 'text-parchment/40 hover:text-parchment'}>{L('大厅', 'Lobby')}</button>
              {showFriends && <button onClick={() => { setTab('friends'); setPeer(null); }} className={tab === 'friends' ? 'text-parchment font-medium' : 'text-parchment/40 hover:text-parchment'}>{L('好友', 'Friends')}{anyFriendOnline && <span className="inline-block w-1.5 h-1.5 rounded-full bg-green-400 ml-1 align-middle animate-pulse" />}{graph.incoming.length > 0 && <span className="text-[#e06060]"> · {graph.incoming.length}</span>}</button>}
              {showOnline && <button onClick={() => setTab('online')} className={tab === 'online' ? 'text-parchment font-medium' : 'text-parchment/40 hover:text-parchment'}>{L('在线', 'Online')}{people.length > 0 && <span className="inline-block w-1.5 h-1.5 rounded-full bg-green-400 ml-1 align-middle animate-pulse" />}{people.length > 0 && <span className="text-green-400"> {people.length}</span>}</button>}
              {showPlayers && <button onClick={() => { setTab('players'); setPeer(null); if (dir === null) loadDir(); }} className={tab === 'players' ? 'text-parchment font-medium' : 'text-parchment/40 hover:text-parchment'}>{L('玩家', 'Players')}{Object.keys(lobbyById).length > 0 && <span className="inline-block w-1.5 h-1.5 rounded-full bg-green-400 ml-1 align-middle animate-pulse" />}</button>}
            </div>
            {isDesktop && spaceOn && pathname === '/play' && <>
              <button onClick={() => layoutCmd('reset')} title={L('恢复默认排版', 'Reset to default layout')} aria-label={L('恢复默认排版', 'Reset to default layout')} className="shrink-0 w-6 h-6 rounded-md flex items-center justify-center text-parchment/45 hover:text-parchment hover:bg-white/[0.06]">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
              </button>
              <button onClick={() => layoutCmd('save')} title={L('保存现在的排版', 'Save this layout')} aria-label={L('保存现在的排版', 'Save this layout')} className="shrink-0 w-6 h-6 rounded-md flex items-center justify-center text-parchment/45 hover:text-parchment hover:bg-white/[0.06]">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><path d="M17 21v-8H7v8M7 3v5h8" /></svg>
              </button>
            </>}
            <button onClick={() => (isDesktop ? setDockMin(true) : setOpen(false))} className="text-parchment/50 hover:text-parchment text-base leading-none px-1" title={isDesktop ? '最小化' : undefined}>–</button>
          </div>
          {tab === 'messages' && isDesktop && messagesBody}

          {tab === 'friends' && showFriends && (
            <>
              {graph.incoming.length > 0 && (
                <div className="px-3 py-2 border-b border-white/10 space-y-1.5">
                  <div className="text-[11px] text-[#e06060]">{L('好友请求', 'Friend requests')}</div>
                  {graph.incoming.map((r) => (
                    <div key={r.id} className="flex items-center gap-2 text-sm">
                      <span className="truncate flex-1">{r.name}</span>
                      <button onClick={() => respondReq(r.id, true)} className="text-xs px-2 py-0.5 rounded-xl bg-green-700/70 hover:bg-green-700 text-parchment shrink-0">{L('同意', 'Accept')}</button>
                      <button onClick={() => respondReq(r.id, false)} className="text-xs px-2 py-0.5 rounded-xl bg-[#0e0f13]/70 border border-white/10 text-parchment/60 shrink-0">{L('拒绝', 'Decline')}</button>
                    </div>
                  ))}
                </div>
              )}
              <div className="px-3 py-2 space-y-1.5 border-b border-white/10 max-h-44 overflow-y-auto">
                {roster.length === 0 && graph.friends.length === 0 && <div className="text-xs text-parchment/40 py-1">{L('还没有好友 · 去「玩家」里加好友', 'No friends yet · add from Players')}</div>}
                {roster.map((email) => { const onl = fOnline[email]; const name = email.split('@')[0];
                  return (<div key={'w' + email} className="flex items-center gap-2 text-sm">
                    <Avatar name={name} online={!!onl} />
                    <span className="truncate flex-1" title={email}>{name}</span>
                    {onl && onl.roomId && onl.roomId !== roomId
                      ? <button onClick={() => requestJoin(onl.roomId!, name)} className="text-xs px-2 py-0.5 rounded-xl bg-[#7d1d1d] hover:bg-[#8e2323] text-parchment shrink-0">{L('加入', 'Join')}</button>
                      : <span className="text-[10px] text-parchment/40 shrink-0">{onl ? (onl.roomId ? L('同房', 'In room') : L('在线', 'Online')) : L('离线', 'Offline')}</span>}
                  </div>); })}
                {graph.friends.map((f) => { const lob = lobbyById[f.id]; const onl = !!lob || comps.some((c) => c.id === f.id) || !!(f as any).bot;
                  if ((f as any).bot || comps.some((c) => c.id === f.id)) return (<div key={'g' + f.id} className="flex items-center gap-2 text-sm">
                    <Avatar url={f.avatar} name={f.name} frame={(f as any).frame} online />
                    <div className="flex-1 min-w-0 leading-tight"><div className="truncate">{f.name}</div><div className="text-[10px] text-green-400/80 truncate">💬 {L('Linger 好友', 'Linger friend')}</div></div>
                    <button onClick={() => openThread(f.id, f.name)} className="text-xs px-2 py-0.5 rounded-xl bg-[#7d1d1d] hover:bg-[#8e2323] text-parchment shrink-0">{L('私聊', 'Chat')}</button>
                  </div>);
                  return (<div key={'g' + f.id} className="flex items-center gap-2 text-sm">
                    <Avatar url={f.avatar} name={f.name} frame={(f as any).frame} online={onl} />
                    <div className="flex-1 min-w-0 leading-tight"><div className="truncate">{f.name}</div>{(lobbyById[f.id]?.loc || f.loc) && <div className="text-[10px] text-parchment/35 truncate">📍 {lobbyById[f.id]?.loc || f.loc}</div>}</div>
                    {onl && lob!.roomId && lob!.roomId !== roomId && <button onClick={() => requestJoin(lob!.roomId!, f.name)} className="text-[10px] px-2 py-0.5 rounded-xl bg-white/[0.06] text-parchment/70 shrink-0">{L('加入', 'Join')}</button>}
                    {(!onl || !lob!.roomId) && <button onClick={() => invitePlay({ uid: lob?.uid, userId: f.id, name: f.name, online: onl })} className="text-[10px] px-2 py-0.5 rounded-xl bg-white/[0.06] text-parchment/70 hover:bg-white/10 shrink-0">{L('邀请', 'Invite')}</button>}
                    {onl ? <button onClick={() => openDm({ uid: lob!.uid, name: f.name, roomId: lob!.roomId, userId: f.id })} className="text-xs px-2 py-0.5 rounded-xl bg-[#7d1d1d] hover:bg-[#8e2323] text-parchment shrink-0">{L('私聊', 'Chat')}</button> : <span className="text-[10px] text-parchment/40 shrink-0">{L('离线', 'Offline')}</span>}
                  </div>); })}
              </div>
            </>
          )}

          {tab === 'online' && showOnline && !peer && (
            <div className="px-3 py-2 min-h-[11rem] max-h-72 overflow-y-auto">
              {comps.map((c) => (
                <div key={'lc' + c.id} className="flex items-center gap-2 text-sm py-1">
                  <Avatar url={c.avatar} name={c.name} online />
                  <div className="flex-1 min-w-0 leading-tight"><div className="truncate">{c.name}</div><div className="text-[10px] text-green-400/80 truncate">💬 {L('你的 Linger 好友', 'Your Linger friend')}</div></div>
                  <button onClick={() => openThread(c.id, c.name)} className="text-xs px-2 py-0.5 rounded-xl bg-[#7d1d1d] hover:bg-[#8e2323] text-parchment shrink-0">{L('私聊', 'Chat')}</button>
                </div>
              ))}
              {people.length === 0 && comps.length === 0 && <div className="text-xs text-parchment/40 py-8 text-center">{L('现在没有其他人在线', 'No one else online now')}</div>}
              {people.map((p) => (
                <div key={p.uid} className="flex items-center gap-2 text-sm py-1">
                  <Avatar url={p.avatar} name={p.name} frame={(p as any).frame} online />
                  <div className="flex-1 min-w-0 leading-tight"><div className="truncate">{p.name}</div>{(() => { const md = (p.userId && playing[p.userId]?.mode) || p.mode; const rid = (p.userId && playing[p.userId]?.roomId) || p.roomId; return (rid && md) ? <div className="text-[10px] text-green-400/80 truncate">🎮 {L('正在玩 ', 'Playing ')}{MODE_LABEL[md] ? (en ? MODE_LABEL[md].en : MODE_LABEL[md].zh) : md}</div> : p.loc ? <div className="text-[10px] text-parchment/35 truncate">📍 {p.loc}</div> : null; })()}</div>
                  {(() => { const rid = (p.userId && playing[p.userId]?.roomId) || p.roomId; return rid && rid !== roomId ? <button onClick={() => requestJoin(rid, p.name)} className="text-[10px] px-2 py-0.5 rounded-xl bg-white/[0.06] text-parchment/70 shrink-0">{L('加入', 'Join')}</button> : null; })()}
                  {(() => { const rid = (p.userId && playing[p.userId]?.roomId) || p.roomId; return !rid ? <button onClick={() => invitePlay({ uid: p.uid, userId: p.userId, name: p.name, online: true })} className="text-[10px] px-2 py-0.5 rounded-xl bg-white/[0.06] text-parchment/70 hover:bg-white/10 shrink-0">{L('邀请', 'Invite')}</button> : null; })()}
                  <button onClick={() => openDm(p)} className="text-xs px-2 py-0.5 rounded-xl bg-[#7d1d1d] hover:bg-[#8e2323] text-parchment shrink-0">{L('私聊', 'Chat')}</button>
                </div>
              ))}
            </div>
          )}
          {tab === 'online' && showOnline && peer && (() => {
            const pid = peer.userId;
            const dbMode = !!me.userId && !!pid;
            const msgs = dbMode ? (thread[pid!] || []) : (activeDm?.msgs || []);
            const isFriend = !!pid && (friendIds.has(pid) || comps.some((c) => c.id === pid));
            const gated = !!me.email && me.email !== HIDDEN && !!pid && !isFriend;
            const sent = msgs.filter((m) => m.mine).length;
            const blocked = gated && (threadGated || sent >= 1);
            const rel = pid && (friendIds.has(pid) || comps.some((c) => c.id === pid)) ? 'friend' : pid && outIds.has(pid) ? 'out' : pid && inIds.has(pid) ? 'in' : 'none';
            const addBtn = rel === 'none'
              ? <button onClick={() => pid && addFriend(pid)} className="text-xs px-2 py-0.5 rounded-xl bg-white/[0.06] hover:bg-white/10 text-parchment shrink-0">{L('加好友', 'Add friend')}</button>
              : rel === 'out' ? <span className="text-[10px] text-parchment/40 shrink-0">{L('待通过', 'Pending')}</span>
              : rel === 'in' ? <button onClick={() => pid && respondReq(pid, true)} className="text-xs px-2 py-0.5 rounded-xl bg-green-700/70 hover:bg-green-700 text-parchment shrink-0">{L('同意', 'Accept')}</button>
              : <span className="text-[10px] text-green-400 shrink-0">{L('好友', 'Friend')}</span>;
            const pl = (pid && playing[pid]) || null; const onl = !!(pid && lobbyById[pid]) || comps.some((c) => c.id === pid);
            const sub = pl?.roomId ? L('正在游戏中', 'In a game') : onl ? L('在线', 'Online') : dbMode ? L('离线也能收到消息', 'Gets your message even offline') : '';
            return (
              <ChatView en={en} full={!isDesktop}
                title={peer.name} subtitle={sub} avatar={{ url: peerInfo?.avatar || peer.avatar, name: peer.name, frame: peerInfo?.frame || peer.frame }}
                me={me ? { avatar: me.avatar, name: me.name, frame: (me as any).frame, bubble: (me as any).bubble } : null} peer={{ avatar: peerInfo?.avatar || peer.avatar, name: peer.name, frame: peerInfo?.frame || peer.frame, bubble: peerInfo?.bubble || null }}
                right={gated ? addBtn : pid ? <button onClick={() => openProfile(pid)} className="text-[12px] px-2.5 py-1 rounded-full bg-white/[0.06] text-parchment/70">{L('资料', 'Profile')}</button> : undefined}
                onBack={() => setPeer(null)}
                msgs={msgs} text={dmText} setText={setDmText} send={() => (dbMode ? sendDbDm(pid!) : sendDm())}
                stickers={(me as any)?.stickers || []} onSticker={me?.userId ? (tk) => (dbMode ? sendDbDm(pid!, tk) : sendDm(tk)) : undefined}
                empty={dbMode ? L(`给 ${peer.name} 发消息,对方离线也能收到`, `Message ${peer.name} — delivered even if they're offline`) : L(`和 ${peer.name} 私聊`, `Chat with ${peer.name}`)}
                hint={gated ? L('你们还不是好友,只能先发 1 条 · 互相加好友后就能继续聊', 'Not friends yet — you can send 1 message. Add each other to keep chatting') : undefined}
                disabled={blocked}
                footer={<div className="flex items-center gap-2"><span className="flex-1">{L('已发 1 条 · 互相加好友后才能继续聊天', 'Sent 1 · add each other to continue')}</span>{addBtn}</div>}
              />
            ); })()}

          {tab === 'lobby' && (
            <ChatView en={en} full={!isDesktop}
              title={L('谜夜大厅', 'MystNight Lobby')}
              subtitle={L(`公共频道 · 所有人都能看到${people.length ? ` · ${people.length + 1} 人在线` : ''}`, `Public channel · everyone can see this${people.length ? ` · ${people.length + 1} online` : ''}`)}
              onBack={isDesktop ? undefined : () => { setTab('online'); setOpen(false); }}
              msgs={lobby.msgs} showSender me={me ? { avatar: me.avatar, name: me.name, frame: (me as any).frame, bubble: (me as any).bubble } : null}
              empty={lobby.loaded ? L('大厅还很安静,打个招呼吧 —— 约人开局、聊刚才那局、找队友都行', "It's quiet here — say hi, find players, or talk about your last game") : L('加载中…', 'Loading…')}
              text={lobbyText} setText={setLobbyText} send={() => sendLobby()} maxLen={300}
              stickers={(me as any)?.stickers || []} onSticker={lobby.canPost ? (tk) => sendLobby(tk) : undefined}
              placeholder={L('在大厅说点什么…', 'Say something to everyone…')}
              hint={L('大厅所有人都能看到 · 友善一点 · 不能发外链', 'Everyone can see this · be kind · no outside links')}
              disabled={lobby.loaded && !lobby.canPost}
              footer={<div className="flex items-center gap-2"><span className="flex-1">{L('登录后就能在大厅说话', 'Log in to chat in the lobby')}</span><a href="/account" className="text-[12px] px-3 py-1 rounded-full bg-[#a83232] text-white">{L('登录', 'Log in')}</a></div>}
              onAvatar={(m) => m.userId && openProfile(m.userId)}
              onMsgMenu={lobby.isAdmin ? (m) => (m.mine ? null : <>
                <button onClick={() => lobbyAdmin('delete', m)} className="text-[11.5px] px-2.5 py-1 rounded-full bg-white/[0.07] text-parchment/80">{L('删除', 'Delete')}</button>
                <button onClick={() => lobbyAdmin('mute', m)} className="text-[11.5px] px-2.5 py-1 rounded-full bg-[#7d1d1d]/70 text-parchment">{L('禁言 24h', 'Mute 24h')}</button>
              </>) : undefined}
            />
          )}

          {tab === 'players' && showPlayers && (
            <div className="px-3 py-2 min-h-[11rem] max-h-72 overflow-y-auto">
              <div className="text-[11px] text-parchment/40 mb-1.5">{L('注册玩家 · 加好友 或 发邮件邀请', 'Registered players · add or email-invite')}</div>
              {dir === null && <div className="text-xs text-parchment/40 py-6 text-center">{L('加载中…', 'Loading…')}</div>}
              {dir !== null && dir.length === 0 && <div className="text-xs text-parchment/40 py-6 text-center">{L('还没有其他注册玩家', 'No other registered players')}</div>}
              {(dir || []).map((pp) => { const st = invited[pp.id]; const as = addState[pp.id];
                const rel = friendIds.has(pp.id) ? '好友' : outIds.has(pp.id) ? '待通过' : inIds.has(pp.id) ? 'incoming' : '';
                const online = !!lobbyById[pp.id];
                return (<div key={pp.id} className="flex items-center gap-2 text-sm py-1">
                  <button onClick={() => openProfile(pp.id)} title={L('查看资料', 'View profile')} className="relative shrink-0">
                    {pp.frame ? <FrameAvatar url={pp.avatar} name={pp.name} frame={pp.frame} size={28} /> : pp.avatar
                      ? <img src={pp.avatar} alt="" className="w-7 h-7 rounded-full object-cover border border-white/10" />
                      : <span className="w-7 h-7 rounded-full bg-white/[0.06] flex items-center justify-center text-[11px] text-parchment">{pp.name.slice(0, 1).toUpperCase()}</span>}
                    {online && <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-green-400 border-2 border-fog" />}
                  </button>
                  <button onClick={() => openProfile(pp.id)} className="flex-1 min-w-0 leading-tight text-left">
                    <div className="truncate hover:text-parchment">{pp.name}</div>
                    {pp.loc && <div className="text-[10px] text-parchment/35 truncate">📍 {pp.loc}</div>}
                    <div className="text-[10px] text-parchment/35 truncate">{online ? L('在线', 'Online') : pp.lastSeen ? L('最近在线 ', 'Last seen ') + ago(pp.lastSeen, en) : L('从未上线', 'Never online')}</div>
                  </button>
                  {rel === '好友' ? <span className="text-[10px] text-green-400 shrink-0">{L('好友', 'Friend')}</span>
                    : rel === '待通过' ? <span className="text-[10px] text-parchment/40 shrink-0">{L('待通过', 'Pending')}</span>
                    : rel === 'incoming' ? <button onClick={() => respondReq(pp.id, true)} className="text-xs px-2 py-0.5 rounded-xl bg-green-700/70 hover:bg-green-700 text-parchment shrink-0">{L('同意', 'Accept')}</button>
                    : <button onClick={() => addFriend(pp.id)} className="text-xs px-1.5 py-0.5 rounded-xl bg-white/[0.06] hover:bg-white/10 text-parchment shrink-0">{as || L('加好友', 'Add')}</button>}
                  <button onClick={() => openThread(pp.id, pp.name)} className="text-xs px-1.5 py-0.5 rounded-xl bg-white/[0.06] hover:bg-white/10 text-parchment shrink-0">{L('私聊', 'Chat')}</button>
                  {st === 'ok' ? <span className="text-[10px] text-green-400 shrink-0">{L('✓邀请', '✓ Invited')}</span>
                    : st === 'sending' ? <span className="text-[10px] text-parchment/40 shrink-0">…</span>
                    : <button onClick={() => invite(pp.id)} className="text-xs px-2 py-0.5 rounded-xl bg-[#7d1d1d] hover:bg-[#8e2323] text-parchment shrink-0" title={L('邮件邀请一起玩', 'Email invite to play')}>{st && st !== 'ok' ? st : L('邀请', 'Invite')}</button>}
                </div>); })}
            </div>
          )}
        </div>
      )}

      {isDesktop && showLfg && lfgBody}
      {isDesktop && changelogBody}

      {!isDesktop && bellOpen && (
        <div className="mb-2 w-64 rounded-2xl border border-white/10 bg-[#121318] backdrop-blur shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 border-b border-white/10 text-sm">
            <span className="text-parchment/80">{L('消息', 'Messages')}</span>
            <button onClick={() => setBellOpen(false)} className="text-parchment/50 hover:text-parchment text-base leading-none px-1">–</button>
          </div>
          {messagesBody}
        </div>
      )}

      {profile && (() => {
        const pid = profile.id as string | undefined;
        const rel = pid && friendIds.has(pid) ? 'friend' : pid && outIds.has(pid) ? 'out' : pid && inIds.has(pid) ? 'in' : 'none';
        return (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setProfile(null)}>
          <div className="w-full max-w-sm rounded-2xl bg-[#121318] border border-white/10 shadow-2xl overflow-hidden text-parchment" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10">
              <span className="text-sm text-parchment/70">{L('玩家资料', 'Player profile')}</span>
              <button onClick={() => setProfile(null)} className="text-parchment/50 hover:text-parchment text-base leading-none px-1">✕</button>
            </div>
            {profile.loading ? <div className="py-10 text-center text-parchment/40 text-sm">{L('加载中…', 'Loading…')}</div>
            : profile.error ? <div className="py-10 px-6 text-center text-parchment/50 text-sm">{profile.why === 'login' ? L('登录后才能看玩家资料、加好友', 'Sign in to see players and add friends') : profile.why === 'guest' ? L('这位是没登录的游客，暂时加不了好友', 'This is a guest without an account — they can’t be added yet') : L('加载失败', 'Failed to load')}</div>
            : (<div className="px-4 py-4">
                <div className="flex items-center gap-3 mb-3">
                  <FrameAvatar url={profile.avatar} name={String(profile.name)} frame={profile.frame} size={56} />
                  <div className="min-w-0">
                    <div className="text-lg font-serif truncate">{profile.name}<LvTag lv={profile.level} /></div>
                    {profile.level > 1 && <div className="text-[11px] text-[#e6c76e]/80">{titleOf(profile.level, en)}</div>}
                    <div className="text-[11px] text-parchment/40">{profile.lastSeen ? L('最近在线 ', 'Last seen ') + ago(profile.lastSeen, en) : L('从未上线', 'Never online')}{profile.joinedAt ? L(' · 加入于 ', ' · joined ') + new Date(profile.joinedAt).toLocaleDateString() : ''}</div>
                  </div>
                </div>
                {profile.bio && <div className="text-sm text-parchment/75 bg-[#0e0f13]/40 border border-white/10 rounded-xl px-3 py-2 mb-3 whitespace-pre-wrap">{profile.bio}</div>}
                <div className="text-xs text-parchment/50 mb-1.5">{L('玩过的游戏 · 共 ', 'Games played · ')}{profile.gamesPlayed}{L(' 局', ' total')}</div>
                <div className="max-h-40 overflow-y-auto space-y-1 mb-3">
                  {(!profile.games || profile.games.length === 0) && <div className="text-xs text-parchment/35 py-2">{L('还没有游戏记录', 'No game history')}</div>}
                  {(profile.games || []).map((g: any, i: number) => (
                    <div key={i} className="flex items-center justify-between text-xs border-b border-white/10 py-1">
                      <span className="text-parchment/80">{en ? (MODE_EN[g.mode] || g.modeName) : g.modeName}{g.ended ? '' : L(' ·进行中', ' · ongoing')}</span>
                      <span className="text-parchment/35">{new Date(g.ts).toLocaleDateString()}</span>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  {rel === 'friend' ? <span className="flex-1 text-center text-xs text-green-400 py-2">{L('已是好友', 'Already friends')}</span>
                    : rel === 'out' ? <span className="flex-1 text-center text-xs text-parchment/40 py-2">{L('好友请求待通过', 'Request pending')}</span>
                    : rel === 'in' ? <button onClick={() => pid && (respondReq(pid, true), setProfile(null))} className="flex-1 py-2 rounded-xl bg-green-700/70 hover:bg-green-700 text-sm">{L('同意好友', 'Accept')}</button>
                    : <button onClick={() => pid && addFriend(pid)} className="flex-1 py-2 rounded-xl bg-white/[0.06] hover:bg-white/10 text-sm">{L('加好友', 'Add friend')}</button>}
                  <button onClick={() => { if (pid) { openThread(pid, profile.name); setProfile(null); } }} className="flex-1 py-2 rounded-xl bg-[#7d1d1d] hover:bg-[#8e2323] text-sm">{L('私聊', 'Chat')}</button>
                </div>
              </div>)}
          </div>
        </div>
        ); })()}
      {!isDesktop && lfgOpen && showLfg && <div className="mb-2">{lfgBody}</div>}
      {!isDesktop && clOpen && <div className="mb-2">{changelogBody}</div>}

      {!isDesktop && <div className={inRoom ? 'flex items-center gap-2' : 'flex items-center gap-2 justify-end'}>
        {!inRoom && <button onClick={toggleCl} title={L('更新公告', "What's new")} className="relative w-10 h-10 rounded-full bg-[#121318] border border-white/10 backdrop-blur shadow-xl flex items-center justify-center hover:bg-[#121318]">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#f2ead9" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 3v4a1 1 0 0 0 1 1h4" /><path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2z" /><line x1="9" y1="13" x2="15" y2="13" /><line x1="9" y1="17" x2="13" y2="17" /></svg>
          {clHasNew && <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#7d1d1d] border-2 border-fog" />}
        </button>}
        {showLfg && !inRoom && (
          <button onClick={toggleLfg} title={L('找队友', 'Find players')} className="relative w-10 h-10 rounded-full bg-[#121318] border border-white/10 backdrop-blur shadow-xl flex items-center justify-center hover:bg-[#121318]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f2ead9" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11l18-5v12L3 14z" /><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" /></svg>
          </button>
        )}
        {showFriends && (
          <button onClick={toggleBell} title={L('消息', 'Messages')} className="relative w-10 h-10 rounded-full bg-[#121318] border border-white/10 backdrop-blur shadow-xl flex items-center justify-center hover:bg-[#121318]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f2ead9" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg>
            {unseen > 0 && <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#7d1d1d] text-[10px] flex items-center justify-center">{unseen}</span>}
          </button>
        )}
        <button onClick={toggleDock} title={L('好友 / 在线 / 玩家', 'Friends / Online / Players')} className="relative w-12 h-12 rounded-full bg-[#121318] border border-white/10 backdrop-blur shadow-xl flex items-center justify-center hover:bg-[#121318]">
          {anyOnline && <span className="absolute inset-0 rounded-full border-2 border-green-400/70 animate-ping pointer-events-none" />}
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f2ead9" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>
          {peopleBadge > 0 && <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#7d1d1d] text-[10px] font-medium flex items-center justify-center border border-fog">{peopleBadge > 99 ? '99+' : peopleBadge}</span>}
        </button>
      </div>}
      </>)}
      {knockOut && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setKnockOut(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-72 rounded-2xl border border-white/10 bg-[#121318] shadow-2xl p-5 text-center">
            <div className="text-3xl mb-2 animate-pulse">🚪</div>
            <div className="text-sm text-parchment/85">{en ? `Asking ${knockOut.name} to let you in…` : `正在申请加入 ${knockOut.name} 的房间…`}</div>
            <div className="text-xs text-parchment/45 mt-1">{en ? 'Waiting for them to accept' : '等待对方同意'}</div>
            <button onClick={() => setKnockOut(null)} className="mt-4 w-full py-2 rounded-xl bg-[#0e0f13]/70 border border-white/10 text-parchment/70 text-sm hover:bg-[#0e0f13]">{L('取消等待', 'Cancel')}</button>
          </div>
        </div>
      )}
      {knockIn && (
        <div className="fixed inset-0 z-[121] flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="w-72 rounded-2xl border border-[#a83232]/40 bg-[#121318] shadow-2xl p-5 text-center">
            <div className="text-3xl mb-2">✋</div>
            <div className="text-sm text-parchment/90"><b>{knockIn.fromName}</b>{en ? ' wants to join your room' : ' 申请加入你的房间'}</div>
            <div className="flex gap-2 mt-4">
              <button disabled={knockBusy} onClick={() => replyKnock(false)} className="flex-1 py-2 rounded-xl bg-[#0e0f13]/70 border border-white/10 text-parchment/70 text-sm hover:bg-[#0e0f13] disabled:opacity-40">{L('拒绝', 'Decline')}</button>
              <button disabled={knockBusy} onClick={() => replyKnock(true)} className="flex-1 py-2 rounded-xl bg-green-700/80 hover:bg-green-700 text-parchment text-sm disabled:opacity-40">{knockBusy ? L('处理中…', '…') : L('同意', 'Accept')}</button>
            </div>
          </div>
        </div>
      )}
      {playInvite && (
        <div className="fixed inset-0 z-[121] flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="w-72 rounded-2xl border border-[#a83232]/40 bg-[#121318] shadow-2xl p-5 text-center">
            <div className="text-3xl mb-2">🎲</div>
            <div className="text-sm text-parchment/90"><b>{playInvite.fromName}</b>{en ? ' invites you to play' : ' 邀请你一起玩'}{playInvite.mode && MODE_LABEL[playInvite.mode] ? ' · ' + (en ? MODE_LABEL[playInvite.mode].en : MODE_LABEL[playInvite.mode].zh) : ''}</div>
            <div className="flex gap-2 mt-4">
              <button disabled={piBusy} onClick={() => setPlayInvite(null)} className="flex-1 py-2 rounded-xl bg-[#0e0f13]/70 border border-white/10 text-parchment/70 text-sm hover:bg-[#0e0f13] disabled:opacity-40">{L('稍后', 'Later')}</button>
              <button disabled={piBusy} onClick={acceptPlayInvite} className="flex-1 py-2 rounded-xl bg-green-700/80 hover:bg-green-700 text-parchment text-sm disabled:opacity-40">{piBusy ? L('加入中…', '…') : L('加入', 'Join')}</button>
            </div>
          </div>
        </div>
      )}
      {tip && <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[130] px-4 py-2 rounded-full bg-[#0e0f13] border border-white/10 text-parchment text-sm shadow-xl">{tip}</div>}
    </div>
  );
}
