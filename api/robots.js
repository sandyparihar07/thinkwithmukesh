/**
 * ThinkWithM Dynamic robots.txt Handler (/robots.txt)
 * Reads editable robots.txt from Supabase settings, with a clean default.
 */
import { getSettingsMap, getSupabase } from './_lib/core.js';

export const DEFAULT_ROBOTS_TXT = [
  'User-agent: *',
  'Allow: /',
  'Disallow: /insights/twm-admin/',
  'Disallow: /api/',
  '',
  'Sitemap: https://www.thinkwithm.com/sitemap.xml',
].join('\n');

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');

  let content = DEFAULT_ROBOTS_TXT;
  try {
    const supabase = getSupabase();
    const settings = await getSettingsMap(supabase);
    if (settings.robots_txt && String(settings.robots_txt).trim()) {
      content = String(settings.robots_txt).trim();
    } else if (settings.sitemap_base_url || settings.site_url) {
      const base = String(settings.sitemap_base_url || settings.site_url).trim().replace(/\/+$/, '');
      content = [
        'User-agent: *',
        'Allow: /',
        'Disallow: /insights/twm-admin/',
        'Disallow: /api/',
        '',
        `Sitemap: ${base}/sitemap.xml`,
      ].join('\n');
    }
  } catch {
    // Fall back to default robots.txt
  }

  res.statusCode = 200;
  res.end(`${content}\n`);
}
