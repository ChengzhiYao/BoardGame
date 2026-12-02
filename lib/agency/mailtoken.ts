// 侦探社提醒邮件的退订链接签名（服务端）
import crypto from 'crypto';
const key = () => process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.CRON_SECRET || 'mystnight';
export const unsubToken = (userId: string) => crypto.createHmac('sha256', key()).update('agency-unsub:' + userId).digest('hex').slice(0, 24);
export const unsubUrl = (userId: string) => `https://www.mystnight.com/api/agency/unsub?u=${userId}&t=${unsubToken(userId)}`;
