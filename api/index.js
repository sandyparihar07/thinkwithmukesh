/**
 * ThinkWithM Blog CMS — Vercel Serverless API Router (/api/*)
 * Backed by Supabase Postgres + Supabase Storage.
 */
import crypto from 'node:crypto';
import {
  ALLOWED_ROBOTS,
  ALLOWED_STATUSES,
  MAX_UPLOAD_BYTES,
  POST_SELECT_FULL,
  POST_SELECT_LIST,
  SESSION_TTL_HOURS,
  buildSessionCookie,
  ensureInitialAdmin,
  estimateReadTime,
  extFromFilenameOrMime,
  formatPost,
  getBucketName,
  getCurrentUser,
  getSettingsMap,
  getSupabase,
  hashPassword,
  mimeFromExt,
  normalizeList,
  parseCookies,
  parseIsoToUtc,
  promoteScheduledPosts,
  readJsonBody,
  sanitizeRichHtml,
  sendJson,
  sendJsonCached,
  slugify,
  stripHtml,
  uniqueSlug,
  utcNowIso,
  verifyPassword,
} from './_lib/core.js';

function getApiPath(req) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const rewritten = url.searchParams.get('__path');
  const rawPath = rewritten || url.pathname;
  const qs = Object.fromEntries(url.searchParams.entries());
  delete qs.__path;
  return { path: rawPath.replace(/\/+$/, '') || '/', qs };
}

async function upsertPost(supabase, data, postId = null) {
  const title = String(data.title || '').trim();
  if (!title) throw Object.assign(new Error('Blog title is required.'), { status: 400 });

  const slug = await uniqueSlug(supabase, data.slug || title, postId);
  const content_html = sanitizeRichHtml(String(data.content_html || ''));
  let excerpt = String(data.excerpt || '').trim();
  if (!excerpt && content_html) {
    const plain = stripHtml(content_html);
    excerpt = plain.length > 180 ? `${plain.slice(0, 177).replace(/\s+\S*$/, '')}...` : plain;
  }

  let status = String(data.status || 'draft').trim().toLowerCase();
  if (!ALLOWED_STATUSES.has(status)) status = 'draft';

  const now = utcNowIso();
  let existing = null;
  if (postId !== null) {
    const { data: ex } = await supabase.from('posts').select('*').eq('id', postId).maybeSingle();
    if (!ex) throw Object.assign(new Error('Post not found.'), { status: 404 });
    existing = ex;
  }

  let scheduled_at = null;
  let published_at = existing ? existing.published_at : null;

  if (status === 'scheduled') {
    scheduled_at = parseIsoToUtc(data.scheduled_at);
    if (!scheduled_at) {
      throw Object.assign(new Error('Please select a valid schedule date and time.'), { status: 400 });
    }
    if (scheduled_at <= now) {
      status = 'published';
      published_at = scheduled_at;
      scheduled_at = null;
    }
  } else if (status === 'published') {
    published_at = parseIsoToUtc(data.published_at) || published_at || now;
    scheduled_at = null;
  } else {
    scheduled_at = null;
  }

  const category_id =
    data.category_id !== null && data.category_id !== undefined && data.category_id !== '' && data.category_id !== 'null'
      ? Number(data.category_id)
      : null;

  const tags = normalizeList(data.tags || []);
  let takeaways = [];
  if (typeof data.takeaways === 'string') {
    takeaways = data.takeaways.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  } else if (Array.isArray(data.takeaways)) {
    takeaways = data.takeaways.map((s) => String(s).trim()).filter(Boolean);
  }

  const settings = await getSettingsMap(supabase);
  const author = String(data.author || '').trim() || settings.default_author || 'Mukesh Singh Chouhan';
  const read_time = String(data.read_time || '').trim() || estimateReadTime(content_html);
  const robots = ALLOWED_ROBOTS.has(data.robots) ? data.robots : 'index, follow';

  const rowPayload = {
    title,
    slug,
    excerpt,
    content_html,
    status,
    scheduled_at,
    published_at,
    category_id: Number.isFinite(category_id) ? category_id : null,
    tags,
    takeaways,
    author,
    read_time,
    featured_image: String(data.featured_image || '').trim(),
    featured_image_alt: String(data.featured_image_alt || '').trim(),
    is_featured: Boolean(data.is_featured),
    allow_comments: data.allow_comments !== false,
    seo_title: String(data.seo_title || '').trim(),
    seo_description: String(data.seo_description || '').trim(),
    seo_keywords: String(data.seo_keywords || '').trim(),
    canonical_url: String(data.canonical_url || '').trim(),
    og_image: String(data.og_image || '').trim(),
    robots,
    updated_at: now,
  };

  let saved;
  if (postId === null) {
    const { data: ins, error } = await supabase
      .from('posts')
      .insert({ ...rowPayload, views: 0, created_at: now })
      .select(POST_SELECT_FULL)
      .single();
    if (error) throw error;
    saved = ins;
  } else {
    const { data: upd, error } = await supabase
      .from('posts')
      .update(rowPayload)
      .eq('id', postId)
      .select(POST_SELECT_FULL)
      .single();
    if (error) throw error;
    saved = upd;
  }
  return formatPost(saved, true);
}

export default async function handler(req, res) {
  try {
    const { path, qs } = getApiPath(req);
    const method = (req.method || 'GET').toUpperCase();
    const supabase = getSupabase();

    // Auto-publish any due scheduled posts before serving reads/writes
    await promoteScheduledPosts(supabase);

    // ------------------------------------------------------------------
    // AUTH ROUTES
    // ------------------------------------------------------------------
    if (path === '/api/auth/me' && method === 'GET') {
      const user = await getCurrentUser(req, supabase);
      return sendJson(res, { authenticated: Boolean(user), user });
    }

    if (path === '/api/auth/login' && method === 'POST') {
      await ensureInitialAdmin(supabase);
      const body = await readJsonBody(req);
      const username = String(body.username || '').trim();
      const password = String(body.password || '');
      const { data: userRow } = await supabase
        .from('users')
        .select('*')
        .eq('username', username)
        .maybeSingle();
      if (!userRow || !verifyPassword(password, userRow.password_hash)) {
        return sendJson(res, { error: 'Invalid username or password.' }, 401);
      }
      const token = crypto.randomBytes(32).toString('base64url');
      const now = Date.now();
      const expiresAt = new Date(now + SESSION_TTL_HOURS * 3600 * 1000).toISOString();
      await supabase.from('sessions').insert({
        token,
        user_id: userRow.id,
        expires_at: expiresAt,
        created_at: new Date(now).toISOString(),
      });
      return sendJson(
        res,
        {
          user: {
            id: userRow.id,
            username: userRow.username,
            display_name: userRow.display_name,
            role: userRow.role,
          },
        },
        200,
        { 'Set-Cookie': buildSessionCookie(token, SESSION_TTL_HOURS * 3600) }
      );
    }

    if (path === '/api/auth/logout' && method === 'POST') {
      const cookies = parseCookies(req);
      const token = cookies.twm_admin_session;
      if (token) {
        await supabase.from('sessions').delete().eq('token', token);
      }
      return sendJson(res, { ok: true }, 200, { 'Set-Cookie': buildSessionCookie('', 0) });
    }

    // ------------------------------------------------------------------
    // PUBLIC READ ROUTES (Published posts only, edge-cached)
    // ------------------------------------------------------------------
    if (path === '/api/settings/public' && method === 'GET') {
      const st = await getSettingsMap(supabase);
      return sendJsonCached(res, {
        blog_title: st.blog_title || "Knowledge Hub & Batti Sir's Gyaan",
        blog_tagline: st.blog_tagline || 'Practical Marketing Wisdom & Guides',
        posts_per_page: Number(st.posts_per_page || 6),
        default_author: st.default_author || 'Mukesh Singh Chouhan',
      }, 60, 300);
    }

    if (path === '/api/categories' && method === 'GET') {
      const [{ data: cats }, { data: pubPosts }] = await Promise.all([
        supabase.from('categories').select('id, name, slug, description').order('name'),
        supabase.from('posts').select('category_id').eq('status', 'published'),
      ]);
      const counts = {};
      for (const p of pubPosts || []) {
        if (p.category_id) counts[p.category_id] = (counts[p.category_id] || 0) + 1;
      }
      return sendJsonCached(res, {
        categories: (cats || []).map((c) => ({ ...c, post_count: counts[c.id] || 0 })),
      }, 30, 120);
    }

    if (path === '/api/tags' && method === 'GET') {
      const { data: pubPosts } = await supabase.from('posts').select('tags').eq('status', 'published');
      const counts = {};
      for (const p of pubPosts || []) {
        for (const t of Array.isArray(p.tags) ? p.tags : []) {
          counts[t] = (counts[t] || 0) + 1;
        }
      }
      const tags = Object.entries(counts)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count || a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
      return sendJsonCached(res, { tags }, 30, 120);
    }

    if (path === '/api/posts' && method === 'GET') {
      const st = await getSettingsMap(supabase);
      const defaultLimit = Math.max(1, Math.min(50, Number(st.posts_per_page || 6)));
      const page = Math.max(1, parseInt(qs.page || '1', 10) || 1);
      const limit = Math.max(1, Math.min(50, parseInt(qs.limit || String(defaultLimit), 10) || defaultLimit));
      const category = (qs.category || '').trim();
      const tag = (qs.tag || '').trim();
      const search = (qs.q || '').trim();
      const sort = (qs.sort || 'newest').trim();

      let query = supabase
        .from('posts')
        .select(POST_SELECT_LIST, { count: 'exact' })
        .eq('status', 'published');

      if (category && category !== 'all') {
        const { data: cat } = await supabase
          .from('categories')
          .select('id')
          .eq('slug', category)
          .maybeSingle();
        if (!cat) {
          return sendJson(res, {
            posts: [],
            pagination: { page: 1, limit, total: 0, total_pages: 1, has_prev: false, has_next: false },
          });
        }
        query = query.eq('category_id', cat.id);
      }

      if (tag) {
        query = query.contains('tags', [tag]);
      }

      if (search) {
        const safe = search.replace(/[%_,]/g, ' ');
        query = query.or(`title.ilike.%${safe}%,excerpt.ilike.%${safe}%`);
      }

      if (sort === 'oldest') {
        query = query.order('published_at', { ascending: true, nullsFirst: false }).order('id', { ascending: true });
      } else if (sort === 'popular') {
        query = query.order('views', { ascending: false }).order('published_at', { ascending: false });
      } else if (sort === 'title') {
        query = query.order('title', { ascending: true });
      } else if (sort === 'featured') {
        query = query.order('is_featured', { ascending: false }).order('published_at', { ascending: false });
      } else {
        query = query.order('published_at', { ascending: false, nullsFirst: false }).order('id', { ascending: false });
      }

      const from = (page - 1) * limit;
      const to = from + limit - 1;
      const { data: rows, count, error } = await query.range(from, to);
      if (error) throw error;

      const total = count || 0;
      const totalPages = Math.max(1, Math.ceil(total / limit));
      return sendJsonCached(res, {
        posts: (rows || []).map((r) => formatPost(r, false)),
        pagination: {
          page: Math.min(page, totalPages),
          limit,
          total,
          total_pages: totalPages,
          has_prev: page > 1,
          has_next: page < totalPages,
        },
      }, 30, 120);
    }

    if (path.startsWith('/api/posts/') && method === 'GET') {
      const slug = decodeURIComponent(path.slice('/api/posts/'.length)).replace(/^\/+|\/+$/g, '');
      const { data: row, error } = await supabase
        .from('posts')
        .select(POST_SELECT_FULL)
        .eq('slug', slug)
        .eq('status', 'published')
        .maybeSingle();
      if (error || !row) return sendJson(res, { error: 'Post not found.' }, 404);

      if (qs.track !== '0') {
        const { data: newViews } = await supabase.rpc('increment_post_views', {
          target_post_id: row.id,
        });
        if (typeof newViews === 'number') row.views = newViews;
      }

      const { data: relatedRows } = await supabase
        .from('posts')
        .select(POST_SELECT_LIST)
        .eq('status', 'published')
        .neq('id', row.id)
        .order('published_at', { ascending: false })
        .limit(6);

      const related = (relatedRows || [])
        .sort((a, b) => {
          const aMatch = a.category_id === row.category_id ? 0 : 1;
          const bMatch = b.category_id === row.category_id ? 0 : 1;
          return aMatch - bMatch;
        })
        .slice(0, 3)
        .map((r) => formatPost(r, false));

      return sendJson(res, { post: formatPost(row, true), related });
    }

    // ------------------------------------------------------------------
    // PROTECTED ADMIN ROUTES
    // ------------------------------------------------------------------
    if (!path.startsWith('/api/admin/')) {
      return sendJson(res, { error: 'Endpoint not found.' }, 404);
    }

    const user = await getCurrentUser(req, supabase);
    if (!user) return sendJson(res, { error: 'Authentication required.' }, 401);

    // Dashboard
    if (path === '/api/admin/dashboard' && method === 'GET') {
      const [
        { count: total },
        { count: published },
        { count: scheduled },
        { count: drafts },
        { count: catCount },
        { count: mediaCount },
        { data: viewRows },
        { data: upcoming },
        { data: recent },
        { data: cats },
        { data: postCats },
      ] = await Promise.all([
        supabase.from('posts').select('id', { count: 'exact', head: true }),
        supabase.from('posts').select('id', { count: 'exact', head: true }).eq('status', 'published'),
        supabase.from('posts').select('id', { count: 'exact', head: true }).eq('status', 'scheduled'),
        supabase.from('posts').select('id', { count: 'exact', head: true }).eq('status', 'draft'),
        supabase.from('categories').select('id', { count: 'exact', head: true }),
        supabase.from('media').select('id', { count: 'exact', head: true }),
        supabase.from('posts').select('views'),
        supabase
          .from('posts')
          .select(POST_SELECT_LIST)
          .eq('status', 'scheduled')
          .order('scheduled_at', { ascending: true })
          .limit(6),
        supabase
          .from('posts')
          .select(POST_SELECT_LIST)
          .order('updated_at', { ascending: false })
          .limit(6),
        supabase.from('categories').select('id, name, slug').order('name'),
        supabase.from('posts').select('category_id'),
      ]);

      const totalViews = (viewRows || []).reduce((acc, r) => acc + Number(r.views || 0), 0);
      const catCounts = {};
      for (const p of postCats || []) {
        if (p.category_id) catCounts[p.category_id] = (catCounts[p.category_id] || 0) + 1;
      }
      const byCategory = (cats || [])
        .map((c) => ({ name: c.name, slug: c.slug, count: catCounts[c.id] || 0 }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

      return sendJson(res, {
        stats: {
          total_posts: total || 0,
          published: published || 0,
          scheduled: scheduled || 0,
          drafts: drafts || 0,
          total_views: totalViews,
          categories: catCount || 0,
          media: mediaCount || 0,
        },
        upcoming_scheduled: (upcoming || []).map((r) => formatPost(r, false)),
        recent_posts: (recent || []).map((r) => formatPost(r, false)),
        by_category: byCategory,
      });
    }

    // Admin Posts List
    if (path === '/api/admin/posts' && method === 'GET') {
      const page = Math.max(1, parseInt(qs.page || '1', 10) || 1);
      const limit = Math.max(1, Math.min(100, parseInt(qs.limit || '10', 10) || 10));
      const status = (qs.status || 'all').trim();
      const category = (qs.category || '').trim();
      const tag = (qs.tag || '').trim();
      const search = (qs.q || '').trim();
      const sort = (qs.sort || 'updated').trim();

      const [{ count: cAll }, { count: cPub }, { count: cSched }, { count: cDraft }] = await Promise.all([
        supabase.from('posts').select('id', { count: 'exact', head: true }),
        supabase.from('posts').select('id', { count: 'exact', head: true }).eq('status', 'published'),
        supabase.from('posts').select('id', { count: 'exact', head: true }).eq('status', 'scheduled'),
        supabase.from('posts').select('id', { count: 'exact', head: true }).eq('status', 'draft'),
      ]);

      let query = supabase.from('posts').select(POST_SELECT_LIST, { count: 'exact' });
      if (ALLOWED_STATUSES.has(status)) query = query.eq('status', status);
      if (category && category !== 'all') {
        const { data: cat } = await supabase.from('categories').select('id').eq('slug', category).maybeSingle();
        if (!cat) {
          return sendJson(res, {
            posts: [],
            counts: { all: cAll || 0, published: cPub || 0, scheduled: cSched || 0, draft: cDraft || 0 },
            pagination: { page: 1, limit, total: 0, total_pages: 1, has_prev: false, has_next: false },
          });
        }
        query = query.eq('category_id', cat.id);
      }
      if (tag) query = query.contains('tags', [tag]);
      if (search) {
        const safe = search.replace(/[%_,]/g, ' ');
        query = query.or(`title.ilike.%${safe}%,slug.ilike.%${safe}%,excerpt.ilike.%${safe}%`);
      }

      if (sort === 'newest') {
        query = query.order('published_at', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false });
      } else if (sort === 'scheduled') {
        query = query.order('scheduled_at', { ascending: true, nullsFirst: false });
      } else if (sort === 'views') {
        query = query.order('views', { ascending: false });
      } else if (sort === 'title') {
        query = query.order('title', { ascending: true });
      } else {
        query = query.order('updated_at', { ascending: false }).order('id', { ascending: false });
      }

      const from = (page - 1) * limit;
      const to = from + limit - 1;
      const { data: rows, count, error } = await query.range(from, to);
      if (error) throw error;
      const total = count || 0;
      const totalPages = Math.max(1, Math.ceil(total / limit));

      return sendJson(res, {
        posts: (rows || []).map((r) => formatPost(r, false)),
        counts: { all: cAll || 0, published: cPub || 0, scheduled: cSched || 0, draft: cDraft || 0 },
        pagination: {
          page: Math.min(page, totalPages),
          limit,
          total,
          total_pages: totalPages,
          has_prev: page > 1,
          has_next: page < totalPages,
        },
      });
    }

    // Create Post
    if (path === '/api/admin/posts' && method === 'POST') {
      const body = await readJsonBody(req);
      const post = await upsertPost(supabase, body, null);
      return sendJson(res, { post }, 201);
    }

    // Bulk Post Actions
    if (path === '/api/admin/posts/bulk' && method === 'POST') {
      const body = await readJsonBody(req);
      const action = String(body.action || '').trim();
      const ids = (Array.isArray(body.ids) ? body.ids : []).map(Number).filter(Number.isFinite);
      if (!ids.length) return sendJson(res, { error: 'No posts selected.' }, 400);
      const now = utcNowIso();
      if (action === 'publish') {
        for (const id of ids) {
          const { data: cur } = await supabase.from('posts').select('published_at').eq('id', id).maybeSingle();
          await supabase
            .from('posts')
            .update({
              status: 'published',
              published_at: cur?.published_at || now,
              scheduled_at: null,
              updated_at: now,
            })
            .eq('id', id);
        }
      } else if (action === 'draft') {
        await supabase
          .from('posts')
          .update({ status: 'draft', scheduled_at: null, updated_at: now })
          .in('id', ids);
      } else if (action === 'delete') {
        await supabase.from('posts').delete().in('id', ids);
      } else {
        return sendJson(res, { error: 'Unsupported bulk action.' }, 400);
      }
      return sendJson(res, { ok: true, affected: ids.length });
    }

    // Duplicate Post
    const dupMatch = path.match(/^\/api\/admin\/posts\/(\d+)\/duplicate$/);
    if (dupMatch && method === 'POST') {
      const srcId = Number(dupMatch[1]);
      const { data: src } = await supabase.from('posts').select('*').eq('id', srcId).maybeSingle();
      if (!src) return sendJson(res, { error: 'Post not found.' }, 404);
      const now = utcNowIso();
      const newSlug = await uniqueSlug(supabase, `${src.slug}-copy`);
      const { data: ins, error } = await supabase
        .from('posts')
        .insert({
          title: `${src.title} (Copy)`,
          slug: newSlug,
          excerpt: src.excerpt,
          content_html: src.content_html,
          status: 'draft',
          scheduled_at: null,
          published_at: null,
          category_id: src.category_id,
          tags: src.tags,
          takeaways: src.takeaways,
          author: src.author,
          read_time: src.read_time,
          featured_image: src.featured_image,
          featured_image_alt: src.featured_image_alt,
          is_featured: false,
          allow_comments: src.allow_comments,
          seo_title: src.seo_title,
          seo_description: src.seo_description,
          seo_keywords: src.seo_keywords,
          canonical_url: src.canonical_url,
          og_image: src.og_image,
          robots: src.robots,
          views: 0,
          created_at: now,
          updated_at: now,
        })
        .select(POST_SELECT_FULL)
        .single();
      if (error) throw error;
      return sendJson(res, { post: formatPost(ins, true) }, 201);
    }

    // Single Post GET / PUT / PATCH / DELETE
    const postMatch = path.match(/^\/api\/admin\/posts\/(\d+)$/);
    if (postMatch) {
      const postId = Number(postMatch[1]);
      if (method === 'GET') {
        const { data: row } = await supabase.from('posts').select(POST_SELECT_FULL).eq('id', postId).maybeSingle();
        if (!row) return sendJson(res, { error: 'Post not found.' }, 404);
        return sendJson(res, { post: formatPost(row, true) });
      }
      if (method === 'PUT') {
        const body = await readJsonBody(req);
        const post = await upsertPost(supabase, body, postId);
        return sendJson(res, { post });
      }
      if (method === 'PATCH') {
        const body = await readJsonBody(req);
        const { data: cur } = await supabase.from('posts').select('*').eq('id', postId).maybeSingle();
        if (!cur) return sendJson(res, { error: 'Post not found.' }, 404);
        const now = utcNowIso();
        const updates = { updated_at: now };
        if ('is_featured' in body) updates.is_featured = Boolean(body.is_featured);
        if ('status' in body && ALLOWED_STATUSES.has(body.status)) {
          updates.status = body.status;
          if (body.status === 'published') {
            updates.published_at = cur.published_at || now;
            updates.scheduled_at = null;
          } else if (body.status === 'draft') {
            updates.scheduled_at = null;
          } else if (body.status === 'scheduled' && body.scheduled_at) {
            updates.scheduled_at = parseIsoToUtc(body.scheduled_at);
          }
        }
        const { data: upd, error } = await supabase
          .from('posts')
          .update(updates)
          .eq('id', postId)
          .select(POST_SELECT_LIST)
          .single();
        if (error) throw error;
        return sendJson(res, { post: formatPost(upd, false) });
      }
      if (method === 'DELETE') {
        const { error } = await supabase.from('posts').delete().eq('id', postId);
        if (error) throw error;
        return sendJson(res, { ok: true });
      }
    }

    // Categories CRUD
    if (path === '/api/admin/categories' && method === 'GET') {
      const [{ data: cats }, { data: postCats }] = await Promise.all([
        supabase.from('categories').select('*').order('name'),
        supabase.from('posts').select('category_id'),
      ]);
      const counts = {};
      for (const p of postCats || []) {
        if (p.category_id) counts[p.category_id] = (counts[p.category_id] || 0) + 1;
      }
      return sendJson(res, {
        categories: (cats || []).map((c) => ({ ...c, post_count: counts[c.id] || 0 })),
      });
    }
    if (path === '/api/admin/categories' && method === 'POST') {
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      if (!name) return sendJson(res, { error: 'Category name is required.' }, 400);
      const slug = slugify(body.slug || name);
      const description = String(body.description || '').trim();
      const { data: cat, error } = await supabase
        .from('categories')
        .insert({ name, slug, description, created_at: utcNowIso() })
        .select('*')
        .single();
      if (error) {
        return sendJson(res, { error: 'A category with this name or slug already exists.' }, 409);
      }
      return sendJson(res, { category: { ...cat, post_count: 0 } }, 201);
    }
    const catMatch = path.match(/^\/api\/admin\/categories\/(\d+)$/);
    if (catMatch) {
      const cid = Number(catMatch[1]);
      if (method === 'PUT') {
        const body = await readJsonBody(req);
        const name = String(body.name || '').trim();
        if (!name) return sendJson(res, { error: 'Category name is required.' }, 400);
        const slug = slugify(body.slug || name);
        const description = String(body.description || '').trim();
        const { data: cat, error } = await supabase
          .from('categories')
          .update({ name, slug, description })
          .eq('id', cid)
          .select('*')
          .single();
        if (error) return sendJson(res, { error: 'Another category already uses this name or slug.' }, 409);
        const { count } = await supabase.from('posts').select('id', { count: 'exact', head: true }).eq('category_id', cid);
        return sendJson(res, { category: { ...cat, post_count: count || 0 } });
      }
      if (method === 'DELETE') {
        await supabase.from('categories').delete().eq('id', cid);
        return sendJson(res, { ok: true });
      }
    }

    // Tags Management
    if (path === '/api/admin/tags' && method === 'GET') {
      const { data: posts } = await supabase.from('posts').select('status, tags');
      const map = {};
      for (const p of posts || []) {
        for (const t of Array.isArray(p.tags) ? p.tags : []) {
          if (!map[t]) map[t] = { name: t, total: 0, published: 0, scheduled: 0, draft: 0 };
          map[t].total += 1;
          if (map[t][p.status] !== undefined) map[t][p.status] += 1;
        }
      }
      const tags = Object.values(map).sort(
        (a, b) => b.total - a.total || a.name.toLowerCase().localeCompare(b.name.toLowerCase())
      );
      return sendJson(res, { tags });
    }
    if (path === '/api/admin/tags/rename' && method === 'POST') {
      const body = await readJsonBody(req);
      const oldName = String(body.old_name || '').trim();
      const newName = String(body.new_name || '').trim();
      if (!oldName || !newName) return sendJson(res, { error: 'Both old and new tag names are required.' }, 400);
      const { data: posts } = await supabase.from('posts').select('id, tags');
      let updated = 0;
      for (const p of posts || []) {
        const list = Array.isArray(p.tags) ? p.tags : [];
        if (list.some((t) => t.toLowerCase() === oldName.toLowerCase())) {
          const next = normalizeList(list.map((t) => (t.toLowerCase() === oldName.toLowerCase() ? newName : t)));
          await supabase.from('posts').update({ tags: next }).eq('id', p.id);
          updated += 1;
        }
      }
      return sendJson(res, { ok: true, updated_posts: updated });
    }
    if (path === '/api/admin/tags/delete' && method === 'POST') {
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      if (!name) return sendJson(res, { error: 'Tag name is required.' }, 400);
      const { data: posts } = await supabase.from('posts').select('id, tags');
      let updated = 0;
      for (const p of posts || []) {
        const list = Array.isArray(p.tags) ? p.tags : [];
        const next = list.filter((t) => t.toLowerCase() !== name.toLowerCase());
        if (next.length !== list.length) {
          await supabase.from('posts').update({ tags: next }).eq('id', p.id);
          updated += 1;
        }
      }
      return sendJson(res, { ok: true, updated_posts: updated });
    }

    // Media Library (Supabase Storage)
    if (path === '/api/admin/media' && method === 'GET') {
      let query = supabase.from('media').select('*').order('created_at', { ascending: false });
      if (qs.q) {
        const safe = qs.q.replace(/[%_,]/g, ' ');
        query = query.or(`original_name.ilike.%${safe}%,alt_text.ilike.%${safe}%`);
      }
      const { data: media, error } = await query;
      if (error) throw error;
      return sendJson(res, { media: media || [] });
    }
    if (path === '/api/admin/media' && method === 'POST') {
      const body = await readJsonBody(req);
      const originalName = String(body.filename || 'image.png').slice(0, 180);
      const altText = String(body.alt_text || '').trim();
      let b64 = String(body.data_base64 || '');
      let mimeType = String(body.mime_type || '');
      if (b64.startsWith('data:') && b64.includes(',')) {
        const [hdr, payload] = b64.split(',', 2);
        const m = hdr.match(/^data:([^;]+);/);
        if (m) mimeType = m[1];
        b64 = payload;
      }
      const buffer = Buffer.from(b64, 'base64');
      if (!buffer.length) return sendJson(res, { error: 'No image data received.' }, 400);
      if (buffer.length > MAX_UPLOAD_BYTES) return sendJson(res, { error: 'Image exceeds 10 MB limit.' }, 400);

      const ext = extFromFilenameOrMime(originalName, mimeType);
      if (!ext) return sendJson(res, { error: 'Allowed formats: PNG, JPG, WEBP, GIF, SVG.' }, 400);
      const contentType = mimeType && mimeType.startsWith('image/') ? mimeType : mimeFromExt(ext);
      const datePrefix = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const filename = `${datePrefix}-${crypto.randomBytes(5).toString('hex')}${ext}`;
      const bucket = getBucketName();

      const { error: upErr } = await supabase.storage
        .from(bucket)
        .upload(filename, buffer, { contentType, upsert: false });
      if (upErr) throw upErr;

      const { data: pub } = supabase.storage.from(bucket).getPublicUrl(filename);
      const { data: mediaRow, error: dbErr } = await supabase
        .from('media')
        .insert({
          filename,
          original_name: originalName,
          mime_type: contentType,
          size_bytes: buffer.length,
          url: pub.publicUrl,
          alt_text: altText,
          created_at: utcNowIso(),
        })
        .select('*')
        .single();
      if (dbErr) throw dbErr;
      return sendJson(res, { media: mediaRow }, 201);
    }
    const mediaMatch = path.match(/^\/api\/admin\/media\/(\d+)$/);
    if (mediaMatch) {
      const mid = Number(mediaMatch[1]);
      if (method === 'PUT') {
        const body = await readJsonBody(req);
        const { data: mediaRow, error } = await supabase
          .from('media')
          .update({ alt_text: String(body.alt_text || '').trim() })
          .eq('id', mid)
          .select('*')
          .single();
        if (error) return sendJson(res, { error: 'Media not found.' }, 404);
        return sendJson(res, { media: mediaRow });
      }
      if (method === 'DELETE') {
        const { data: mediaRow } = await supabase.from('media').select('*').eq('id', mid).maybeSingle();
        if (!mediaRow) return sendJson(res, { error: 'Media not found.' }, 404);
        await supabase.storage.from(getBucketName()).remove([mediaRow.filename]);
        await supabase.from('media').delete().eq('id', mid);
        return sendJson(res, { ok: true });
      }
    }

    // Settings
    if (path === '/api/admin/settings' && method === 'GET') {
      return sendJson(res, { settings: await getSettingsMap(supabase) });
    }
    if (path === '/api/admin/settings' && method === 'PUT') {
      const body = await readJsonBody(req);
      const allowed = new Set(['blog_title', 'blog_tagline', 'posts_per_page', 'default_author', 'site_url']);
      for (const [k, v] of Object.entries(body)) {
        if (!allowed.has(k)) continue;
        const val =
          k === 'posts_per_page'
            ? String(Math.max(1, Math.min(50, parseInt(v, 10) || 6)))
            : String(v ?? '').trim();
        await supabase.from('settings').upsert({ key: k, value: val }, { onConflict: 'key' });
      }
      return sendJson(res, { settings: await getSettingsMap(supabase) });
    }

    // Password Change
    if (path === '/api/admin/password' && method === 'POST') {
      const body = await readJsonBody(req);
      const currentPw = String(body.current_password || '');
      const newPw = String(body.new_password || '');
      if (newPw.length < 8) return sendJson(res, { error: 'New password must be at least 8 characters long.' }, 400);
      const { data: uRow } = await supabase.from('users').select('*').eq('id', user.id).single();
      if (!uRow || !verifyPassword(currentPw, uRow.password_hash)) {
        return sendJson(res, { error: 'Current password is incorrect.' }, 403);
      }
      await supabase.from('users').update({ password_hash: hashPassword(newPw) }).eq('id', user.id);
      return sendJson(res, { ok: true });
    }

    // Export Backup JSON
    if (path === '/api/admin/export' && method === 'GET') {
      const [{ data: categories }, { data: postRows }, settings] = await Promise.all([
        supabase.from('categories').select('*').order('id'),
        supabase.from('posts').select(POST_SELECT_FULL).order('id'),
        getSettingsMap(supabase),
      ]);
      const payload = {
        exported_at: utcNowIso(),
        settings,
        categories: categories || [],
        posts: (postRows || []).map((r) => formatPost(r, true)),
      };
      return sendJson(res, payload, 200, {
        'Content-Disposition': 'attachment; filename="thinkwithm-blog-backup.json"',
      });
    }

    // Import Backup JSON
    if (path === '/api/admin/import' && method === 'POST') {
      const body = await readJsonBody(req);
      const catsIn = Array.isArray(body.categories) ? body.categories : [];
      const postsIn = Array.isArray(body.posts) ? body.posts : [];
      const now = utcNowIso();

      for (const c of catsIn) {
        const name = String(c.name || '').trim();
        if (!name) continue;
        const slug = slugify(c.slug || name);
        await supabase
          .from('categories')
          .upsert({ name, slug, description: String(c.description || ''), created_at: now }, { onConflict: 'slug', ignoreDuplicates: true });
      }
      const { data: allCats } = await supabase.from('categories').select('id, slug');
      const catSlugToId = {};
      for (const c of allCats || []) catSlugToId[c.slug] = c.id;

      let imported = 0;
      for (const p of postsIn) {
        if (!String(p.title || '').trim()) continue;
        const catId = catSlugToId[slugify(p.category_slug || p.category_name || '')] || null;
        await upsertPost(supabase, { ...p, category_id: catId }, null);
        imported += 1;
      }
      return sendJson(res, { ok: true, imported_posts: imported });
    }

    return sendJson(res, { error: 'Endpoint not found.' }, 404);
  } catch (err) {
    const status = Number(err.status) || 500;
    return sendJson(res, { error: err.message || 'Internal server error.' }, status);
  }
}
