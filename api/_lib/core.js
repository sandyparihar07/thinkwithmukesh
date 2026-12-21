/**
 * Shared Supabase client, auth, security, and formatting helpers
 * for ThinkWithM Vercel Serverless Functions.
 */
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

export const SESSION_COOKIE = 'twm_admin_session';
export const SESSION_TTL_HOURS = 24 * 7; // 7 days
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg']);
export const ALLOWED_STATUSES = new Set(['draft', 'scheduled', 'published']);
export const ALLOWED_ROBOTS = new Set([
  'index, follow',
  'noindex, follow',
  'index, nofollow',
  'noindex, nofollow',
]);

let cachedSupabase = null;

export function getSupabase() {
  if (cachedSupabase) return cachedSupabase;
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error(
      'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variable.'
    );
  }
  cachedSupabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cachedSupabase;
}

export function getBucketName() {
  return process.env.SUPABASE_STORAGE_BUCKET || 'blog-media';
}

export function utcNowIso() {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}

export function parseIsoToUtc(value) {
  if (!value || !String(value).trim()) return null;
  const d = new Date(String(value).trim());
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

export function slugify(text) {
  const s = String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || `post-${crypto.randomBytes(3).toString('hex')}`;
}

export function stripHtml(content) {
  return String(content || '')
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function estimateReadTime(contentHtml) {
  const plain = stripHtml(contentHtml);
  const words = plain ? plain.split(' ').length : 0;
  const minutes = Math.max(1, Math.ceil(words / 200));
  return `${minutes} min read`;
}

export function sanitizeRichHtml(rawHtml) {
  return String(rawHtml || '')
    .replace(/<\s*(script|style|iframe|object|embed|form|meta|link)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|style|meta|link|object|embed)[^>]*\/?\s*>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1="#"')
    .replace(/(href|src)\s*=\s*(["'])\s*vbscript:[^"']*\2/gi, '$1="#"')
    .trim();
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function normalizeList(value) {
  let items = [];
  if (typeof value === 'string') items = value.split(',');
  else if (Array.isArray(value)) items = value;
  const seen = new Set();
  const out = [];
  for (const raw of items) {
    const item = String(raw ?? '').trim();
    if (item && !seen.has(item.toLowerCase())) {
      seen.add(item.toLowerCase());
      out.push(item);
    }
  }
  return out;
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const dk = crypto.pbkdf2Sync(String(password), salt, 150000, 32, 'sha256');
  return `pbkdf2_sha256$150000$${salt.toString('base64')}$${dk.toString('base64')}`;
}

export function verifyPassword(password, storedHash) {
  try {
    const [algo, itersStr, saltB64, dkB64] = String(storedHash).split('$');
    if (algo !== 'pbkdf2_sha256') return false;
    const salt = Buffer.from(saltB64, 'base64');
    const expected = Buffer.from(dkB64, 'base64');
    const computed = crypto.pbkdf2Sync(
      String(password),
      salt,
      Number(itersStr),
      expected.length,
      'sha256'
    );
    return crypto.timingSafeEqual(computed, expected);
  } catch {
    return false;
  }
}

export function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  header.split(';').forEach((pair) => {
    const idx = pair.indexOf('=');
    if (idx === -1) return;
    const k = pair.slice(0, idx).trim();
    const v = pair.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  });
  return out;
}

export function buildSessionCookie(token, maxAgeSeconds) {
  const isProd = process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production';
  const secure = isProd ? '; Secure' : '';
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax${secure}; Max-Age=${maxAgeSeconds}`;
}

export function sendJson(res, payload, status = 200, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (!('Cache-Control' in extraHeaders)) {
    res.setHeader('Cache-Control', 'no-store');
  }
  for (const [k, v] of Object.entries(extraHeaders)) {
    res.setHeader(k, v);
  }
  res.end(body);
}

export function sendJsonCached(res, payload, maxAge = 30, swr = 120) {
  return sendJson(res, payload, 200, {
    'Cache-Control': `public, max-age=10, s-maxage=${maxAge}, stale-while-revalidate=${swr}`,
  });
}

export async function readRawBody(req) {
  if (req.body && Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') return Buffer.from(req.body, 'utf8');
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_UPLOAD_BYTES + 4 * 1024 * 1024) {
      throw Object.assign(new Error('Payload too large (max 10 MB upload).'), { status: 400 });
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body;
  }
  const raw = await readRawBody(req);
  if (!raw.length) return {};
  return JSON.parse(raw.toString('utf8'));
}

export async function getCurrentUser(req, supabase) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;
  const now = utcNowIso();
  const { data, error } = await supabase
    .from('sessions')
    .select('token, expires_at, users(id, username, display_name, role)')
    .eq('token', token)
    .gt('expires_at', now)
    .maybeSingle();
  if (error || !data || !data.users) return null;
  return data.users;
}

export async function ensureInitialAdmin(supabase) {
  const { count, error } = await supabase
    .from('users')
    .select('id', { count: 'exact', head: true });
  if (error) throw error;
  if ((count || 0) > 0) return;

  const username = (process.env.TWM_ADMIN_USER || 'admin').trim();
  const password = process.env.TWM_ADMIN_PASS;
  if (!password || password.length < 8) {
    throw Object.assign(
      new Error(
        'No admin user exists yet. Set TWM_ADMIN_PASS (min 8 chars) in Vercel Environment Variables.'
      ),
      { status: 500 }
    );
  }
  await supabase.from('users').insert({
    username,
    display_name: 'ThinkWithM Admin',
    role: 'admin',
    password_hash: hashPassword(password),
    created_at: utcNowIso(),
  });
}

let lastPromoteCheckAt = 0;
const PROMOTE_TTL_MS = 60_000;

export async function promoteScheduledPosts(supabase, force = false) {
  const nowMs = Date.now();
  if (!force && nowMs - lastPromoteCheckAt < PROMOTE_TTL_MS) {
    return 0;
  }
  lastPromoteCheckAt = nowMs;

  const now = utcNowIso();
  const { data: due, error } = await supabase
    .from('posts')
    .select('id, scheduled_at')
    .eq('status', 'scheduled')
    .not('scheduled_at', 'is', null)
    .lte('scheduled_at', now);
  if (error || !due || !due.length) return 0;

  let promoted = 0;
  for (const row of due) {
    const { error: upErr } = await supabase
      .from('posts')
      .update({
        status: 'published',
        published_at: row.scheduled_at || now,
        updated_at: now,
      })
      .eq('id', row.id);
    if (!upErr) promoted += 1;
  }
  return promoted;
}

export async function getSettingsMap(supabase) {
  const { data } = await supabase.from('settings').select('key, value');
  const map = {};
  for (const row of data || []) map[row.key] = row.value;
  return map;
}

export function formatPost(row, includeContent = true) {
  const cat = row.categories || null;
  const out = {
    id: row.id,
    title: row.title,
    slug: row.slug,
    excerpt: row.excerpt || '',
    status: row.status,
    scheduled_at: row.scheduled_at || null,
    published_at: row.published_at || null,
    category_id: row.category_id,
    category_name: cat ? cat.name : 'Uncategorised',
    category_slug: cat ? cat.slug : 'uncategorised',
    tags: Array.isArray(row.tags) ? row.tags : [],
    takeaways: Array.isArray(row.takeaways) ? row.takeaways : [],
    author: row.author || 'Mukesh Singh Chouhan',
    read_time: row.read_time || '1 min read',
    featured_image: row.featured_image || '',
    featured_image_alt: row.featured_image_alt || '',
    is_featured: Boolean(row.is_featured),
    allow_comments: row.allow_comments !== false,
    seo_title: row.seo_title || '',
    seo_description: row.seo_description || '',
    seo_keywords: row.seo_keywords || '',
    canonical_url: row.canonical_url || '',
    og_image: row.og_image || '',
    robots: row.robots || 'index, follow',
    views: Number(row.views || 0),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
  if (includeContent) out.content_html = row.content_html || '';
  return out;
}

export const POST_SELECT_LIST =
  'id, title, slug, excerpt, status, scheduled_at, published_at, category_id, tags, takeaways, author, read_time, featured_image, featured_image_alt, is_featured, allow_comments, seo_title, seo_description, seo_keywords, canonical_url, og_image, robots, views, created_at, updated_at, categories(id, name, slug)';

export const POST_SELECT_FULL =
  `${POST_SELECT_LIST}, content_html`;

export async function uniqueSlug(supabase, baseSlug, excludeId = null) {
  const cleanBase = slugify(baseSlug);
  let candidate = cleanBase;
  let suffix = 1;
  while (true) {
    let q = supabase.from('posts').select('id').eq('slug', candidate).limit(1);
    if (excludeId !== null) q = q.neq('id', excludeId);
    const { data } = await q;
    if (!data || data.length === 0) return candidate;
    suffix += 1;
    candidate = `${cleanBase}-${suffix}`;
  }
}

export function extFromFilenameOrMime(filename, mimeType) {
  const match = String(filename || '').toLowerCase().match(/(\.[a-z0-9]+)$/);
  if (match && ALLOWED_IMAGE_EXTS.has(match[1])) return match[1];
  const map = {
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/webp': '.webp',
    'image/gif': '.gif',
    'image/svg+xml': '.svg',
  };
  return map[String(mimeType || '').toLowerCase()] || null;
}

export function mimeFromExt(ext) {
  const map = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
  };
  return map[ext] || 'image/png';
}
