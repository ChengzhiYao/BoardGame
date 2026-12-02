// 大厅入口：侦探社（玩过的局会变成侦探）
import Icon from '@/components/Icon';
export default function AgencyCard({ en }: { en: boolean }) {
  return (
    <a href="/agency" className="group w-full rounded-2xl px-4 py-3 flex items-center gap-3.5 border border-[#7fb8d8]/25 hover:border-[#7fb8d8]/50 transition-colors backdrop-blur-md" style={{ background: 'linear-gradient(100deg, rgba(60,100,140,.22), rgba(11,12,15,.7) 65%), rgba(11,12,15,.55)' }}>
      <span className="shrink-0 w-10 h-10 rounded-xl flex items-center justify-center bg-[#7fb8d8]/15 border border-[#7fb8d8]/25 text-[#a9d3ea]"><Icon n="briefcase" size={20} /></span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2"><span className="font-serif text-[15.5px] text-[#f7ecd8]">{en ? 'Detective Agency' : '侦探社'}</span><span className="text-[10px] tracking-[.14em] text-[#e6c76e]/90">{en ? 'NEW' : '新'}</span></span>
        <span className="block text-[12px] text-parchment/55 truncate">{en ? 'Every game you finish becomes a detective — send them on cases' : '你玩过的每一局，都会变成一名侦探替你办案'}</span>
      </span>
      <span className="shrink-0 text-[#a9d3ea] group-hover:translate-x-0.5 transition-transform"><Icon n="search" size={18} /></span>
    </a>
  );
}
