import type { Metadata } from 'next';
import AgencyClient from './AgencyClient';
export const metadata: Metadata = { title: { absolute: '侦探社 · 谜夜 MystNight' }, description: '经营你的 1920 年代侦探社：你在谜夜玩过的每一局海龟汤、剧本杀、跑团，都会变成一名侦探。', alternates: { canonical: '/agency' }, robots: { index: false } };
export default function Agency() { return <AgencyClient />; }
