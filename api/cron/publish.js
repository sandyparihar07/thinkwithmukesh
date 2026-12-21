/**
 * Vercel Cron endpoint: /api/cron/publish
 * Promotes any scheduled blog posts whose scheduled_at timestamp has passed.
 * Protected by CRON_SECRET (Vercel automatically sends Authorization: Bearer <CRON_SECRET>).
 */
import { getSupabase, promoteScheduledPosts, sendJson, utcNowIso } from '../_lib/core.js';

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const authHeader = req.headers.authorization || '';
    if (authHeader !== `Bearer ${secret}`) {
      return sendJson(res, { error: 'Unauthorized' }, 401);
    }
  }

  try {
    const supabase = getSupabase();
    const promoted = await promoteScheduledPosts(supabase, true);
    return sendJson(res, { ok: true, promoted, checked_at: utcNowIso() });
  } catch (err) {
    return sendJson(res, { error: err.message || 'Cron failed' }, 500);
  }
}
