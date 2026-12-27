/**
 * ThinkWithM Blog CMS Admin Studio (/insights/twm-admin)
 * Full CRUD: Dashboard, All Posts (Draft / Scheduled / Published),
 * Rich Text Editor (Quill v2 + HTML source toggle), URL slug, Categories,
 * Tags, Takeaways, Featured Image upload/picker, SEO + SERP preview,
 * Media Library, Settings, JSON Backup/Restore, Password Change.
 */
(function () {
  const state = {
    user: null,
    view: 'dashboard',
    postFilters: { status: 'all', category: 'all', tag: '', q: '', sort: 'updated', page: 1, limit: 10 },
    selectedPostIds: new Set(),
    categories: [],
    allTags: [],
    metaLoaded: false,
    editingPostId: null,
    editorQuill: null,
    editorHtmlMode: false,
    editorSlugTouched: false,
    editorTags: [],
    editorTakeaways: [],
    editorFeaturedImage: '',
    editorOgImage: '',
    counts: { all: 0, published: 0, scheduled: 0, draft: 0 },
  };

  // --------------------------------------------------------------------------
  // Utilities
  // --------------------------------------------------------------------------
  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function slugify(text) {
    return String(text || '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function refreshIcons(root) {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons(root ? { attrs: {}, root } : undefined);
    }
  }

  function formatDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function formatShortDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function isoToLocalInput(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function localInputToIso(val) {
    if (!val) return null;
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return null;
    return d.toISOString();
  }

  function formatBytes(bytes) {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB'];
    const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
    return `${(bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : 1)} ${sizes[i]}`;
  }

  function toast(message, type = 'success') {
    const container = document.getElementById('cms-toasts');
    const el = document.createElement('div');
    const styles =
      type === 'error'
        ? 'bg-red-600 text-white border-red-700'
        : type === 'info'
          ? 'bg-[#000000] text-[#FFCC00] border-[#FFCC00]'
          : 'bg-[#000000] text-white border-[#FFCC00]';
    const icon = type === 'error' ? 'alert-circle' : type === 'info' ? 'info' : 'check-circle-2';
    el.className = `flex items-center gap-2.5 px-4 py-3 rounded-xl border-2 shadow-xl text-xs font-bold transition-all ${styles}`;
    el.innerHTML = `<i data-lucide="${icon}" class="w-4 h-4 shrink-0 ${type === 'error' ? '' : 'text-[#FFCC00]'}"></i><span>${esc(message)}</span>`;
    container.appendChild(el);
    refreshIcons(el);
    setTimeout(() => {
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 250);
    }, 3400);
  }

  async function api(url, opts = {}) {
    const headers = Object.assign({}, opts.headers || {});
    let body = opts.body;
    if (body && !(body instanceof FormData) && typeof body !== 'string') {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }
    const res = await fetch(url, Object.assign({ credentials: 'same-origin' }, opts, { headers, body }));
    if (res.status === 401 && !url.includes('/api/auth/')) {
      showLogin();
      throw new Error('Session expired. Please sign in again.');
    }
    const contentType = res.headers.get('Content-Type') || '';
    const data = contentType.includes('application/json') ? await res.json() : await res.text();
    if (!res.ok) {
      throw new Error((data && data.error) || `Request failed (${res.status})`);
    }
    return data;
  }

  function statusBadge(status) {
    if (status === 'published') {
      return '<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-extrabold"><span class="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>Published</span>';
    }
    if (status === 'scheduled') {
      return '<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-extrabold"><span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>Scheduled</span>';
    }
    return '<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-neutral-200 text-neutral-800 text-[11px] font-extrabold"><span class="w-1.5 h-1.5 rounded-full bg-neutral-500"></span>Draft</span>';
  }

  function openModal(html) {
    const root = document.getElementById('cms-modal-root');
    root.innerHTML = html;
    refreshIcons(root);
    const backdrop = root.firstElementChild;
    backdrop?.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
    root.querySelectorAll('[data-modal-close]').forEach((btn) => btn.addEventListener('click', closeModal));
  }

  function closeModal() {
    document.getElementById('cms-modal-root').innerHTML = '';
  }

  function confirmDialog({ title, message, confirmText = 'Confirm', danger = false }) {
    return new Promise((resolve) => {
      openModal(`
        <div class="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div class="bg-white rounded-2xl border-2 border-[#000000] shadow-2xl max-w-md w-full p-6 space-y-4">
            <h3 class="font-display font-extrabold text-lg text-[#000000]">${esc(title)}</h3>
            <p class="text-sm text-neutral-700 leading-relaxed">${esc(message)}</p>
            <div class="flex items-center justify-end gap-2 pt-2">
              <button type="button" id="dlg-cancel" class="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-bold text-neutral-800 hover:bg-neutral-100">Cancel</button>
              <button type="button" id="dlg-confirm" class="px-4 py-2 rounded-xl text-xs font-extrabold ${danger ? 'bg-red-600 text-white hover:bg-red-700' : 'bg-[#FFCC00] text-[#000000] hover:brightness-95'}">${esc(confirmText)}</button>
            </div>
          </div>
        </div>
      `);
      document.getElementById('dlg-cancel')?.addEventListener('click', () => { closeModal(); resolve(false); });
      document.getElementById('dlg-confirm')?.addEventListener('click', () => { closeModal(); resolve(true); });
    });
  }

  async function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Failed to read file.'));
      reader.readAsDataURL(file);
    });
  }

  async function uploadImageFile(file, altText = '') {
    const data_base64 = await fileToBase64(file);
    const res = await api('/api/admin/media', {
      method: 'POST',
      body: { filename: file.name, mime_type: file.type, data_base64, alt_text: altText },
    });
    return res.media;
  }

  function updateSidebarCounts(counts) {
    if (!counts) return;
    state.counts = {
      all: counts.all ?? counts.total_posts ?? state.counts.all,
      published: counts.published ?? state.counts.published,
      scheduled: counts.scheduled ?? state.counts.scheduled,
      draft: counts.draft ?? counts.drafts ?? state.counts.draft,
    };
    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    setTxt('nav-count-all', state.counts.all);
    setTxt('nav-count-scheduled', state.counts.scheduled);
    setTxt('nav-count-draft', state.counts.draft);
    setTxt('nav-count-published', state.counts.published);
  }

  function setProgress(active) {
    document.getElementById('cms-progress')?.classList.toggle('hidden', !active);
  }

  function bindPasswordToggles(root = document) {
    root.querySelectorAll('[data-pw-toggle]').forEach((btn) => {
      if (btn.dataset.pwBound === '1') return;
      btn.dataset.pwBound = '1';
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-pw-toggle');
        const input = document.getElementById(targetId);
        if (!input) return;
        const showing = input.type === 'text';
        input.type = showing ? 'password' : 'text';
        const nextLabel = showing ? 'Show password' : 'Hide password';
        btn.setAttribute('aria-label', nextLabel);
        btn.setAttribute('title', nextLabel);
        btn.setAttribute('aria-pressed', String(!showing));
        btn.innerHTML = showing
          ? '<i data-lucide="eye" class="w-4 h-4"></i>'
          : '<i data-lucide="eye-off" class="w-4 h-4"></i>';
        refreshIcons(btn);
      });
    });
  }

  async function ensureMetaLoaded() {
    if (state.metaLoaded) return;
    await syncMeta();
  }

  async function syncMeta() {
    try {
      const [catsRes, tagsRes] = await Promise.all([
        api('/api/admin/categories'),
        api('/api/admin/tags'),
      ]);
      state.categories = catsRes.categories || [];
      state.allTags = tagsRes.tags || [];
      state.metaLoaded = true;
    } catch {}
  }

  // --------------------------------------------------------------------------
  // Auth Shell
  // --------------------------------------------------------------------------
  function showLogin() {
    document.getElementById('cms-loading').classList.add('hidden');
    document.getElementById('cms-app').classList.add('hidden');
    document.getElementById('cms-login-view').classList.remove('hidden');
    refreshIcons(document.getElementById('cms-login-view'));
  }

  function showApp(user) {
    state.user = user;
    document.getElementById('sidebar-username').textContent = user.username || 'admin';
    document.getElementById('cms-loading').classList.add('hidden');
    document.getElementById('cms-login-view').classList.add('hidden');
    document.getElementById('cms-app').classList.remove('hidden');
    refreshIcons(document.getElementById('cms-app'));
  }

  function updateSidebarActive(view, statusFilter) {
    document.querySelectorAll('.twm-nav-item').forEach((btn) => {
      const bv = btn.getAttribute('data-view');
      const bs = btn.getAttribute('data-filter-status') || '';
      const active =
        (view === 'posts' && bv === 'posts' && ((statusFilter === 'all' && !bs) || statusFilter === bs)) ||
        (view !== 'posts' && bv === view && !bs);
      btn.classList.toggle('active', active);
      btn.classList.toggle('text-neutral-300', !active);
    });
  }

  function setTopbar(title, actionsHtml = '') {
    document.getElementById('topbar-title').textContent = title;
    const act = document.getElementById('topbar-actions');
    act.innerHTML = actionsHtml;
    refreshIcons(act);
  }

  function closeMobileSidebar() {
    document.getElementById('cms-sidebar').classList.add('-translate-x-full');
    document.getElementById('sidebar-backdrop').classList.add('hidden');
  }

  async function navigate(view, opts = {}) {
    closeMobileSidebar();
    state.view = view;
    if (view === 'posts') {
      if (opts.status !== undefined) state.postFilters.status = opts.status;
      if (opts.tag !== undefined) state.postFilters.tag = opts.tag;
      if (opts.category !== undefined) state.postFilters.category = opts.category;
      if (opts.page !== undefined) state.postFilters.page = opts.page;
      state.selectedPostIds.clear();
    }
    updateSidebarActive(view, state.postFilters.status);
    setProgress(true);
    try {
      if (view === 'dashboard') await renderDashboard();
      else if (view === 'posts') {
        if (!state.metaLoaded) ensureMetaLoaded();
        await renderPosts();
      } else if (view === 'editor') {
        await ensureMetaLoaded();
        await renderEditor(opts.postId ?? null);
      } else if (view === 'enquiries') await renderEnquiries(opts);
      else if (view === 'email-data') await renderEmailData(opts);
      else if (view === 'pages') await renderPages();
      else if (view === 'page-editor') await renderPageEditor(opts.pageKey);
      else if (view === 'redirects') await renderRedirects();
      else if (view === 'seo-files') await renderSeoFiles();
      else if (view === 'categories') await renderCategories();
      else if (view === 'tags') await renderTags();
      else if (view === 'media') await renderMediaLibrary();
      else if (view === 'settings') await renderSettings();
    } finally {
      setProgress(false);
    }
  }

  // --------------------------------------------------------------------------
  // 1. DASHBOARD VIEW
  // --------------------------------------------------------------------------
  async function renderDashboard() {
    setTopbar(
      'Dashboard',
      `<button type="button" id="tb-new-post" class="px-4 py-2 rounded-xl bg-[#FFCC00] text-[#000000] font-extrabold text-xs hover:brightness-95 transition inline-flex items-center gap-1.5">
        <i data-lucide="plus" class="w-4 h-4"></i><span>New Post</span>
      </button>`
    );
    document.getElementById('tb-new-post')?.addEventListener('click', () => navigate('editor', { postId: null }));

    const main = document.getElementById('cms-main');
    const data = await api('/api/admin/dashboard');
    const s = data.stats;
    updateSidebarCounts(s);
    const maxCat = Math.max(1, ...data.by_category.map((c) => c.count));

    main.innerHTML = `
      <div class="space-y-6">
        <!-- KPI Cards -->
        <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          <div class="bg-white rounded-2xl border border-neutral-200 p-5 space-y-1.5">
            <div class="text-xs font-bold uppercase text-neutral-500 flex items-center justify-between">
              <span>Total Posts</span><i data-lucide="file-text" class="w-4 h-4 text-neutral-400"></i>
            </div>
            <div class="font-display text-3xl font-extrabold">${s.total_posts}</div>
          </div>
          <div class="bg-white rounded-2xl border border-neutral-200 p-5 space-y-1.5 cursor-pointer hover:border-[#000000] transition" data-kpi-status="published">
            <div class="text-xs font-bold uppercase text-emerald-700 flex items-center justify-between">
              <span>Published</span><i data-lucide="check-circle-2" class="w-4 h-4 text-emerald-600"></i>
            </div>
            <div class="font-display text-3xl font-extrabold text-emerald-700">${s.published}</div>
          </div>
          <div class="bg-white rounded-2xl border border-neutral-200 p-5 space-y-1.5 cursor-pointer hover:border-[#000000] transition" data-kpi-status="scheduled">
            <div class="text-xs font-bold uppercase text-amber-700 flex items-center justify-between">
              <span>Scheduled</span><i data-lucide="calendar-clock" class="w-4 h-4 text-amber-600"></i>
            </div>
            <div class="font-display text-3xl font-extrabold text-amber-700">${s.scheduled}</div>
          </div>
          <div class="bg-white rounded-2xl border border-neutral-200 p-5 space-y-1.5 cursor-pointer hover:border-[#000000] transition" data-kpi-status="draft">
            <div class="text-xs font-bold uppercase text-neutral-600 flex items-center justify-between">
              <span>Drafts</span><i data-lucide="file-edit" class="w-4 h-4 text-neutral-500"></i>
            </div>
            <div class="font-display text-3xl font-extrabold">${s.drafts}</div>
          </div>
          <div class="bg-[#000000] text-white rounded-2xl border border-[#000000] p-5 space-y-1.5">
            <div class="text-xs font-bold uppercase text-[#FFCC00] flex items-center justify-between">
              <span>Total Views</span><i data-lucide="eye" class="w-4 h-4 text-[#FFCC00]"></i>
            </div>
            <div class="font-display text-3xl font-extrabold text-[#FFCC00]">${Number(s.total_views).toLocaleString()}</div>
          </div>
          <div class="bg-white rounded-2xl border border-neutral-200 p-5 space-y-1.5">
            <div class="text-xs font-bold uppercase text-neutral-500 flex items-center justify-between">
              <span>Media Files</span><i data-lucide="image" class="w-4 h-4 text-neutral-400"></i>
            </div>
            <div class="font-display text-3xl font-extrabold">${s.media}</div>
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <!-- Upcoming Scheduled Queue -->
          <div class="lg:col-span-7 bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
            <div class="flex items-center justify-between">
              <h3 class="font-display font-extrabold text-base flex items-center gap-2">
                <i data-lucide="calendar-clock" class="w-5 h-5 text-amber-600"></i>
                Upcoming Scheduled Posts
              </h3>
              <button type="button" data-goto-status="scheduled" class="text-xs font-bold underline">View all</button>
            </div>
            ${
              data.upcoming_scheduled.length
                ? `<div class="divide-y divide-neutral-100">
                    ${data.upcoming_scheduled
                      .map(
                        (p) => `
                      <div class="py-3 flex items-center justify-between gap-4">
                        <div class="min-w-0">
                          <div class="font-bold text-sm truncate">${esc(p.title)}</div>
                          <div class="text-xs text-amber-700 font-semibold mt-0.5">
                            Scheduled for ${esc(formatDate(p.scheduled_at))} • ${esc(p.category_name)}
                          </div>
                        </div>
                        <button type="button" data-edit-post="${p.id}" class="px-3 py-1.5 rounded-lg bg-neutral-100 hover:bg-[#FFCC00] text-xs font-bold shrink-0">Edit</button>
                      </div>`
                      )
                      .join('')}
                  </div>`
                : `<div class="rounded-xl bg-[#F7F7F7] border border-dashed border-neutral-300 p-6 text-center text-xs text-neutral-600 space-y-2">
                    <p>No scheduled posts queued right now.</p>
                    <button type="button" id="dash-schedule-cta" class="px-3.5 py-2 rounded-lg bg-[#000000] text-[#FFCC00] font-bold">Schedule a Post</button>
                  </div>`
            }
          </div>

          <!-- Posts by Category -->
          <div class="lg:col-span-5 bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
            <div class="flex items-center justify-between">
              <h3 class="font-display font-extrabold text-base flex items-center gap-2">
                <i data-lucide="bar-chart-3" class="w-5 h-5"></i>
                Posts by Category
              </h3>
              <button type="button" id="dash-manage-cats" class="text-xs font-bold underline">Manage</button>
            </div>
            <div class="space-y-3">
              ${data.by_category
                .map(
                  (c) => `
                <div class="space-y-1">
                  <div class="flex items-center justify-between text-xs font-bold">
                    <span>${esc(c.name)}</span>
                    <span class="text-neutral-500">${c.count}</span>
                  </div>
                  <div class="h-2.5 rounded-full bg-neutral-100 overflow-hidden">
                    <div class="h-full bg-[#FFCC00] rounded-full" style="width:${Math.round((c.count / maxCat) * 100)}%"></div>
                  </div>
                </div>`
                )
                .join('')}
            </div>
          </div>
        </div>

        <!-- Recent Posts -->
        <div class="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
          <div class="px-6 py-4 border-b border-neutral-200 flex items-center justify-between">
            <h3 class="font-display font-extrabold text-base">Recently Updated Posts</h3>
            <button type="button" data-goto-status="all" class="text-xs font-bold underline">Open All Posts</button>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-sm text-left">
              <thead class="bg-[#F7F7F7] text-[11px] uppercase tracking-wider text-neutral-500">
                <tr>
                  <th class="px-6 py-3 font-extrabold">Title</th>
                  <th class="px-4 py-3 font-extrabold">Category</th>
                  <th class="px-4 py-3 font-extrabold">Status</th>
                  <th class="px-4 py-3 font-extrabold">Views</th>
                  <th class="px-4 py-3 font-extrabold">Updated</th>
                  <th class="px-6 py-3 text-right font-extrabold">Action</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-neutral-100">
                ${data.recent_posts
                  .map(
                    (p) => `
                  <tr class="hover:bg-neutral-50">
                    <td class="px-6 py-3.5 font-bold max-w-xs truncate">${esc(p.title)}</td>
                    <td class="px-4 py-3.5 text-xs font-semibold text-neutral-700">${esc(p.category_name)}</td>
                    <td class="px-4 py-3.5">${statusBadge(p.status)}</td>
                    <td class="px-4 py-3.5 text-xs font-bold">${p.views}</td>
                    <td class="px-4 py-3.5 text-xs text-neutral-500">${esc(formatShortDate(p.updated_at))}</td>
                    <td class="px-6 py-3.5 text-right whitespace-nowrap space-x-1">
                      <button type="button" data-edit-post="${p.id}" class="px-2.5 py-1 rounded-lg bg-neutral-100 hover:bg-[#FFCC00] text-xs font-bold">Edit</button>
                      ${
                        p.status === 'published'
                          ? `<a href="/insights/${encodeURIComponent(p.slug)}" target="_blank" class="inline-block px-2.5 py-1 rounded-lg bg-[#000000] text-white text-xs font-bold hover:opacity-90">View</a>`
                          : ''
                      }
                    </td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
    refreshIcons(main);

    main.querySelectorAll('[data-kpi-status],[data-goto-status]').forEach((el) => {
      el.addEventListener('click', () => {
        const st = el.getAttribute('data-kpi-status') || el.getAttribute('data-goto-status');
        navigate('posts', { status: st, page: 1, tag: '' });
      });
    });
    main.querySelectorAll('[data-edit-post]').forEach((btn) => {
      btn.addEventListener('click', () => navigate('editor', { postId: Number(btn.getAttribute('data-edit-post')) }));
    });
    main.querySelector('#dash-schedule-cta')?.addEventListener('click', () => navigate('editor', { postId: null }));
    main.querySelector('#dash-manage-cats')?.addEventListener('click', () => navigate('categories'));
  }

  // --------------------------------------------------------------------------
  // 2. ALL POSTS VIEW (with Status Tabs, Filters, Bulk Actions & Pagination)
  // --------------------------------------------------------------------------
  async function renderPosts() {
    const f = state.postFilters;
    const statusLabel =
      f.status === 'scheduled' ? 'Scheduled Posts' : f.status === 'draft' ? 'Draft Posts' : f.status === 'published' ? 'Published Posts' : 'All Posts';
    setTopbar(
      statusLabel,
      `<button type="button" id="tb-new-post" class="px-4 py-2 rounded-xl bg-[#FFCC00] text-[#000000] font-extrabold text-xs hover:brightness-95 transition inline-flex items-center gap-1.5">
        <i data-lucide="plus" class="w-4 h-4"></i><span>New Post</span>
      </button>`
    );
    document.getElementById('tb-new-post')?.addEventListener('click', () => navigate('editor', { postId: null }));

    const qs = new URLSearchParams({
      page: String(f.page),
      limit: String(f.limit),
      status: f.status,
      category: f.category,
      sort: f.sort,
    });
    if (f.q) qs.set('q', f.q);
    if (f.tag) qs.set('tag', f.tag);

    const data = await api(`/api/admin/posts?${qs.toString()}`);
    updateSidebarCounts(data.counts);
    const posts = data.posts;
    const pag = data.pagination;

    const main = document.getElementById('cms-main');
    const tabCls = (st) =>
      `px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${
        f.status === st ? 'bg-[#000000] text-[#FFCC00]' : 'bg-white text-neutral-700 border border-neutral-200 hover:border-[#000000]'
      }`;

    main.innerHTML = `
      <div class="space-y-5">
        <!-- Tabs + Filters -->
        <div class="bg-white rounded-2xl border border-neutral-200 p-4 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex flex-wrap gap-2">
              <button type="button" data-tab-status="all" class="${tabCls('all')}">All (${data.counts.all})</button>
              <button type="button" data-tab-status="published" class="${tabCls('published')}">Published (${data.counts.published})</button>
              <button type="button" data-tab-status="scheduled" class="${tabCls('scheduled')}">Scheduled (${data.counts.scheduled})</button>
              <button type="button" data-tab-status="draft" class="${tabCls('draft')}">Drafts (${data.counts.draft})</button>
            </div>
            ${
              f.tag
                ? `<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFCC00] text-[#000000] text-xs font-extrabold">
                    Tag: ${esc(f.tag)}
                    <button type="button" id="clear-tag-filter" aria-label="Clear tag filter"><i data-lucide="x" class="w-3.5 h-3.5"></i></button>
                  </span>`
                : ''
            }
          </div>

          <div class="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div class="md:col-span-5 relative">
              <i data-lucide="search" class="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2"></i>
              <input id="posts-search" type="search" value="${esc(f.q)}" placeholder="Search by title, slug, or tag…"
                class="w-full pl-10 pr-4 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#000000] focus:ring-2 focus:ring-[#FFCC00]" />
            </div>
            <div class="md:col-span-3">
              <select id="posts-category" class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm bg-white focus:outline-none focus:border-[#000000]">
                <option value="all">All Categories</option>
                ${state.categories
                  .map(
                    (c) => `<option value="${esc(c.slug)}" ${f.category === c.slug ? 'selected' : ''}>${esc(c.name)}</option>`
                  )
                  .join('')}
              </select>
            </div>
            <div class="md:col-span-2">
              <select id="posts-sort" class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm bg-white focus:outline-none focus:border-[#000000]">
                <option value="updated" ${f.sort === 'updated' ? 'selected' : ''}>Recently Updated</option>
                <option value="newest" ${f.sort === 'newest' ? 'selected' : ''}>Newest Date</option>
                <option value="scheduled" ${f.sort === 'scheduled' ? 'selected' : ''}>Schedule Soonest</option>
                <option value="views" ${f.sort === 'views' ? 'selected' : ''}>Most Viewed</option>
                <option value="title" ${f.sort === 'title' ? 'selected' : ''}>Title A–Z</option>
              </select>
            </div>
            <div class="md:col-span-2">
              <button type="button" id="posts-apply-search" class="w-full py-2.5 rounded-xl bg-[#000000] text-[#FFCC00] text-sm font-extrabold hover:opacity-90">
                Apply
              </button>
            </div>
          </div>

          <!-- Bulk Actions Bar -->
          <div id="bulk-bar" class="hidden flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#FFCC00]/25 border border-[#FFCC00]">
            <span class="text-xs font-extrabold"><span id="bulk-count">0</span> post(s) selected</span>
            <div class="flex flex-wrap gap-2">
              <button type="button" data-bulk="publish" class="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold">Publish Selected</button>
              <button type="button" data-bulk="draft" class="px-3 py-1.5 rounded-lg bg-neutral-800 text-white text-xs font-bold">Move to Draft</button>
              <button type="button" data-bulk="delete" class="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold">Delete Selected</button>
            </div>
          </div>
        </div>

        <!-- Posts Table -->
        <div class="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-sm text-left">
              <thead class="bg-[#F7F7F7] text-[11px] uppercase tracking-wider text-neutral-500 border-b border-neutral-200">
                <tr>
                  <th class="px-4 py-3 w-10"><input type="checkbox" id="check-all-posts" class="accent-[#000000] w-4 h-4" /></th>
                  <th class="px-4 py-3 font-extrabold">Post</th>
                  <th class="px-4 py-3 font-extrabold">Category</th>
                  <th class="px-4 py-3 font-extrabold">Status &amp; Date</th>
                  <th class="px-4 py-3 font-extrabold">Views</th>
                  <th class="px-4 py-3 font-extrabold text-center">Featured</th>
                  <th class="px-5 py-3 text-right font-extrabold">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-neutral-100">
                ${
                  posts.length
                    ? posts
                        .map(
                          (p) => `
                        <tr class="hover:bg-neutral-50 align-middle">
                          <td class="px-4 py-3.5"><input type="checkbox" data-check-post="${p.id}" class="accent-[#000000] w-4 h-4" /></td>
                          <td class="px-4 py-3.5">
                            <div class="flex items-center gap-3 min-w-[260px]">
                              ${
                                p.featured_image
                                  ? `<img src="${esc(p.featured_image)}" alt="" class="w-12 h-12 rounded-lg object-cover border border-neutral-200 shrink-0" />`
                                  : `<div class="w-12 h-12 rounded-lg bg-[#F7F7F7] border border-neutral-200 flex items-center justify-center text-neutral-400 shrink-0"><i data-lucide="file-text" class="w-5 h-5"></i></div>`
                              }
                              <div class="min-w-0">
                                <button type="button" data-edit-post="${p.id}" class="font-extrabold text-[#000000] hover:underline text-left line-clamp-2">${esc(p.title)}</button>
                                <div class="text-[11px] font-mono text-neutral-500 truncate">/insights/${esc(p.slug)}</div>
                              </div>
                            </div>
                          </td>
                          <td class="px-4 py-3.5">
                            <span class="px-2.5 py-1 rounded-md bg-[#F7F7F7] border border-neutral-200 text-[11px] font-bold whitespace-nowrap">${esc(p.category_name)}</span>
                          </td>
                          <td class="px-4 py-3.5 whitespace-nowrap">
                            ${statusBadge(p.status)}
                            <div class="text-[11px] text-neutral-500 mt-1">
                              ${
                                p.status === 'scheduled'
                                  ? `Go live: ${esc(formatDate(p.scheduled_at))}`
                                  : p.status === 'published'
                                    ? `Published: ${esc(formatShortDate(p.published_at))}`
                                    : `Edited: ${esc(formatShortDate(p.updated_at))}`
                              }
                            </div>
                          </td>
                          <td class="px-4 py-3.5 text-xs font-bold">${p.views}</td>
                          <td class="px-4 py-3.5 text-center">
                            <button type="button" data-toggle-featured="${p.id}" data-cur="${p.is_featured ? '1' : '0'}" title="Toggle Featured"
                              class="p-1.5 rounded-lg hover:bg-neutral-100">
                              <i data-lucide="star" class="w-4 h-4 ${p.is_featured ? 'fill-[#FFCC00] text-[#000000]' : 'text-neutral-300'}"></i>
                            </button>
                          </td>
                          <td class="px-5 py-3.5 text-right whitespace-nowrap">
                            <div class="inline-flex items-center gap-1">
                              <button type="button" data-edit-post="${p.id}" title="Edit" class="p-2 rounded-lg bg-neutral-100 hover:bg-[#FFCC00] transition"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
                              ${
                                p.status === 'published'
                                  ? `<a href="/insights/${encodeURIComponent(p.slug)}" target="_blank" title="View Live" class="p-2 rounded-lg bg-[#000000] text-[#FFCC00] hover:opacity-90 transition"><i data-lucide="external-link" class="w-3.5 h-3.5"></i></a>`
                                  : ''
                              }
                              <button type="button" data-dup-post="${p.id}" title="Duplicate as Draft" class="p-2 rounded-lg bg-neutral-100 hover:bg-neutral-200 transition"><i data-lucide="copy" class="w-3.5 h-3.5"></i></button>
                              <button type="button" data-del-post="${p.id}" data-del-title="${esc(p.title)}" title="Delete" class="p-2 rounded-lg bg-red-50 text-red-600 hover:bg-red-600 hover:text-white transition"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                            </div>
                          </td>
                        </tr>`
                        )
                        .join('')
                    : `<tr><td colspan="7" class="px-6 py-12 text-center text-sm text-neutral-500">No blog posts match your filters yet.</td></tr>`
                }
              </tbody>
            </table>
          </div>

          <!-- Pagination -->
          <div class="px-5 py-4 border-t border-neutral-200 flex flex-wrap items-center justify-between gap-3 bg-[#FAFAFA]">
            <div class="text-xs font-semibold text-neutral-600">
              Showing page <strong>${pag.page}</strong> of <strong>${pag.total_pages}</strong> (${pag.total} total)
            </div>
            <div class="flex items-center gap-1.5">
              <button type="button" data-page-num="${pag.page - 1}" ${pag.has_prev ? '' : 'disabled'}
                class="px-3 py-1.5 rounded-lg border border-neutral-300 text-xs font-bold bg-white hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed">Prev</button>
              ${Array.from({ length: pag.total_pages }, (_, i) => i + 1)
                .map(
                  (n) => `<button type="button" data-page-num="${n}" class="px-3 py-1.5 rounded-lg text-xs font-extrabold ${
                    n === pag.page ? 'bg-[#000000] text-[#FFCC00]' : 'bg-white border border-neutral-300 hover:bg-neutral-100'
                  }">${n}</button>`
                )
                .join('')}
              <button type="button" data-page-num="${pag.page + 1}" ${pag.has_next ? '' : 'disabled'}
                class="px-3 py-1.5 rounded-lg border border-neutral-300 text-xs font-bold bg-white hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed">Next</button>
            </div>
          </div>
        </div>
      </div>
    `;
    refreshIcons(main);

    const updateBulkBar = () => {
      const bar = document.getElementById('bulk-bar');
      const countEl = document.getElementById('bulk-count');
      countEl.textContent = state.selectedPostIds.size;
      bar.classList.toggle('hidden', state.selectedPostIds.size === 0);
    };

    main.querySelectorAll('[data-tab-status]').forEach((btn) => {
      btn.addEventListener('click', () => navigate('posts', { status: btn.getAttribute('data-tab-status'), page: 1 }));
    });
    document.getElementById('clear-tag-filter')?.addEventListener('click', () => navigate('posts', { tag: '', page: 1 }));
    const applyFilters = () => {
      f.q = document.getElementById('posts-search').value.trim();
      f.category = document.getElementById('posts-category').value;
      f.sort = document.getElementById('posts-sort').value;
      f.page = 1;
      renderPosts();
    };
    document.getElementById('posts-apply-search')?.addEventListener('click', applyFilters);
    document.getElementById('posts-search')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') applyFilters();
    });
    document.getElementById('posts-category')?.addEventListener('change', applyFilters);
    document.getElementById('posts-sort')?.addEventListener('change', applyFilters);

    document.getElementById('check-all-posts')?.addEventListener('change', (e) => {
      state.selectedPostIds.clear();
      main.querySelectorAll('[data-check-post]').forEach((cb) => {
        cb.checked = e.target.checked;
        if (cb.checked) state.selectedPostIds.add(Number(cb.getAttribute('data-check-post')));
      });
      updateBulkBar();
    });
    main.querySelectorAll('[data-check-post]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const id = Number(cb.getAttribute('data-check-post'));
        if (cb.checked) state.selectedPostIds.add(id);
        else state.selectedPostIds.delete(id);
        updateBulkBar();
      });
    });

    main.querySelectorAll('[data-bulk]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const action = btn.getAttribute('data-bulk');
        const ids = Array.from(state.selectedPostIds);
        if (!ids.length) return;
        if (action === 'delete') {
          const ok = await confirmDialog({
            title: 'Delete selected posts?',
            message: `This will permanently delete ${ids.length} selected blog post(s).`,
            confirmText: 'Delete Permanently',
            danger: true,
          });
          if (!ok) return;
        }
        try {
          await api('/api/admin/posts/bulk', { method: 'POST', body: { action, ids } });
          toast(`Updated ${ids.length} post(s).`);
          state.selectedPostIds.clear();
          await syncMeta();
          await renderPosts();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });

    main.querySelectorAll('[data-edit-post]').forEach((btn) => {
      btn.addEventListener('click', () => navigate('editor', { postId: Number(btn.getAttribute('data-edit-post')) }));
    });
    main.querySelectorAll('[data-toggle-featured]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.getAttribute('data-toggle-featured'));
        const cur = btn.getAttribute('data-cur') === '1';
        try {
          await api(`/api/admin/posts/${id}`, { method: 'PATCH', body: { is_featured: !cur } });
          toast(!cur ? 'Marked as featured.' : 'Removed from featured.');
          await renderPosts();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
    main.querySelectorAll('[data-dup-post]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          const res = await api(`/api/admin/posts/${btn.getAttribute('data-dup-post')}/duplicate`, { method: 'POST' });
          toast('Post duplicated as draft.');
          await syncMeta();
          navigate('editor', { postId: res.post.id });
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
    main.querySelectorAll('[data-del-post]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ok = await confirmDialog({
          title: 'Delete blog post?',
          message: `Permanently delete "${btn.getAttribute('data-del-title')}"?`,
          confirmText: 'Delete',
          danger: true,
        });
        if (!ok) return;
        try {
          await api(`/api/admin/posts/${btn.getAttribute('data-del-post')}`, { method: 'DELETE' });
          toast('Post deleted.');
          await syncMeta();
          await renderPosts();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
    main.querySelectorAll('[data-page-num]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = Number(btn.getAttribute('data-page-num'));
        if (p >= 1 && p <= pag.total_pages) navigate('posts', { page: p });
      });
    });
  }

  // --------------------------------------------------------------------------
  // 3. POST EDITOR (CREATE / EDIT — Rich Text, Slug, SEO, Schedule, Media)
  // --------------------------------------------------------------------------
  async function renderEditor(postId) {
    state.editingPostId = postId;
    state.editorHtmlMode = false;
    let post = {
      title: '',
      slug: '',
      excerpt: '',
      content_html: '',
      status: 'draft',
      scheduled_at: '',
      published_at: '',
      category_id: state.categories[0]?.id || '',
      tags: [],
      takeaways: [],
      author: 'Mukesh Singh Chouhan',
      read_time: '',
      featured_image: '',
      featured_image_alt: '',
      is_featured: false,
      allow_comments: true,
      seo_title: '',
      seo_description: '',
      seo_keywords: '',
      canonical_url: '',
      og_image: '',
      robots: 'index, follow',
    };

    if (postId) {
      const res = await api(`/api/admin/posts/${postId}`);
      post = res.post;
    } else {
      try {
        const st = await api('/api/admin/settings');
        post.author = st.settings.default_author || post.author;
      } catch {}
    }

    state.editorSlugTouched = Boolean(postId);
    state.editorTags = Array.isArray(post.tags) ? [...post.tags] : [];
    state.editorTakeaways = Array.isArray(post.takeaways) ? [...post.takeaways] : [];
    state.editorFeaturedImage = post.featured_image || '';
    state.editorOgImage = post.og_image || '';

    setTopbar(
      postId ? 'Edit Blog Post' : 'Create New Blog Post',
      `<button type="button" id="ed-back-btn" class="px-3.5 py-2 rounded-xl border border-neutral-300 bg-white text-xs font-bold hover:bg-neutral-100">← All Posts</button>
       ${postId ? `<button type="button" id="ed-duplicate-btn" class="px-3.5 py-2 rounded-xl border border-neutral-300 bg-white text-xs font-bold hover:bg-neutral-100 inline-flex items-center gap-1.5"><i data-lucide="copy" class="w-3.5 h-3.5"></i><span>Duplicate</span></button>` : ''}
       <button type="button" id="ed-preview-btn" class="px-3.5 py-2 rounded-xl bg-neutral-900 text-white text-xs font-bold hover:opacity-90 inline-flex items-center gap-1.5">
         <i data-lucide="eye" class="w-3.5 h-3.5 text-[#FFCC00]"></i><span>Preview</span>
       </button>
       <button type="button" id="ed-save-top-btn" class="px-4 py-2 rounded-xl bg-[#FFCC00] text-[#000000] font-extrabold text-xs hover:brightness-95">
         Save Post
       </button>`
    );

    const main = document.getElementById('cms-main');
    main.innerHTML = `
      <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <!-- LEFT MAIN COLUMN -->
        <div class="xl:col-span-8 space-y-5">
          <!-- Title & URL Slug -->
          <div class="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
            <div>
              <label for="ed-title" class="block text-xs font-extrabold uppercase tracking-wider text-neutral-600 mb-1.5">Blog Title *</label>
              <input id="ed-title" type="text" value="${esc(post.title)}" placeholder="Enter a compelling blog post title…"
                class="w-full px-4 py-3.5 rounded-xl border-2 border-neutral-200 font-display font-extrabold text-xl text-[#000000] focus:outline-none focus:border-[#000000] focus:ring-2 focus:ring-[#FFCC00]" />
            </div>

            <div class="flex flex-wrap items-center gap-2 text-xs">
              <span class="font-bold text-neutral-500">Permalink URL:</span>
              <div class="flex-1 min-w-[220px] flex items-center rounded-lg border border-neutral-300 bg-[#FAFAFA] overflow-hidden">
                <span class="px-2.5 py-1.5 bg-neutral-100 border-r border-neutral-200 font-mono text-neutral-500">/insights/</span>
                <input id="ed-slug" type="text" value="${esc(post.slug)}" placeholder="auto-generated-url-slug"
                  class="flex-1 px-2.5 py-1.5 font-mono text-[#000000] bg-transparent focus:outline-none" />
              </div>
              <button type="button" id="ed-regen-slug" class="px-2.5 py-1.5 rounded-lg border border-neutral-300 font-bold hover:bg-neutral-100">Auto-generate</button>
            </div>
          </div>

          <!-- Rich Text Editor -->
          <div class="bg-white rounded-2xl border border-neutral-200 p-6 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <label class="text-xs font-extrabold uppercase tracking-wider text-neutral-600">Article Content (Rich Text Editor)</label>
              <div class="flex items-center gap-2">
                <span id="ed-word-stats" class="text-[11px] font-bold text-neutral-500">0 words • 1 min read</span>
                <div class="inline-flex rounded-lg border border-neutral-300 overflow-hidden text-xs font-bold">
                  <button type="button" id="ed-mode-visual" class="px-3 py-1 bg-[#000000] text-[#FFCC00]">Visual</button>
                  <button type="button" id="ed-mode-html" class="px-3 py-1 bg-white text-neutral-700 hover:bg-neutral-100">HTML</button>
                </div>
              </div>
            </div>

            <div id="ed-quill-container" class="twm-quill-wrap">
              <div id="ed-quill-editor"></div>
            </div>
            <textarea id="ed-html-source" class="hidden w-full min-h-[380px] p-4 rounded-xl border border-neutral-300 font-mono text-xs bg-[#0A0A0A] text-[#FFCC00] focus:outline-none" placeholder="<p>Write HTML here...</p>"></textarea>
          </div>

          <!-- Excerpt -->
          <div class="bg-white rounded-2xl border border-neutral-200 p-6 space-y-2">
            <label for="ed-excerpt" class="block text-xs font-extrabold uppercase tracking-wider text-neutral-600">Excerpt / Short Summary</label>
            <p class="text-xs text-neutral-500">Displayed on the Knowledge Hub listing cards and used as fallback meta description.</p>
            <textarea id="ed-excerpt" rows="3" placeholder="Brief 1–2 sentence summary of what readers will learn…"
              class="w-full px-4 py-3 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#000000] focus:ring-2 focus:ring-[#FFCC00]">${esc(post.excerpt)}</textarea>
          </div>

          <!-- Key Takeaways -->
          <div class="bg-white rounded-2xl border border-neutral-200 p-6 space-y-3">
            <div class="flex items-center justify-between">
              <div>
                <h3 class="text-xs font-extrabold uppercase tracking-wider text-neutral-600">Key Takeaways</h3>
                <p class="text-xs text-neutral-500">Bullet highlights shown on ThinkWithM article cards and inside the article summary box.</p>
              </div>
            </div>
            <div id="ed-takeaways-list" class="space-y-2"></div>
            <div class="flex gap-2">
              <input id="ed-takeaway-input" type="text" placeholder="Add a takeaway point and press Enter…"
                class="flex-1 px-3.5 py-2 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#000000]" />
              <button type="button" id="ed-takeaway-add" class="px-4 py-2 rounded-xl bg-[#000000] text-[#FFCC00] text-xs font-extrabold">Add</button>
            </div>
          </div>

          <!-- SEO & Social Meta -->
          <div class="bg-white rounded-2xl border border-neutral-200 p-6 space-y-5">
            <div class="flex items-center justify-between border-b border-neutral-100 pb-3">
              <div class="flex items-center gap-2">
                <i data-lucide="search-check" class="w-5 h-5 text-[#000000]"></i>
                <h3 class="font-display font-extrabold text-base">SEO &amp; Social Metadata</h3>
              </div>
              <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FFCC00]/30 text-[#000000]">Live SERP Preview</span>
            </div>

            <!-- Live Google Snippet Preview -->
            <div class="p-4 rounded-xl bg-[#FAFAFA] border border-neutral-200 space-y-1">
              <div class="text-[11px] text-neutral-500 font-mono truncate">https://thinkwithm.com/insights/<span id="serp-slug">${esc(post.slug || 'your-post-url')}</span></div>
              <div id="serp-title" class="text-base font-bold text-[#1a0dab] leading-snug truncate">${esc(post.seo_title || post.title || 'Your SEO Title Preview')}</div>
              <div id="serp-desc" class="text-xs text-neutral-600 line-clamp-2">${esc(post.seo_description || post.excerpt || 'Add a meta description to control how this post appears in Google search results.')}</div>
            </div>

            <div class="space-y-4">
              <div>
                <div class="flex justify-between text-xs mb-1">
                  <label for="ed-seo-title" class="font-extrabold uppercase tracking-wider text-neutral-600">SEO Title</label>
                  <span id="ed-seo-title-count" class="font-bold text-neutral-500">0 / 60</span>
                </div>
                <input id="ed-seo-title" type="text" value="${esc(post.seo_title)}" placeholder="Defaults to Blog Title if left empty"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#000000]" />
              </div>

              <div>
                <div class="flex justify-between text-xs mb-1">
                  <label for="ed-seo-desc" class="font-extrabold uppercase tracking-wider text-neutral-600">Meta Description</label>
                  <span id="ed-seo-desc-count" class="font-bold text-neutral-500">0 / 160</span>
                </div>
                <textarea id="ed-seo-desc" rows="2" placeholder="Compelling 120–160 character summary for search engines…"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#000000]">${esc(post.seo_description)}</textarea>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label for="ed-seo-keywords" class="block text-xs font-extrabold uppercase tracking-wider text-neutral-600 mb-1">Focus / Meta Keywords</label>
                  <input id="ed-seo-keywords" type="text" value="${esc(post.seo_keywords)}" placeholder="e.g., SEO guide, digital marketing, GA4"
                    class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#000000]" />
                </div>
                <div>
                  <label for="ed-robots" class="block text-xs font-extrabold uppercase tracking-wider text-neutral-600 mb-1">Search Indexing (Robots)</label>
                  <select id="ed-robots" class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm bg-white focus:outline-none focus:border-[#000000]">
                    ${['index, follow', 'noindex, follow', 'index, nofollow', 'noindex, nofollow']
                      .map((r) => `<option value="${r}" ${post.robots === r ? 'selected' : ''}>${r}</option>`)
                      .join('')}
                  </select>
                </div>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label for="ed-canonical" class="block text-xs font-extrabold uppercase tracking-wider text-neutral-600 mb-1">Canonical URL</label>
                  <input id="ed-canonical" type="url" value="${esc(post.canonical_url)}" placeholder="Optional custom canonical URL"
                    class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#000000]" />
                </div>
                <div>
                  <label for="ed-og-image" class="block text-xs font-extrabold uppercase tracking-wider text-neutral-600 mb-1">Open Graph (Social Share) Image</label>
                  <div class="flex gap-2">
                    <input id="ed-og-image" type="text" value="${esc(post.og_image)}" placeholder="Defaults to Featured Image"
                      class="flex-1 px-3 py-2.5 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:border-[#000000]" />
                    <button type="button" id="ed-pick-og" class="px-3 py-2 rounded-xl border border-neutral-300 text-xs font-bold hover:bg-neutral-100">Pick</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- RIGHT SIDEBAR -->
        <div class="xl:col-span-4 space-y-5 xl:sticky xl:top-20">
          <!-- Publish & Schedule Box -->
          <div class="bg-white rounded-2xl border-2 border-[#000000] p-5 space-y-4 shadow-sm">
            <div class="flex items-center justify-between">
              <h3 class="font-display font-extrabold text-sm uppercase tracking-wider">Publish Settings</h3>
              ${statusBadge(post.status)}
            </div>

            <div>
              <label for="ed-status" class="block text-xs font-bold text-neutral-600 mb-1">Post Status</label>
              <select id="ed-status" class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm font-bold bg-white">
                <option value="draft" ${post.status === 'draft' ? 'selected' : ''}>Draft</option>
                <option value="scheduled" ${post.status === 'scheduled' ? 'selected' : ''}>Scheduled</option>
                <option value="published" ${post.status === 'published' ? 'selected' : ''}>Published</option>
              </select>
            </div>

            <div id="ed-schedule-wrap" class="${post.status === 'scheduled' ? '' : 'hidden'}">
              <label for="ed-scheduled-at" class="block text-xs font-bold text-amber-800 mb-1">Schedule Date &amp; Time *</label>
              <input id="ed-scheduled-at" type="datetime-local" value="${esc(isoToLocalInput(post.scheduled_at))}"
                class="w-full px-3.5 py-2.5 rounded-xl border-2 border-amber-300 bg-amber-50 text-sm font-semibold focus:outline-none focus:border-amber-600" />
              <p class="text-[11px] text-neutral-500 mt-1">Post auto-publishes automatically when this time arrives.</p>
            </div>

            <div id="ed-published-wrap" class="${post.status === 'published' ? '' : 'hidden'}">
              <label for="ed-published-at" class="block text-xs font-bold text-neutral-600 mb-1">Publish Date &amp; Time</label>
              <input id="ed-published-at" type="datetime-local" value="${esc(isoToLocalInput(post.published_at))}"
                class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#000000]" />
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label for="ed-author" class="block text-xs font-bold text-neutral-600 mb-1">Author</label>
                <input id="ed-author" type="text" value="${esc(post.author)}"
                  class="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-semibold" />
              </div>
              <div>
                <label for="ed-read-time" class="block text-xs font-bold text-neutral-600 mb-1">Read Time</label>
                <input id="ed-read-time" type="text" value="${esc(post.read_time)}" placeholder="Auto"
                  class="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-semibold" />
              </div>
            </div>

            <div class="space-y-2 pt-1 border-t border-neutral-100 text-xs font-semibold">
              <label class="flex items-center justify-between cursor-pointer py-1">
                <span>Featured Post (pinned first)</span>
                <input id="ed-featured" type="checkbox" ${post.is_featured ? 'checked' : ''} class="w-4 h-4 accent-[#000000]" />
              </label>
              <label class="flex items-center justify-between cursor-pointer py-1">
                <span>Allow Comments / Feedback</span>
                <input id="ed-comments" type="checkbox" ${post.allow_comments !== false ? 'checked' : ''} class="w-4 h-4 accent-[#000000]" />
              </label>
            </div>

            <div class="grid grid-cols-2 gap-2 pt-2">
              <button type="button" id="ed-btn-draft" class="py-2.5 px-3 rounded-xl border border-neutral-300 bg-white text-xs font-extrabold hover:bg-neutral-100">Save Draft</button>
              <button type="button" id="ed-btn-schedule" class="py-2.5 px-3 rounded-xl bg-amber-100 text-amber-900 border border-amber-300 text-xs font-extrabold hover:bg-amber-200">Schedule</button>
            </div>
            <button type="button" id="ed-btn-publish" class="w-full py-3 rounded-xl bg-[#FFCC00] text-[#000000] font-extrabold text-sm hover:brightness-95 transition">
              ${post.status === 'published' ? 'Update Published Post' : 'Publish Now'}
            </button>

            ${
              postId
                ? `<div class="flex items-center justify-between pt-2 border-t border-neutral-100 text-xs">
                    ${post.status === 'published' ? `<a href="/insights/${encodeURIComponent(post.slug)}" target="_blank" class="font-bold underline">View Live Post ↗</a>` : '<span></span>'}
                    <button type="button" id="ed-btn-delete" class="font-bold text-red-600 hover:underline">Delete Post</button>
                  </div>`
                : ''
            }
          </div>

          <!-- Category Box -->
          <div class="bg-white rounded-2xl border border-neutral-200 p-5 space-y-3">
            <h3 class="font-display font-extrabold text-sm uppercase tracking-wider">Category</h3>
            <select id="ed-category" class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm bg-white">
              <option value="">Uncategorised</option>
              ${state.categories
                .map((c) => `<option value="${c.id}" ${Number(post.category_id) === Number(c.id) ? 'selected' : ''}>${esc(c.name)}</option>`)
                .join('')}
            </select>
            <div class="flex gap-2">
              <input id="ed-new-cat" type="text" placeholder="+ New category name"
                class="flex-1 px-3 py-2 rounded-xl border border-neutral-300 text-xs" />
              <button type="button" id="ed-add-cat-btn" class="px-3 py-2 rounded-xl bg-[#000000] text-[#FFCC00] text-xs font-bold">Add</button>
            </div>
          </div>

          <!-- Tags Box -->
          <div class="bg-white rounded-2xl border border-neutral-200 p-5 space-y-3">
            <h3 class="font-display font-extrabold text-sm uppercase tracking-wider">Tags</h3>
            <div id="ed-tags-chips" class="flex flex-wrap gap-1.5"></div>
            <div class="flex gap-2">
              <input id="ed-tag-input" type="text" placeholder="Type tag &amp; press Enter"
                class="flex-1 px-3 py-2 rounded-xl border border-neutral-300 text-xs" />
              <button type="button" id="ed-tag-add-btn" class="px-3 py-2 rounded-xl bg-[#000000] text-[#FFCC00] text-xs font-bold">Add</button>
            </div>
            ${
              state.allTags.length
                ? `<div class="pt-1">
                    <div class="text-[10px] font-bold uppercase text-neutral-400 mb-1.5">Existing Tags</div>
                    <div class="flex flex-wrap gap-1">
                      ${state.allTags
                        .slice(0, 12)
                        .map((t) => `<button type="button" data-suggest-tag="${esc(t.name)}" class="px-2 py-0.5 rounded bg-neutral-100 hover:bg-[#FFCC00] text-[11px] font-semibold">${esc(t.name)}</button>`)
                        .join('')}
                    </div>
                  </div>`
                : ''
            }
          </div>

          <!-- Featured Image Box -->
          <div class="bg-white rounded-2xl border border-neutral-200 p-5 space-y-3">
            <h3 class="font-display font-extrabold text-sm uppercase tracking-wider">Featured Image</h3>
            <div id="ed-feat-preview" class="${state.editorFeaturedImage ? '' : 'hidden'} space-y-2">
              <img id="ed-feat-img" src="${esc(state.editorFeaturedImage)}" alt="Featured preview" class="w-full h-44 object-cover rounded-xl border border-neutral-200" />
              <button type="button" id="ed-feat-remove" class="text-xs font-bold text-red-600 hover:underline">Remove Featured Image</button>
            </div>
            <div id="ed-feat-drop" class="rounded-xl border-2 border-dashed border-neutral-300 bg-[#FAFAFA] p-4 text-center space-y-2 hover:border-[#000000] transition cursor-pointer">
              <i data-lucide="upload-cloud" class="w-6 h-6 mx-auto text-neutral-500"></i>
              <div class="text-xs font-bold text-neutral-700">Drop image here or click to upload</div>
              <input id="ed-feat-file" type="file" accept="image/*" class="hidden" />
            </div>
            <div class="flex gap-2">
              <button type="button" id="ed-feat-library" class="flex-1 py-2 rounded-xl border border-neutral-300 text-xs font-bold hover:bg-neutral-100">Media Library</button>
            </div>
            <input id="ed-feat-url" type="text" value="${esc(state.editorFeaturedImage)}" placeholder="Or paste image URL (/uploads/... or https://...)"
              class="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs" />
            <input id="ed-feat-alt" type="text" value="${esc(post.featured_image_alt)}" placeholder="Image Alt Text (for SEO &amp; accessibility)"
              class="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs" />
          </div>
        </div>
      </div>
    `;
    refreshIcons(main);

    // Initialize Quill v2 Rich Text Editor
    const quill = new Quill('#ed-quill-editor', {
      theme: 'snow',
      placeholder: 'Write your article here… use headings, lists, quotes, images, and links.',
      modules: {
        toolbar: {
          container: [
            [{ header: [1, 2, 3, 4, false] }],
            ['bold', 'italic', 'underline', 'strike'],
            [{ color: [] }, { background: [] }],
            [{ list: 'ordered' }, { list: 'bullet' }],
            [{ indent: '-1' }, { indent: '+1' }],
            [{ align: [] }],
            ['blockquote', 'code-block'],
            ['link', 'image', 'video'],
            ['clean'],
          ],
          handlers: {
            image: () => {
              openMediaPicker((item) => {
                const range = quill.getSelection(true) || { index: quill.getLength() };
                quill.insertEmbed(range.index, 'image', item.url);
                quill.setSelection(range.index + 1);
              });
            },
          },
        },
      },
    });
    if (post.content_html) {
      quill.clipboard.dangerouslyPasteHTML(post.content_html);
    }
    state.editorQuill = quill;

    const normalizeQuillHtml = (raw) => {
      if (!raw || raw === '<p><br></p>') return '';
      const wrap = document.createElement('div');
      wrap.innerHTML = raw;
      wrap.querySelectorAll('.ql-ui').forEach((n) => n.remove());
      wrap.querySelectorAll('ol').forEach((ol) => {
        const items = Array.from(ol.children).filter((el) => el.tagName === 'LI');
        if (!items.length || !items.some((li) => li.getAttribute('data-list') === 'bullet')) return;
        const frag = document.createDocumentFragment();
        let curList = null;
        let curType = null;
        items.forEach((li) => {
          const isBullet = li.getAttribute('data-list') === 'bullet';
          const tag = isBullet ? 'ul' : 'ol';
          li.removeAttribute('data-list');
          if (curType !== tag) {
            curList = document.createElement(tag);
            frag.appendChild(curList);
            curType = tag;
          }
          curList.appendChild(li);
        });
        ol.replaceWith(frag);
      });
      return wrap.innerHTML;
    };

    const getEditorHtml = () => {
      if (state.editorHtmlMode) return document.getElementById('ed-html-source').value;
      return normalizeQuillHtml(quill.root.innerHTML);
    };

    const updateWordStats = () => {
      const plain = getEditorHtml().replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      const words = plain ? plain.split(' ').length : 0;
      const mins = Math.max(1, Math.ceil(words / 200));
      document.getElementById('ed-word-stats').textContent = `${words} words • ${mins} min read`;
    };
    quill.on('text-change', updateWordStats);
    updateWordStats();

    // Visual / HTML mode toggle
    const visualBtn = document.getElementById('ed-mode-visual');
    const htmlBtn = document.getElementById('ed-mode-html');
    const quillWrap = document.getElementById('ed-quill-container');
    const htmlArea = document.getElementById('ed-html-source');
    htmlBtn.addEventListener('click', () => {
      if (state.editorHtmlMode) return;
      htmlArea.value = normalizeQuillHtml(quill.root.innerHTML);
      quillWrap.classList.add('hidden');
      htmlArea.classList.remove('hidden');
      state.editorHtmlMode = true;
      htmlBtn.className = 'px-3 py-1 bg-[#000000] text-[#FFCC00]';
      visualBtn.className = 'px-3 py-1 bg-white text-neutral-700 hover:bg-neutral-100';
    });
    visualBtn.addEventListener('click', () => {
      if (!state.editorHtmlMode) return;
      quill.clipboard.dangerouslyPasteHTML(htmlArea.value);
      htmlArea.classList.add('hidden');
      quillWrap.classList.remove('hidden');
      state.editorHtmlMode = false;
      visualBtn.className = 'px-3 py-1 bg-[#000000] text-[#FFCC00]';
      htmlBtn.className = 'px-3 py-1 bg-white text-neutral-700 hover:bg-neutral-100';
      updateWordStats();
    });
    htmlArea.addEventListener('input', updateWordStats);

    // Title -> auto slug & SERP live preview
    const titleInput = document.getElementById('ed-title');
    const slugInput = document.getElementById('ed-slug');
    const seoTitleInput = document.getElementById('ed-seo-title');
    const seoDescInput = document.getElementById('ed-seo-desc');
    const excerptInput = document.getElementById('ed-excerpt');

    const updateSerp = () => {
      const sTitle = seoTitleInput.value.trim() || titleInput.value.trim() || 'Your SEO Title Preview';
      const sDesc = seoDescInput.value.trim() || excerptInput.value.trim() || 'Add a meta description to control how this post appears in Google search results.';
      document.getElementById('serp-slug').textContent = slugInput.value.trim() || 'your-post-url';
      document.getElementById('serp-title').textContent = sTitle;
      document.getElementById('serp-desc').textContent = sDesc;
      const tLen = seoTitleInput.value.length;
      const dLen = seoDescInput.value.length;
      const tEl = document.getElementById('ed-seo-title-count');
      const dEl = document.getElementById('ed-seo-desc-count');
      tEl.textContent = `${tLen} / 60`;
      tEl.className = `font-bold ${tLen > 60 ? 'text-red-600' : tLen >= 40 ? 'text-emerald-700' : 'text-neutral-500'}`;
      dEl.textContent = `${dLen} / 160`;
      dEl.className = `font-bold ${dLen > 160 ? 'text-red-600' : dLen >= 100 ? 'text-emerald-700' : 'text-neutral-500'}`;
    };

    titleInput.addEventListener('input', () => {
      if (!state.editorSlugTouched) slugInput.value = slugify(titleInput.value);
      updateSerp();
    });
    slugInput.addEventListener('input', () => {
      state.editorSlugTouched = true;
      updateSerp();
    });
    document.getElementById('ed-regen-slug').addEventListener('click', () => {
      state.editorSlugTouched = false;
      slugInput.value = slugify(titleInput.value);
      updateSerp();
    });
    seoTitleInput.addEventListener('input', updateSerp);
    seoDescInput.addEventListener('input', updateSerp);
    excerptInput.addEventListener('input', updateSerp);
    updateSerp();

    // Takeaways chips
    const renderTakeaways = () => {
      const box = document.getElementById('ed-takeaways-list');
      box.innerHTML = state.editorTakeaways
        .map(
          (t, i) => `
        <div class="flex items-center gap-2 bg-[#F7F7F7] px-3 py-2 rounded-xl border border-neutral-200 text-xs font-semibold">
          <i data-lucide="check" class="w-3.5 h-3.5 text-[#000000] shrink-0"></i>
          <span class="flex-1">${esc(t)}</span>
          <button type="button" data-rm-takeaway="${i}" class="text-neutral-400 hover:text-red-600"><i data-lucide="x" class="w-3.5 h-3.5"></i></button>
        </div>`
        )
        .join('');
      refreshIcons(box);
      box.querySelectorAll('[data-rm-takeaway]').forEach((b) =>
        b.addEventListener('click', () => {
          state.editorTakeaways.splice(Number(b.getAttribute('data-rm-takeaway')), 1);
          renderTakeaways();
        })
      );
    };
    const addTakeaway = () => {
      const inp = document.getElementById('ed-takeaway-input');
      const val = inp.value.trim();
      if (!val) return;
      state.editorTakeaways.push(val);
      inp.value = '';
      renderTakeaways();
    };
    document.getElementById('ed-takeaway-add').addEventListener('click', addTakeaway);
    document.getElementById('ed-takeaway-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addTakeaway();
      }
    });
    renderTakeaways();

    // Tags chips
    const renderTagsChips = () => {
      const box = document.getElementById('ed-tags-chips');
      box.innerHTML = state.editorTags
        .map(
          (t, i) => `
        <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#000000] text-[#FFCC00] text-xs font-bold">
          ${esc(t)}
          <button type="button" data-rm-tag="${i}" class="hover:text-white"><i data-lucide="x" class="w-3 h-3"></i></button>
        </span>`
        )
        .join('');
      refreshIcons(box);
      box.querySelectorAll('[data-rm-tag]').forEach((b) =>
        b.addEventListener('click', () => {
          state.editorTags.splice(Number(b.getAttribute('data-rm-tag')), 1);
          renderTagsChips();
        })
      );
    };
    const addTagVal = (raw) => {
      raw.split(',').forEach((part) => {
        const val = part.trim();
        if (val && !state.editorTags.some((t) => t.toLowerCase() === val.toLowerCase())) {
          state.editorTags.push(val);
        }
      });
      renderTagsChips();
    };
    const tagInput = document.getElementById('ed-tag-input');
    document.getElementById('ed-tag-add-btn').addEventListener('click', () => {
      addTagVal(tagInput.value);
      tagInput.value = '';
    });
    tagInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
        addTagVal(tagInput.value);
        tagInput.value = '';
      }
    });
    main.querySelectorAll('[data-suggest-tag]').forEach((btn) =>
      btn.addEventListener('click', () => addTagVal(btn.getAttribute('data-suggest-tag')))
    );
    renderTagsChips();

    // Quick add category
    document.getElementById('ed-add-cat-btn').addEventListener('click', async () => {
      const inp = document.getElementById('ed-new-cat');
      const name = inp.value.trim();
      if (!name) return;
      try {
        const res = await api('/api/admin/categories', { method: 'POST', body: { name } });
        state.categories.push(res.category);
        const sel = document.getElementById('ed-category');
        const opt = document.createElement('option');
        opt.value = res.category.id;
        opt.textContent = res.category.name;
        opt.selected = true;
        sel.appendChild(opt);
        inp.value = '';
        toast(`Category "${res.category.name}" created.`);
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    // Status visibility toggle
    const statusSel = document.getElementById('ed-status');
    const syncStatusFields = () => {
      document.getElementById('ed-schedule-wrap').classList.toggle('hidden', statusSel.value !== 'scheduled');
      document.getElementById('ed-published-wrap').classList.toggle('hidden', statusSel.value !== 'published');
    };
    statusSel.addEventListener('change', syncStatusFields);

    // Featured image controls
    const setFeaturedImage = (url) => {
      state.editorFeaturedImage = url || '';
      document.getElementById('ed-feat-url').value = state.editorFeaturedImage;
      document.getElementById('ed-feat-img').src = state.editorFeaturedImage;
      document.getElementById('ed-feat-preview').classList.toggle('hidden', !state.editorFeaturedImage);
    };
    document.getElementById('ed-feat-remove').addEventListener('click', () => setFeaturedImage(''));
    document.getElementById('ed-feat-url').addEventListener('input', (e) => setFeaturedImage(e.target.value.trim()));
    const dropZone = document.getElementById('ed-feat-drop');
    const fileInput = document.getElementById('ed-feat-file');
    dropZone.addEventListener('click', () => fileInput.click());
    dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('border-[#000000]', 'bg-[#FFCC00]/10'); });
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('border-[#000000]', 'bg-[#FFCC00]/10'));
    const handleFeatUpload = async (file) => {
      if (!file) return;
      try {
        toast('Uploading image…', 'info');
        const media = await uploadImageFile(file, document.getElementById('ed-feat-alt').value.trim());
        setFeaturedImage(media.url);
        toast('Featured image uploaded.');
      } catch (err) {
        toast(err.message, 'error');
      }
    };
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('border-[#000000]', 'bg-[#FFCC00]/10');
      handleFeatUpload(e.dataTransfer.files[0]);
    });
    fileInput.addEventListener('change', () => handleFeatUpload(fileInput.files[0]));
    document.getElementById('ed-feat-library').addEventListener('click', () => {
      openMediaPicker((item) => {
        setFeaturedImage(item.url);
        if (item.alt_text && !document.getElementById('ed-feat-alt').value) {
          document.getElementById('ed-feat-alt').value = item.alt_text;
        }
      });
    });
    document.getElementById('ed-pick-og').addEventListener('click', () => {
      openMediaPicker((item) => {
        document.getElementById('ed-og-image').value = item.url;
      });
    });

    // Save helper
    const collectPayload = (overrideStatus) => {
      const st = overrideStatus || statusSel.value;
      const schedVal = document.getElementById('ed-scheduled-at').value;
      const pubVal = document.getElementById('ed-published-at').value;
      return {
        title: titleInput.value.trim(),
        slug: slugInput.value.trim() || slugify(titleInput.value),
        excerpt: excerptInput.value.trim(),
        content_html: getEditorHtml(),
        status: st,
        scheduled_at: st === 'scheduled' ? localInputToIso(schedVal) : null,
        published_at: st === 'published' && pubVal ? localInputToIso(pubVal) : null,
        category_id: document.getElementById('ed-category').value || null,
        tags: state.editorTags,
        takeaways: state.editorTakeaways,
        author: document.getElementById('ed-author').value.trim(),
        read_time: document.getElementById('ed-read-time').value.trim(),
        featured_image: state.editorFeaturedImage,
        featured_image_alt: document.getElementById('ed-feat-alt').value.trim(),
        is_featured: document.getElementById('ed-featured').checked,
        allow_comments: document.getElementById('ed-comments').checked,
        seo_title: seoTitleInput.value.trim(),
        seo_description: seoDescInput.value.trim(),
        seo_keywords: document.getElementById('ed-seo-keywords').value.trim(),
        canonical_url: document.getElementById('ed-canonical').value.trim(),
        og_image: document.getElementById('ed-og-image').value.trim(),
        robots: document.getElementById('ed-robots').value,
      };
    };

    const savePost = async (overrideStatus) => {
      const payload = collectPayload(overrideStatus);
      if (!payload.title) {
        toast('Please enter a blog title.', 'error');
        titleInput.focus();
        return;
      }
      if (payload.status === 'scheduled' && !payload.scheduled_at) {
        statusSel.value = 'scheduled';
        syncStatusFields();
        toast('Pick a schedule date & time first.', 'error');
        document.getElementById('ed-scheduled-at').focus();
        return;
      }
      try {
        const res = state.editingPostId
          ? await api(`/api/admin/posts/${state.editingPostId}`, { method: 'PUT', body: payload })
          : await api('/api/admin/posts', { method: 'POST', body: payload });
        state.editingPostId = res.post.id;
        await syncMeta();
        toast(
          res.post.status === 'published'
            ? 'Post published live!'
            : res.post.status === 'scheduled'
              ? `Post scheduled for ${formatDate(res.post.scheduled_at)}.`
              : 'Draft saved.'
        );
        await renderEditor(res.post.id);
      } catch (err) {
        toast(err.message, 'error');
      }
    };

    document.getElementById('ed-back-btn').addEventListener('click', () => navigate('posts', { status: 'all' }));
    document.getElementById('ed-duplicate-btn')?.addEventListener('click', async () => {
      try {
        const res = await api(`/api/admin/posts/${postId}/duplicate`, { method: 'POST' });
        toast('Blog post duplicated as draft!');
        navigate('editor', { postId: res.post.id });
      } catch (err) {
        toast(err.message || 'Could not duplicate post.', 'error');
      }
    });
    document.getElementById('ed-save-top-btn').addEventListener('click', () => savePost());
    document.getElementById('ed-btn-draft').addEventListener('click', () => savePost('draft'));
    document.getElementById('ed-btn-schedule').addEventListener('click', () => {
      statusSel.value = 'scheduled';
      syncStatusFields();
      if (!document.getElementById('ed-scheduled-at').value) {
        toast('Select a future date & time, then click Schedule again.', 'info');
        document.getElementById('ed-scheduled-at').focus();
        return;
      }
      savePost('scheduled');
    });
    document.getElementById('ed-btn-publish').addEventListener('click', () => savePost('published'));

    document.getElementById('ed-btn-delete')?.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Delete this blog post?',
        message: 'This action cannot be undone.',
        confirmText: 'Delete Permanently',
        danger: true,
      });
      if (!ok) return;
      try {
        await api(`/api/admin/posts/${state.editingPostId}`, { method: 'DELETE' });
        toast('Post deleted.');
        navigate('posts', { status: 'all' });
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    // Live Post Preview Modal
    document.getElementById('ed-preview-btn').addEventListener('click', () => {
      const p = collectPayload();
      const catName = state.categories.find((c) => String(c.id) === String(p.category_id))?.name || 'Uncategorised';
      openModal(`
        <div class="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div class="bg-white rounded-3xl border-2 border-[#000000] max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
            <div class="px-6 py-4 bg-[#000000] text-white flex items-center justify-between">
              <div class="flex items-center gap-2 text-xs font-bold">
                <span class="px-2.5 py-0.5 rounded bg-[#FFCC00] text-[#000000] uppercase">Live Preview</span>
                <span class="text-neutral-400 font-mono">/insights/${esc(p.slug || 'preview')}</span>
              </div>
              <button type="button" data-modal-close class="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>
            <div class="p-6 sm:p-10 overflow-y-auto twm-scroll space-y-6">
              <div class="space-y-3">
                <div class="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span class="px-2.5 py-1 rounded bg-[#FFCC00] text-[#000000]">${esc(catName)}</span>
                  <span class="text-neutral-500">${esc(p.author)} • ${esc(p.read_time || 'Auto read time')}</span>
                  ${statusBadge(p.status)}
                </div>
                <h1 class="font-display text-2xl sm:text-4xl font-extrabold text-[#000000] leading-tight">${esc(p.title || 'Untitled Post')}</h1>
                ${p.excerpt ? `<p class="text-base text-neutral-600 leading-relaxed">${esc(p.excerpt)}</p>` : ''}
              </div>
              ${p.featured_image ? `<img src="${esc(p.featured_image)}" alt="${esc(p.featured_image_alt)}" class="w-full max-h-[380px] object-cover rounded-2xl border border-neutral-200" />` : ''}
              ${
                p.takeaways.length
                  ? `<div class="p-5 rounded-2xl bg-[#F7F7F7] border border-neutral-200 space-y-2">
                      <div class="text-xs font-extrabold uppercase tracking-wider text-neutral-600">Key Takeaways</div>
                      ${p.takeaways.map((t) => `<div class="flex items-start gap-2 text-sm font-semibold"><i data-lucide="check-circle-2" class="w-4 h-4 text-[#000000] fill-[#FFCC00] shrink-0 mt-0.5"></i><span>${esc(t)}</span></div>`).join('')}
                    </div>`
                  : ''
              }
              <div class="twm-prose">${p.content_html || '<p class="text-neutral-400">No content written yet.</p>'}</div>
              ${
                p.tags.length
                  ? `<div class="flex flex-wrap gap-2 pt-4 border-t border-neutral-200">
                      ${p.tags.map((t) => `<span class="px-3 py-1 rounded-full bg-neutral-100 text-xs font-bold">#${esc(t)}</span>`).join('')}
                    </div>`
                  : ''
              }
            </div>
          </div>
        </div>
      `);
    });
  }

  // --------------------------------------------------------------------------
  // 3B. ENQUIRIES / LEADS VIEW
  // --------------------------------------------------------------------------
  async function renderEnquiries(opts = {}) {
    const status = opts.status || state.enqStatus || 'all';
    const q = opts.q !== undefined ? opts.q : (state.enqQuery || '');
    const page = opts.page || state.enqPage || 1;
    state.enqStatus = status;
    state.enqQuery = q;
    state.enqPage = page;

    setTopbar(
      'Enquiries & Leads',
      `<a href="/api/admin/enquiries/export" class="px-4 py-2 rounded-xl bg-[#000000] text-[#FFCC00] font-extrabold text-xs hover:opacity-90 inline-flex items-center gap-1.5">
        <i data-lucide="download" class="w-4 h-4"></i><span>Export CSV</span>
      </a>`
    );

    const qs = new URLSearchParams({ status, page: String(page), limit: '20' });
    if (q) qs.set('q', q);
    const main = document.getElementById('cms-main');

    let data;
    try {
      data = await api(`/api/admin/enquiries?${qs.toString()}`);
    } catch (err) {
      main.innerHTML = `<div class="bg-amber-50 border border-amber-200 rounded-2xl p-6 text-sm text-amber-900 space-y-2">
        <div class="font-extrabold">Enquiries table not found yet</div>
        <p>${esc(err.message)}</p>
        <p class="text-xs">Run <code>supabase/migration_enquiries.sql</code> in Supabase SQL Editor, then refresh this tab.</p>
      </div>`;
      return;
    }

    const badge = document.getElementById('nav-count-enquiries');
    if (badge) {
      badge.textContent = data.counts.new;
      badge.classList.toggle('hidden', !data.counts.new);
    }

    const trackNames = {
      consulting: 'Business Consulting',
      services: 'Marketing Services',
      student: 'Digital Marketing Training',
      corporate: 'Corporate Training',
    };
    const tabCls = (st) =>
      `px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${
        status === st ? 'bg-[#000000] text-[#FFCC00]' : 'bg-white text-neutral-700 border border-neutral-200 hover:border-[#000000]'
      }`;

    main.innerHTML = `
      <div class="space-y-5">
        <div class="bg-white rounded-2xl border border-neutral-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap gap-2">
            <button type="button" data-enq-tab="all" class="${tabCls('all')}">All (${data.counts.all})</button>
            <button type="button" data-enq-tab="new" class="${tabCls('new')}">New (${data.counts.new})</button>
            <button type="button" data-enq-tab="contacted" class="${tabCls('contacted')}">Contacted (${data.counts.contacted})</button>
            <button type="button" data-enq-tab="closed" class="${tabCls('closed')}">Closed (${data.counts.closed})</button>
          </div>
          <div class="flex gap-2 w-full sm:w-auto">
            <input id="enq-search" type="search" value="${esc(q)}" placeholder="Search name, email, phone…"
              class="flex-1 sm:w-64 px-3.5 py-2 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:border-[#000000]" />
            <button type="button" id="enq-search-btn" class="px-3.5 py-2 rounded-xl bg-[#000000] text-[#FFCC00] text-xs font-extrabold">Search</button>
          </div>
        </div>

        <div class="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-sm text-left">
              <thead class="bg-[#F7F7F7] text-[11px] uppercase tracking-wider text-neutral-500 border-b border-neutral-200">
                <tr>
                  <th class="px-5 py-3 font-extrabold">Lead</th>
                  <th class="px-4 py-3 font-extrabold">Track</th>
                  <th class="px-4 py-3 font-extrabold">Message</th>
                  <th class="px-4 py-3 font-extrabold">Email Alert</th>
                  <th class="px-4 py-3 font-extrabold">Status</th>
                  <th class="px-5 py-3 text-right font-extrabold">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-neutral-100">
                ${
                  data.enquiries.length
                    ? data.enquiries
                        .map(
                          (enq) => `
                        <tr class="hover:bg-neutral-50 align-top">
                          <td class="px-5 py-3.5 min-w-[200px]">
                            <div class="font-extrabold text-[#000000]">${esc(enq.full_name)}</div>
                            <a href="mailto:${encodeURIComponent(enq.email)}" class="text-xs text-neutral-600 hover:underline block">${esc(enq.email)}</a>
                            <a href="tel:${esc(enq.phone)}" class="text-xs text-neutral-600 hover:underline block">${esc(enq.phone)}</a>
                            <div class="text-[10px] text-neutral-400 mt-1">${esc(formatDate(enq.created_at))}${enq.page_url ? ` • ${esc(enq.page_url)}` : ''}</div>
                          </td>
                          <td class="px-4 py-3.5">
                            <span class="px-2.5 py-1 rounded-md bg-[#FFCC00]/40 text-[#000000] text-[11px] font-bold whitespace-nowrap">${esc(trackNames[enq.journey] || enq.journey)}</span>
                            ${enq.organisation_or_role ? `<div class="text-[11px] text-neutral-500 mt-1">${esc(enq.organisation_or_role)}</div>` : ''}
                          </td>
                          <td class="px-4 py-3.5 max-w-xs">
                            <p class="text-xs text-neutral-700 line-clamp-2">${esc(enq.goal)}</p>
                          </td>
                          <td class="px-4 py-3.5 whitespace-nowrap">
                            ${
                              enq.email_sent
                                ? '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">Sent</span>'
                                : `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-extrabold" title="${esc(enq.email_error || '')}">Saved only</span>`
                            }
                          </td>
                          <td class="px-4 py-3.5">
                            <select data-enq-status="${enq.id}" class="px-2.5 py-1.5 rounded-lg border border-neutral-300 text-xs font-bold bg-white">
                              <option value="new" ${enq.status === 'new' ? 'selected' : ''}>New</option>
                              <option value="contacted" ${enq.status === 'contacted' ? 'selected' : ''}>Contacted</option>
                              <option value="closed" ${enq.status === 'closed' ? 'selected' : ''}>Closed</option>
                            </select>
                          </td>
                          <td class="px-5 py-3.5 text-right whitespace-nowrap space-x-1">
                            <button type="button" data-enq-view='${esc(JSON.stringify(enq))}' class="px-2.5 py-1 rounded-lg bg-neutral-100 hover:bg-[#FFCC00] text-xs font-bold">View</button>
                            <button type="button" data-enq-del="${enq.id}" class="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-600 hover:text-white" title="Delete"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                          </td>
                        </tr>`
                        )
                        .join('')
                    : '<tr><td colspan="6" class="px-6 py-12 text-center text-sm text-neutral-500">No enquiries yet.</td></tr>'
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
    refreshIcons(main);

    main.querySelectorAll('[data-enq-tab]').forEach((btn) =>
      btn.addEventListener('click', () => renderEnquiries({ status: btn.getAttribute('data-enq-tab'), page: 1 }))
    );
    const runSearch = () => renderEnquiries({ q: document.getElementById('enq-search').value.trim(), page: 1 });
    document.getElementById('enq-search-btn')?.addEventListener('click', runSearch);
    document.getElementById('enq-search')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') runSearch(); });

    main.querySelectorAll('[data-enq-status]').forEach((sel) =>
      sel.addEventListener('change', async () => {
        try {
          await api(`/api/admin/enquiries/${sel.getAttribute('data-enq-status')}`, {
            method: 'PATCH',
            body: { status: sel.value },
          });
          toast('Status updated.');
          renderEnquiries({ status, q, page });
        } catch (err) {
          toast(err.message, 'error');
        }
      })
    );

    main.querySelectorAll('[data-enq-view]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const enq = JSON.parse(btn.getAttribute('data-enq-view'));
        const waDigits = String(enq.phone || '').replace(/\D/g, '');
        openModal(`
          <div class="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <div class="bg-white rounded-3xl border-2 border-[#000000] max-w-lg w-full overflow-hidden shadow-2xl">
              <div class="px-6 py-4 bg-[#000000] text-white flex items-center justify-between">
                <div>
                  <div class="text-[10px] font-bold uppercase text-[#FFCC00]">${esc(trackNames[enq.journey] || enq.journey)}</div>
                  <h3 class="font-display font-extrabold text-lg">${esc(enq.full_name)}</h3>
                </div>
                <button type="button" data-modal-close class="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700"><i data-lucide="x" class="w-4 h-4"></i></button>
              </div>
              <div class="p-6 space-y-4 text-sm">
                <div class="grid grid-cols-1 gap-2 text-xs">
                  <div><strong>Email:</strong> <a href="mailto:${encodeURIComponent(enq.email)}" class="underline">${esc(enq.email)}</a></div>
                  <div><strong>Phone:</strong> <a href="tel:${esc(enq.phone)}" class="underline">${esc(enq.phone)}</a></div>
                  ${enq.organisation_or_role ? `<div><strong>Role / Org:</strong> ${esc(enq.organisation_or_role)}</div>` : ''}
                  <div><strong>Submitted:</strong> ${esc(formatDate(enq.created_at))}${enq.page_url ? ` from <code>${esc(enq.page_url)}</code>` : ''}</div>
                  ${enq.email_error ? `<div class="text-amber-700"><strong>Email note:</strong> ${esc(enq.email_error)}</div>` : ''}
                </div>
                <div class="p-4 rounded-xl bg-[#F7F7F7] border-l-4 border-[#FFCC00] text-xs leading-relaxed whitespace-pre-wrap">${esc(enq.goal)}</div>
                <div>
                  <label for="enq-notes" class="block text-xs font-bold text-neutral-600 mb-1">Internal Notes</label>
                  <textarea id="enq-notes" rows="2" class="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs">${esc(enq.notes || '')}</textarea>
                </div>
                <div class="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <div class="flex gap-2">
                    <a href="mailto:${encodeURIComponent(enq.email)}?subject=${encodeURIComponent('Re: Your ThinkWithM Enquiry')}" class="px-3.5 py-2 rounded-xl bg-[#000000] text-[#FFCC00] text-xs font-extrabold">Reply Email</a>
                    ${waDigits ? `<a href="https://wa.me/${waDigits}" target="_blank" rel="noopener noreferrer" class="px-3.5 py-2 rounded-xl border border-neutral-300 text-xs font-bold hover:bg-[#F7F7F7]">WhatsApp</a>` : ''}
                  </div>
                  <button type="button" id="enq-save-notes" class="px-4 py-2 rounded-xl bg-[#FFCC00] text-[#000000] text-xs font-extrabold">Save Notes</button>
                </div>
              </div>
            </div>
          </div>
        `);
        document.getElementById('enq-save-notes')?.addEventListener('click', async () => {
          try {
            await api(`/api/admin/enquiries/${enq.id}`, {
              method: 'PATCH',
              body: { notes: document.getElementById('enq-notes').value.trim() },
            });
            closeModal();
            toast('Notes saved.');
            renderEnquiries({ status, q, page });
          } catch (err) {
            toast(err.message, 'error');
          }
        });
      })
    );

    main.querySelectorAll('[data-enq-del]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const ok = await confirmDialog({
          title: 'Delete enquiry?',
          message: 'This will permanently remove this lead from Supabase.',
          confirmText: 'Delete',
          danger: true,
        });
        if (!ok) return;
        try {
          await api(`/api/admin/enquiries/${btn.getAttribute('data-enq-del')}`, { method: 'DELETE' });
          toast('Enquiry deleted.');
          renderEnquiries({ status, q, page });
        } catch (err) {
          toast(err.message, 'error');
        }
      })
    );
  }

  // --------------------------------------------------------------------------
  // 3A. EMAIL DATA VIEW (Free SEO Audit Leads)
  // --------------------------------------------------------------------------
  async function renderEmailData(opts = {}) {
    const q = opts.q !== undefined ? opts.q : '';
    const page = opts.page || 1;
    setTopbar(
      'Email Data',
      `<a href="/api/admin/email-leads/export" class="px-4 py-2 rounded-xl bg-[#000000] text-[#FFCC00] font-extrabold text-xs hover:opacity-90 inline-flex items-center gap-1.5">
        <i data-lucide="download" class="w-3.5 h-3.5"></i><span>Export CSV</span>
      </a>`
    );
    const main = document.getElementById('cms-main');
    main.innerHTML = `<div class="py-12 text-center text-sm text-neutral-500">Loading email leads…</div>`;

    let data = null;
    try {
      const qs = new URLSearchParams({ q, page: String(page), limit: '25' });
      data = await api(`/api/admin/email-leads?${qs.toString()}`);
    } catch {
      main.innerHTML = `
        <div class="rounded-2xl border-2 border-amber-400 bg-amber-50 p-6 text-amber-900 space-y-2">
          <div class="text-base font-extrabold">One-time Supabase setup required</div>
          <p class="text-xs">Run <code>supabase/migration_email_leads.sql</code> in Supabase SQL Editor, then refresh this tab.</p>
        </div>`;
      return;
    }

    const badge = document.getElementById('nav-count-email-data');
    if (badge) {
      badge.textContent = data.total || 0;
      badge.classList.toggle('hidden', !data.total);
    }

    const pag = data.pagination || { page: 1, total_pages: 1, has_prev: false, has_next: false };
    main.innerHTML = `
      <div class="space-y-5">
        <div class="bg-white rounded-2xl border-2 border-[#000000] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 class="font-display font-extrabold text-base text-[#000000]">Captured Email Leads (${data.total || 0})</h3>
            <p class="text-xs text-neutral-600 mt-0.5">Visitors who unlocked &amp; downloaded the Free SEO Audit PDF report.</p>
          </div>
          <input id="ed-search" type="search" value="${esc(q)}" placeholder="Search email or website…" class="px-3.5 py-2 rounded-xl border border-neutral-300 text-xs w-full sm:w-64 focus:border-black focus:outline-none" />
        </div>

        <div class="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead class="bg-[#F7F7F7] border-b border-neutral-200 text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">
                <tr>
                  <th class="px-4 py-3">Date</th>
                  <th class="px-4 py-3">Email Address</th>
                  <th class="px-4 py-3">Website Audited</th>
                  <th class="px-4 py-3">SEO Score</th>
                  <th class="px-4 py-3">Issues</th>
                  <th class="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-neutral-100 text-xs">
                ${data.leads && data.leads.length
                  ? data.leads.map((l) => `
                    <tr class="hover:bg-neutral-50">
                      <td class="px-4 py-3 text-neutral-500 whitespace-nowrap">${esc(formatShortDate(l.created_at))}</td>
                      <td class="px-4 py-3 font-bold text-[#000000]">
                        <a href="mailto:${esc(l.email)}" class="hover:underline">${esc(l.email)}</a>
                      </td>
                      <td class="px-4 py-3 text-neutral-700 break-all">
                        ${l.website_url ? `<a href="${esc(l.website_url)}" target="_blank" rel="noopener" class="hover:underline">${esc(l.website_url)}</a>` : '—'}
                      </td>
                      <td class="px-4 py-3">
                        <span class="px-2.5 py-0.5 rounded-full font-extrabold text-[11px] ${l.seo_score >= 80 ? 'bg-emerald-100 text-emerald-800' : l.seo_score >= 55 ? 'bg-amber-100 text-amber-900' : 'bg-red-100 text-red-700'}">${esc(l.seo_score)}/100</span>
                      </td>
                      <td class="px-4 py-3 whitespace-nowrap">
                        <span class="text-red-600 font-bold">${esc(l.errors_count)} err</span> ·
                        <span class="text-amber-700 font-bold">${esc(l.warnings_count)} warn</span>
                      </td>
                      <td class="px-4 py-3 text-right whitespace-nowrap space-x-1">
                        <button type="button" data-lead-view="${l.id}" class="inline-flex p-1.5 rounded-lg border border-neutral-200 text-neutral-700 hover:bg-neutral-100" title="View Report" aria-label="View Report"><i data-lucide="eye" class="w-3.5 h-3.5"></i></button>
                        <button type="button" data-lead-pdf="${l.id}" class="inline-flex p-1.5 rounded-lg bg-[#000000] text-[#FFCC00] hover:opacity-90" title="Download PDF Report" aria-label="Download PDF Report"><i data-lucide="download" class="w-3.5 h-3.5"></i></button>
                        <button type="button" data-lead-del="${l.id}" class="inline-flex p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50" title="Delete" aria-label="Delete"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                      </td>
                    </tr>`).join('')
                  : '<tr><td colspan="6" class="px-6 py-12 text-center text-sm text-neutral-500">No email leads captured yet.</td></tr>'}
              </tbody>
            </table>
          </div>
          ${pag.total_pages > 1 ? `
            <div class="p-4 border-t border-neutral-200 flex items-center justify-between text-xs">
              <span class="text-neutral-500">Page ${pag.page} of ${pag.total_pages}</span>
              <div class="flex gap-2">
                <button type="button" id="ed-prev" ${pag.has_prev ? '' : 'disabled'} class="px-3 py-1.5 rounded-lg border border-neutral-300 font-bold disabled:opacity-40">Previous</button>
                <button type="button" id="ed-next" ${pag.has_next ? '' : 'disabled'} class="px-3 py-1.5 rounded-lg border border-neutral-300 font-bold disabled:opacity-40">Next</button>
              </div>
            </div>` : ''}
        </div>
      </div>
    `;
    refreshIcons(main);

    let searchTimer = null;
    document.getElementById('ed-search')?.addEventListener('input', (e) => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => renderEmailData({ q: e.target.value, page: 1 }), 250);
    });
    document.getElementById('ed-prev')?.addEventListener('click', () => renderEmailData({ q, page: page - 1 }));
    document.getElementById('ed-next')?.addEventListener('click', () => renderEmailData({ q, page: page + 1 }));
    const getLeadDomain = (lead) => {
      if (lead.report_json && lead.report_json.domain) return lead.report_json.domain;
      try { return new URL(lead.website_url).hostname; } catch { return lead.website_url || 'website'; }
    };

    const downloadLeadPdf = (lead) => {
      if (!window.jspdf || !window.jspdf.jsPDF) {
        toast('PDF library failed to load. Refresh the page and try again.', 'error');
        return;
      }
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const margin = 40;
      const contentW = pageW - margin * 2;
      const domain = getLeadDomain(lead);
      const report = lead.report_json && typeof lead.report_json === 'object' ? lead.report_json : null;
      const checks = report && Array.isArray(report.checks) ? report.checks : [];

      doc.setFillColor(0, 0, 0);
      doc.rect(0, 0, pageW, 112, 'F');
      doc.setFillColor(255, 204, 0);
      doc.rect(0, 108, pageW, 4, 'F');

      doc.setTextColor(255, 204, 0);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('THINKWITHM  •  WEBSITE SEO AUDIT REPORT', margin, 36);

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(22);
      doc.text(domain, margin, 66);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(210, 210, 210);
      doc.text(`URL: ${lead.website_url || '—'}`, margin, 84);
      doc.text(`Audited: ${new Date(lead.created_at).toLocaleString('en-IN')}  •  Lead: ${lead.email}`, margin, 98);

      let y = 136;
      const boxW = (contentW - 24) / 4;
      const kpis = [
        { label: 'SEO SCORE', val: `${lead.seo_score}/100`, fill: [255, 204, 0], fg: [0, 0, 0] },
        { label: 'ERRORS', val: String(lead.errors_count), fill: [254, 226, 226], fg: [185, 28, 28] },
        { label: 'WARNINGS', val: String(lead.warnings_count), fill: [254, 243, 199], fg: [161, 98, 7] },
        { label: 'PASSED', val: String(lead.passed_count), fill: [209, 250, 229], fg: [4, 120, 87] },
      ];
      kpis.forEach((k, i) => {
        const x = margin + i * (boxW + 8);
        doc.setFillColor(...k.fill);
        doc.roundedRect(x, y, boxW, 62, 8, 8, 'F');
        doc.setTextColor(...k.fg);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(20);
        doc.text(k.val, x + boxW / 2, y + 32, { align: 'center' });
        doc.setFontSize(8);
        doc.text(k.label, x + boxW / 2, y + 48, { align: 'center' });
      });

      y += 88;
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.text(checks.length ? `Detailed SEO Audit Findings (${checks.length} Checks)` : 'Audit Summary', margin, y);
      y += 18;

      if (!checks.length) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(80, 80, 80);
        const note = doc.splitTextToSize(
          'This lead was recorded before full per-check report storage was enabled. Summary counts are shown above. New audits automatically store every detailed check and fix step.',
          contentW
        );
        doc.text(note, margin, y);
      } else {
        const sorted = [...checks].sort((a, b) => {
          const rank = { error: 0, warning: 1, pass: 2 };
          return (rank[a.status] ?? 2) - (rank[b.status] ?? 2);
        });
        sorted.forEach((chk) => {
          const detailLines = doc.splitTextToSize(String(chk.detail || ''), contentW - 24);
          const fixLines = chk.status === 'pass' ? [] : doc.splitTextToSize(`Fix: ${chk.fix}`, contentW - 24);
          const cardH = 32 + detailLines.length * 12 + (fixLines.length ? fixLines.length * 12 + 6 : 0);
          if (y + cardH > pageH - 48) {
            doc.addPage();
            y = 40;
          }
          doc.setFillColor(247, 247, 247);
          doc.setDrawColor(220, 220, 220);
          doc.roundedRect(margin, y, contentW, cardH, 6, 6, 'FD');

          const pill =
            chk.status === 'pass'
              ? { text: 'PASS', bg: [209, 250, 229], fg: [4, 120, 87] }
              : chk.status === 'warning'
                ? { text: 'WARNING', bg: [254, 243, 199], fg: [161, 98, 7] }
                : { text: 'ERROR', bg: [254, 226, 226], fg: [185, 28, 28] };
          doc.setFillColor(...pill.bg);
          doc.roundedRect(pageW - margin - 66, y + 9, 54, 15, 4, 4, 'F');
          doc.setTextColor(...pill.fg);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.5);
          doc.text(pill.text, pageW - margin - 39, y + 19, { align: 'center' });

          doc.setTextColor(0, 0, 0);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10.5);
          doc.text(`${chk.name}  (${chk.category})`, margin + 12, y + 20);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(70, 70, 70);
          doc.text(detailLines, margin + 12, y + 34);
          if (fixLines.length) {
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(15, 15, 15);
            doc.text(fixLines, margin + 12, y + 34 + detailLines.length * 12 + 4);
          }
          y += cardH + 10;
        });
      }

      const safeDomain = domain.replace(/[^a-z0-9.-]/gi, '-');
      doc.save(`ThinkWithM-SEO-Audit-${safeDomain}.pdf`);
      toast(`Downloaded report for ${domain}.`);
    };

    const openLeadReportModal = (lead) => {
      const domain = getLeadDomain(lead);
      const report = lead.report_json && typeof lead.report_json === 'object' ? lead.report_json : null;
      const checks = report && Array.isArray(report.checks) ? [...report.checks].sort((a, b) => {
        const rank = { error: 0, warning: 1, pass: 2 };
        return (rank[a.status] ?? 2) - (rank[b.status] ?? 2);
      }) : [];

      openModal(`
        <div class="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div class="bg-white rounded-2xl border-2 border-[#000000] shadow-2xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden">
            <div class="px-6 py-4 bg-[#000000] text-white flex items-center justify-between gap-3 shrink-0">
              <div class="min-w-0">
                <div class="text-[10px] font-extrabold uppercase tracking-wider text-[#FFCC00]">SEO Audit Report</div>
                <h3 class="font-display font-extrabold text-base truncate">${esc(domain)}</h3>
                <div class="text-[11px] text-neutral-300 truncate">${esc(lead.email)} • ${esc(formatDate(lead.created_at))}</div>
              </div>
              <button type="button" data-modal-close class="p-1.5 rounded-lg hover:bg-white/10" aria-label="Close">
                <i data-lucide="x" class="w-5 h-5"></i>
              </button>
            </div>

            <div class="p-6 overflow-y-auto twm-scroll space-y-5">
              <div class="grid grid-cols-4 gap-3 text-center">
                <div class="rounded-xl bg-[#FFCC00] text-[#000000] p-3">
                  <div class="text-xl font-extrabold">${esc(lead.seo_score)}/100</div>
                  <div class="text-[10px] font-extrabold uppercase">Score</div>
                </div>
                <div class="rounded-xl bg-red-50 border border-red-200 text-red-700 p-3">
                  <div class="text-xl font-extrabold">${esc(lead.errors_count)}</div>
                  <div class="text-[10px] font-extrabold uppercase">Errors</div>
                </div>
                <div class="rounded-xl bg-amber-50 border border-amber-200 text-amber-800 p-3">
                  <div class="text-xl font-extrabold">${esc(lead.warnings_count)}</div>
                  <div class="text-[10px] font-extrabold uppercase">Warnings</div>
                </div>
                <div class="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 p-3">
                  <div class="text-xl font-extrabold">${esc(lead.passed_count)}</div>
                  <div class="text-[10px] font-extrabold uppercase">Passed</div>
                </div>
              </div>

              ${checks.length
                ? `<div class="space-y-2.5">
                    ${checks.map((chk) => `
                      <div class="rounded-xl bg-[#F7F7F7] border border-neutral-200 p-3.5 space-y-1">
                        <div class="flex items-center justify-between gap-2">
                          <span class="text-xs font-extrabold text-[#000000]">${esc(chk.name)} <span class="text-neutral-400 font-semibold">(${esc(chk.category)})</span></span>
                          <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${chk.status === 'pass' ? 'bg-emerald-100 text-emerald-800' : chk.status === 'warning' ? 'bg-amber-100 text-amber-900' : 'bg-red-100 text-red-700'}">${esc(chk.status)}</span>
                        </div>
                        <p class="text-[11px] text-neutral-600">${esc(chk.detail)}</p>
                        ${chk.status !== 'pass' && chk.fix ? `<p class="text-[11px] text-[#000000] font-semibold">Fix: ${esc(chk.fix)}</p>` : ''}
                      </div>`).join('')}
                  </div>`
                : `<div class="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                    Detailed per-check data was not saved for this older lead. Summary counts are available above and in the PDF download.
                  </div>`}
            </div>

            <div class="px-6 py-3.5 border-t border-neutral-200 bg-[#F7F7F7] flex items-center justify-end gap-2 shrink-0">
              <button type="button" data-modal-close class="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-bold text-neutral-700 hover:bg-neutral-200">Close</button>
              <button type="button" id="modal-lead-pdf" class="px-4 py-2 rounded-xl bg-[#000000] text-[#FFCC00] text-xs font-extrabold hover:opacity-90 inline-flex items-center gap-1.5">
                <i data-lucide="download" class="w-3.5 h-3.5"></i><span>Download PDF</span>
              </button>
            </div>
          </div>
        </div>
      `);
      document.getElementById('modal-lead-pdf')?.addEventListener('click', () => downloadLeadPdf(lead));
    };

    main.querySelectorAll('[data-lead-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lid = Number(btn.getAttribute('data-lead-view'));
        const lead = (data.leads || []).find((x) => x.id === lid);
        if (lead) openLeadReportModal(lead);
      });
    });

    main.querySelectorAll('[data-lead-pdf]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lid = Number(btn.getAttribute('data-lead-pdf'));
        const lead = (data.leads || []).find((x) => x.id === lid);
        if (lead) downloadLeadPdf(lead);
      });
    });

    main.querySelectorAll('[data-lead-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ok = await confirmDialog({
          title: 'Delete email lead?',
          message: 'This will permanently remove this email record from Supabase.',
          confirmText: 'Delete',
          danger: true,
        });
        if (!ok) return;
        try {
          await api(`/api/admin/email-leads/${btn.getAttribute('data-lead-del')}`, { method: 'DELETE' });
          toast('Lead deleted.');
          renderEmailData({ q, page });
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
  }

  // --------------------------------------------------------------------------
  // 3B. WEBSITE PAGES CONTENT EDITOR (SEO, Text & Links)
  // --------------------------------------------------------------------------
  const EDITABLE_PAGES = [
    { key: 'home', label: 'Home', file: 'index.html', url: '/', group: 'Core' },
    { key: 'about', label: 'About & Founder', file: 'about.html', url: '/about.html', group: 'Core' },
    { key: 'contact', label: 'Contact & Enquiries', file: 'contact.html', url: '/contact.html', group: 'Core' },
    { key: 'seo-audit', label: 'Free SEO Audit', file: 'free-seo-audit.html', url: '/free-seo-audit.html', group: 'Core' },
    { key: 'insights', label: 'Knowledge Hub (Insights)', file: 'insights.html', url: '/insights.html', group: 'Core' },
    { key: 'consulting', label: 'Business Growth & Consulting', file: 'consulting.html', url: '/consulting.html', group: 'Offerings' },
    { key: 'services', label: 'Digital Marketing Services', file: 'services.html', url: '/services.html', group: 'Offerings' },
    { key: 'course', label: 'Digital Marketing Training', file: 'course.html', url: '/course.html', group: 'Offerings' },
    { key: 'corporate', label: 'Corporate Training', file: 'corporate.html', url: '/corporate.html', group: 'Offerings' },
    { key: 'shopify', label: 'Shopify Website Development', file: 'shopify-website-development.html', url: '/shopify-website-development.html', group: 'Development & AI' },
    { key: 'wordpress', label: 'WordPress Website Development', file: 'wordpress-website-development.html', url: '/wordpress-website-development.html', group: 'Development & AI' },
    { key: 'ai-website', label: 'AI Website Development', file: 'ai-website-development.html', url: '/ai-website-development.html', group: 'Development & AI' },
    { key: 'ai-seo', label: 'AI SEO', file: 'ai-seo.html', url: '/ai-seo.html', group: 'Development & AI' },
    { key: 'privacy', label: 'Privacy & Cookie Policy', file: 'privacy.html', url: '/privacy.html', group: 'Legal' },
    { key: 'terms', label: 'Terms & Conditions', file: 'terms.html', url: '/terms.html', group: 'Legal' },
  ];

  function buildUniqueSelector(el, rootEl) {
    const parts = [];
    let cur = el;
    while (cur && cur !== rootEl && cur.nodeType === 1) {
      const tag = cur.tagName.toLowerCase();
      if (cur.id && /^[a-zA-Z][\w-]*$/.test(cur.id)) {
        parts.unshift(`${tag}#${cur.id}`);
        break;
      }
      let idx = 1;
      let sib = cur.previousElementSibling;
      while (sib) {
        if (sib.tagName === cur.tagName) idx += 1;
        sib = sib.previousElementSibling;
      }
      parts.unshift(`${tag}:nth-of-type(${idx})`);
      cur = cur.parentElement;
    }
    return `main > ${parts.join(' > ')}`;
  }

  function extractEditableBlocks(doc) {
    const mainEl = doc.querySelector('main');
    if (!mainEl) return { seoTitle: doc.title || '', seoDescription: '', items: [] };
    const seoTitle = (doc.querySelector('title')?.textContent || '').trim();
    const seoDescription = (doc.querySelector('meta[name="description"]')?.getAttribute('content') || '').trim();

    const items = [];
    const seen = new Set();

    // 1. Links & Buttons inside <main>
    mainEl.querySelectorAll('a[href]').forEach((a) => {
      if (a.closest('[data-enquiry-form], #twm-header, #twm-footer, #twm-article-root')) return;
      const text = (a.textContent || '').replace(/\s+/g, ' ').trim();
      const href = a.getAttribute('href') || '';
      if (!text && !href) return;
      // Skip large card wrapper links that wrap headings + paragraphs
      if (a.querySelector('h1, h2, h3, h4, p')) {
        const selector = buildUniqueSelector(a, mainEl);
        if (!seen.has(`link:${selector}`)) {
          seen.add(`link:${selector}`);
          items.push({
            id: `lnk_${items.length}`,
            type: 'link',
            cardLinkOnly: true,
            tag: 'a',
            label: 'Card Link URL',
            selector,
            originalText: '',
            originalHref: href,
            text: '',
            href,
          });
        }
        return;
      }
      const selector = buildUniqueSelector(a, mainEl);
      if (seen.has(`link:${selector}`)) return;
      seen.add(`link:${selector}`);
      items.push({
        id: `lnk_${items.length}`,
        type: 'link',
        cardLinkOnly: false,
        tag: 'a',
        label: 'Link / Button',
        selector,
        originalText: text,
        originalHref: href,
        text,
        href,
      });
    });

    // 2. Text blocks (headings, paragraphs, list items) inside <main>
    const textTags = 'h1, h2, h3, h4, p, li';
    const labelMap = {
      h1: 'Main Heading (H1)',
      h2: 'Section Heading (H2)',
      h3: 'Card Heading (H3)',
      h4: 'Subheading (H4)',
      p: 'Paragraph',
      li: 'List Item',
    };
    mainEl.querySelectorAll(textTags).forEach((el) => {
      if (el.closest('[data-enquiry-form], #twm-header, #twm-footer, #twm-article-root, script, style')) return;
      if (el.closest('a') && !el.closest('a').querySelector('h1, h2, h3, h4, p')) return;
      if (el.querySelector('h1, h2, h3, h4, p, ul, ol')) return;
      const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!text || text.length < 2) return;
      const tag = el.tagName.toLowerCase();
      const selector = buildUniqueSelector(el, mainEl);
      if (seen.has(`text:${selector}`)) return;
      seen.add(`text:${selector}`);
      items.push({
        id: `txt_${items.length}`,
        type: 'text',
        tag,
        label: labelMap[tag] || tag.toUpperCase(),
        selector,
        original: text,
        value: text,
      });
    });

    return { seoTitle, seoDescription, items };
  }

  async function renderPages() {
    setTopbar('Website Pages');
    const main = document.getElementById('cms-main');
    main.innerHTML = `<div class="py-12 text-center text-sm text-neutral-500">Loading pages…</div>`;

    let savedMap = {};
    let slugMap = {};
    let customPages = [];
    let migrationMissing = false;
    try {
      const res = await api('/api/admin/pages');
      (res.pages || []).forEach((p) => { savedMap[p.page_key] = p; });
      slugMap = res.slugs || {};
      customPages = Array.isArray(res.custom_pages) ? res.custom_pages : [];
      state.customPages = customPages;
    } catch (err) {
      migrationMissing = true;
    }

    const allPages = [
      ...EDITABLE_PAGES,
      ...customPages.map((cp) => ({
        key: cp.key,
        label: cp.label,
        file: cp.source_file,
        url: slugMap[cp.key] || cp.url,
        group: 'Cloned Pages',
        isClone: true,
      })),
    ];

    const groups = ['Core', 'Offerings', 'Development & AI', 'Legal', ...(customPages.length ? ['Cloned Pages'] : [])];

    const openDuplicatePageModal = (pageMeta) => {
      const baseSlug = (slugMap[pageMeta.key] || pageMeta.url || '/page').replace(/\.html$/i, '');
      const suggestedSlug = `${baseSlug === '/' ? '/home' : baseSlug}-copy`;
      openModal(`
        <div class="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div class="bg-white rounded-2xl border-2 border-[#000000] shadow-2xl max-w-md w-full p-6 space-y-4">
            <div class="flex items-start justify-between gap-2">
              <div>
                <h3 class="font-display font-extrabold text-lg text-[#000000]">Duplicate Page</h3>
                <p class="text-xs text-neutral-500 mt-0.5">Clones <strong>${esc(pageMeta.label)}</strong> with all its SEO, text &amp; link settings.</p>
              </div>
              <button type="button" data-modal-close class="p-1 rounded-lg hover:bg-neutral-100"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>
            <form id="dup-page-form" class="space-y-3">
              <div>
                <label for="dup-pg-label" class="block text-xs font-bold text-neutral-700 mb-1">New Page Name *</label>
                <input id="dup-pg-label" type="text" required value="${esc(pageMeta.label)} (Copy)" class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm focus:border-black focus:outline-none" />
              </div>
              <div>
                <label for="dup-pg-slug" class="block text-xs font-bold text-neutral-700 mb-1">New URL Slug *</label>
                <input id="dup-pg-slug" type="text" required value="${esc(suggestedSlug)}" placeholder="/new-page-url" class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm font-mono focus:border-black focus:outline-none" />
              </div>
              <div class="flex items-center justify-end gap-2 pt-2">
                <button type="button" data-modal-close class="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-bold text-neutral-700 hover:bg-neutral-100">Cancel</button>
                <button type="submit" id="dup-pg-submit" class="px-4 py-2 rounded-xl bg-[#FFCC00] text-[#000000] text-xs font-extrabold hover:brightness-95">Clone Page</button>
              </div>
            </form>
          </div>
        </div>
      `);
      document.getElementById('dup-page-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('dup-pg-submit');
        btn.disabled = true;
        try {
          const res = await api(`/api/admin/pages/${encodeURIComponent(pageMeta.key)}/duplicate`, {
            method: 'POST',
            body: {
              label: document.getElementById('dup-pg-label').value.trim(),
              slug: document.getElementById('dup-pg-slug').value.trim(),
            },
          });
          closeModal();
          toast(`Cloned "${res.page.label}" at ${res.page.url}!`);
          renderPages();
        } catch (err) {
          toast(err.message || 'Could not duplicate page.', 'error');
          btn.disabled = false;
        }
      });
    };
    main.innerHTML = `
      <div class="space-y-6">
        <div class="bg-white rounded-2xl border-2 border-[#000000] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 class="font-display font-extrabold text-base text-[#000000]">Edit Live Website Content</h3>
            <p class="text-xs text-neutral-600 mt-0.5">Update SEO titles, meta descriptions, headings, paragraphs, and links across all 14 public pages — no coding required.</p>
          </div>
          <span class="px-3 py-1 rounded-full bg-[#FFCC00] text-[#000000] text-xs font-extrabold shrink-0">${EDITABLE_PAGES.length} Public Pages</span>
        </div>

        ${migrationMissing ? `
          <div class="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 text-amber-900 space-y-1">
            <div class="text-sm font-extrabold">One-time Supabase setup required</div>
            <p class="text-xs">Run <code>supabase/migration_page_content.sql</code> in your Supabase SQL Editor, then refresh this tab.</p>
          </div>
        ` : ''}

        ${groups.map((grp) => {
          const pages = allPages.filter((p) => p.group === grp);
          return `
            <div class="space-y-3">
              <h4 class="text-xs font-extrabold uppercase tracking-wider text-neutral-500 px-1">${esc(grp)}</h4>
              <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                ${pages.map((p) => {
                  const saved = savedMap[p.key];
                  const isCustom = Boolean(saved && (saved.seo_title || saved.seo_description || saved.block_count > 0));
                  return `
                    <div class="bg-white rounded-2xl border border-neutral-200 hover:border-[#000000] transition p-5 flex flex-col gap-3">
                      <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                          <div class="font-display font-extrabold text-sm text-[#000000] truncate">${esc(p.label)}</div>
                          <div class="text-[11px] font-mono text-neutral-500 mt-0.5">${esc(slugMap[p.key] || p.url)}${p.isClone ? ' <span class="text-indigo-700 font-sans font-bold">(cloned)</span>' : slugMap[p.key] ? ' <span class="text-emerald-700 font-sans font-bold">(custom)</span>' : ''}</div>
                        </div>
                        ${isCustom
                          ? '<span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold shrink-0">Customised</span>'
                          : '<span class="px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-600 text-[10px] font-bold shrink-0">Default</span>'}
                      </div>
                      <div class="text-[11px] text-neutral-500 flex-1">
                        ${isCustom
                          ? `${saved.block_count || 0} edited block(s) • Updated ${esc(formatShortDate(saved.updated_at))}`
                          : p.isClone ? `Cloned from ${esc(p.file)}` : 'Using default HTML content.'}
                      </div>
                      <div class="flex items-center gap-2 pt-1">
                        <button type="button" data-edit-page="${esc(p.key)}" class="flex-1 py-2 px-3 rounded-xl bg-[#000000] text-[#FFCC00] text-xs font-extrabold hover:opacity-90 transition inline-flex items-center justify-center gap-1.5">
                          <i data-lucide="pencil" class="w-3.5 h-3.5"></i><span>Edit Content</span>
                        </button>
                        <button type="button" data-dup-page="${esc(p.key)}" class="p-2 rounded-xl border border-neutral-300 text-neutral-700 hover:bg-[#FFCC00]/30 transition" title="Duplicate Page" aria-label="Duplicate Page">
                          <i data-lucide="copy" class="w-3.5 h-3.5"></i>
                        </button>
                        <a href="${esc(slugMap[p.key] || p.url)}?preview_page=1" target="_blank" rel="noopener" class="p-2 rounded-xl border border-neutral-300 text-neutral-700 hover:bg-neutral-100 transition" title="View Live Page" aria-label="View Live Page">
                          <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
                        </a>
                        ${p.isClone ? `<button type="button" data-del-clone="${esc(p.key)}" class="p-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 transition" title="Delete Cloned Page" aria-label="Delete Cloned Page"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>` : ''}
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
    refreshIcons(main);
    main.querySelectorAll('[data-edit-page]').forEach((btn) => {
      btn.addEventListener('click', () => navigate('page-editor', { pageKey: btn.getAttribute('data-edit-page') }));
    });
    main.querySelectorAll('[data-dup-page]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-dup-page');
        const pm = allPages.find((x) => x.key === key);
        if (pm) openDuplicatePageModal(pm);
      });
    });
    main.querySelectorAll('[data-del-clone]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const key = btn.getAttribute('data-del-clone');
        const pm = allPages.find((x) => x.key === key);
        const ok = await confirmDialog({
          title: `Delete cloned page "${pm ? pm.label : key}"?`,
          message: 'This removes the cloned URL and all of its custom overrides permanently.',
          confirmText: 'Delete Clone',
          danger: true,
        });
        if (!ok) return;
        try {
          await api(`/api/admin/pages/${encodeURIComponent(key)}?remove_clone=1`, { method: 'DELETE' });
          toast('Cloned page deleted.');
          renderPages();
        } catch (err) {
          toast(err.message || 'Could not delete cloned page.', 'error');
        }
      });
    });
  }

  async function renderPageEditor(pageKey) {
    let meta = EDITABLE_PAGES.find((p) => p.key === pageKey);
    if (!meta && Array.isArray(state.customPages)) {
      const cp = state.customPages.find((c) => c && c.key === pageKey);
      if (cp) meta = { key: cp.key, label: cp.label, file: cp.source_file, url: cp.url, group: 'Cloned Pages', isClone: true };
    }
    if (!meta) return navigate('pages');

    setTopbar(
      `Edit: ${meta.label}`,
      `<div class="flex items-center gap-2">
        <a href="${esc(meta.url)}?preview_page=1" target="_blank" rel="noopener" class="px-3 py-2 rounded-xl border border-neutral-300 text-xs font-bold text-neutral-800 hover:bg-neutral-100 inline-flex items-center gap-1.5">
          <i data-lucide="external-link" class="w-3.5 h-3.5"></i><span>Preview</span>
        </a>
        <button type="button" id="pg-save-btn" class="px-4 py-2 rounded-xl bg-[#FFCC00] text-[#000000] font-extrabold text-xs hover:brightness-95 transition inline-flex items-center gap-1.5">
          <i data-lucide="save" class="w-3.5 h-3.5"></i><span>Save &amp; Publish</span>
        </button>
      </div>`
    );

    const main = document.getElementById('cms-main');
    main.innerHTML = `<div class="py-12 text-center text-sm text-neutral-500">Reading page content from ${esc(meta.file)}…</div>`;

    let htmlText = '';
    let saved = null;
    let curCustomSlug = '';
    let curAutoRedirect = true;
    try {
      const [htmlRes, savedRes] = await Promise.all([
        fetch(`/${meta.file}`, { cache: 'no-store' }),
        api(`/api/admin/pages/${encodeURIComponent(pageKey)}`).catch(() => ({ page: null, custom_slug: '' })),
      ]);
      if (!htmlRes.ok) throw new Error(`Could not load /${meta.file}`);
      htmlText = await htmlRes.text();
      saved = savedRes && savedRes.page ? savedRes.page : null;
      curCustomSlug = savedRes && savedRes.custom_slug ? String(savedRes.custom_slug) : '';
    } catch (err) {
      main.innerHTML = `<div class="rounded-2xl border-2 border-red-300 bg-red-50 p-6 text-sm font-bold text-red-700">${esc(err.message)}</div>`;
      return;
    }

    const doc = new DOMParser().parseFromString(htmlText, 'text/html');
    const extracted = extractEditableBlocks(doc);

    // Apply saved overrides into editor state
    const defaultSeoTitle = extracted.seoTitle;
    const defaultSeoDesc = extracted.seoDescription;
    let curSeoTitle = saved && saved.seo_title != null ? saved.seo_title : defaultSeoTitle;
    let curSeoDesc = saved && saved.seo_description != null ? saved.seo_description : defaultSeoDesc;
    let curRobots = saved && saved.robots ? saved.robots : 'index, follow';
    let curCanonical = saved && saved.canonical_url ? saved.canonical_url : '';
    let curSchema = saved && saved.schema_json ? saved.schema_json : '';

    const savedBySelector = {};
    (saved && Array.isArray(saved.blocks) ? saved.blocks : []).forEach((b) => {
      savedBySelector[`${b.type}:${b.selector}`] = b;
    });

    const items = extracted.items.map((it) => {
      const s = savedBySelector[`${it.type}:${it.selector}`];
      if (!s) return { ...it, hidden: false };
      if (it.type === 'link') {
        return {
          ...it,
          hidden: Boolean(s.hidden),
          text: s.text !== undefined ? s.text : it.text,
          href: s.href !== undefined ? s.href : it.href,
        };
      }
      return { ...it, hidden: Boolean(s.hidden), value: s.value !== undefined ? s.value : it.value };
    });

    let activeTab = 'all';
    let searchQuery = '';

    const isItemModified = (it) =>
      Boolean(it.hidden) || (
        it.type === 'link'
          ? (!it.cardLinkOnly && it.text.trim() !== it.originalText.trim()) || it.href.trim() !== it.originalHref.trim()
          : it.value.trim() !== it.original.trim()
      );

    const renderList = () => {
      const q = searchQuery.trim().toLowerCase();
      const filtered = items.filter((it) => {
        if (activeTab === 'headings' && !(it.type === 'text' && ['h1', 'h2', 'h3', 'h4'].includes(it.tag))) return false;
        if (activeTab === 'text' && !(it.type === 'text' && ['p', 'li'].includes(it.tag))) return false;
        if (activeTab === 'links' && it.type !== 'link') return false;
        if (activeTab === 'modified' && !isItemModified(it)) return false;
        if (!q) return true;
        const hay = it.type === 'link'
          ? `${it.label} ${it.text} ${it.href} ${it.originalText}`.toLowerCase()
          : `${it.label} ${it.value} ${it.original}`.toLowerCase();
        return hay.includes(q);
      });

      const listEl = document.getElementById('pg-items-list');
      if (!listEl) return;
      if (!filtered.length) {
        listEl.innerHTML = `<div class="bg-white rounded-2xl border border-neutral-200 p-8 text-center text-sm text-neutral-500">No matching content blocks found.</div>`;
        return;
      }

      listEl.innerHTML = filtered.map((it) => {
        const mod = isItemModified(it);
        if (it.type === 'link') {
          return `
            <div class="bg-white rounded-2xl border ${it.hidden ? 'border-red-300 bg-red-50/40 opacity-80' : mod ? 'border-[#FFCC00] ring-1 ring-[#FFCC00]/40' : 'border-neutral-200'} p-4 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <span class="px-2 py-0.5 rounded-md bg-neutral-900 text-[#FFCC00] text-[10px] font-extrabold uppercase">${esc(it.label)}</span>
                  ${it.hidden ? '<span class="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-extrabold">Hidden / Removed</span>' : mod ? '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">Modified</span>' : ''}
                </div>
                <div class="flex items-center gap-2.5">
                  <button type="button" data-toggle-hide="${esc(it.id)}" class="text-[11px] font-bold ${it.hidden ? 'text-emerald-700' : 'text-red-600'} hover:underline">${it.hidden ? 'Restore' : 'Hide / Remove'}</button>
                  ${mod ? `<button type="button" data-reset-item="${esc(it.id)}" class="text-[11px] font-bold text-neutral-500 hover:text-black underline">Reset</button>` : ''}
                </div>
              </div>
              <div class="grid grid-cols-1 ${it.cardLinkOnly ? '' : 'md:grid-cols-2'} gap-3">
                ${it.cardLinkOnly ? '' : `
                  <div>
                    <label class="block text-[11px] font-bold text-neutral-600 mb-1">Link Text</label>
                    <input type="text" data-item-text="${esc(it.id)}" value="${esc(it.text)}" placeholder="Leave blank to remove from page" class="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm focus:border-black focus:outline-none" />
                  </div>
                `}
                <div>
                  <label class="block text-[11px] font-bold text-neutral-600 mb-1">Destination URL (href)</label>
                  <input type="text" data-item-href="${esc(it.id)}" value="${esc(it.href)}" placeholder="e.g. contact.html or https://..." class="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm font-mono focus:border-black focus:outline-none" />
                </div>
              </div>
            </div>
          `;
        }
        const isLong = it.original.length > 90 || it.tag === 'p';
        return `
          <div class="bg-white rounded-2xl border ${it.hidden ? 'border-red-300 bg-red-50/40 opacity-80' : mod ? 'border-[#FFCC00] ring-1 ring-[#FFCC00]/40' : 'border-neutral-200'} p-4 space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="px-2 py-0.5 rounded-md ${['h1', 'h2'].includes(it.tag) ? 'bg-[#FFCC00] text-[#000000]' : 'bg-neutral-100 text-neutral-700'} text-[10px] font-extrabold uppercase">${esc(it.label)}</span>
                ${it.hidden ? '<span class="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-extrabold">Hidden / Removed</span>' : mod ? '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">Modified</span>' : ''}
              </div>
              <div class="flex items-center gap-2.5">
                <button type="button" data-toggle-hide="${esc(it.id)}" class="text-[11px] font-bold ${it.hidden ? 'text-emerald-700' : 'text-red-600'} hover:underline">${it.hidden ? 'Restore' : 'Hide / Remove'}</button>
                ${mod ? `<button type="button" data-reset-item="${esc(it.id)}" class="text-[11px] font-bold text-neutral-500 hover:text-black underline">Reset</button>` : ''}
              </div>
            </div>
            ${isLong
              ? `<textarea rows="3" data-item-val="${esc(it.id)}" placeholder="Leave blank to remove from page" class="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm leading-relaxed focus:border-black focus:outline-none">${esc(it.value)}</textarea>`
              : `<input type="text" data-item-val="${esc(it.id)}" value="${esc(it.value)}" placeholder="Leave blank to remove from page" class="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm font-semibold focus:border-black focus:outline-none" />`}
          </div>
        `;
      }).join('');

      listEl.querySelectorAll('[data-item-val]').forEach((el) => {
        el.addEventListener('input', () => {
          const it = items.find((x) => x.id === el.getAttribute('data-item-val'));
          if (it) it.value = el.value;
        });
        el.addEventListener('blur', renderList);
      });
      listEl.querySelectorAll('[data-item-text]').forEach((el) => {
        el.addEventListener('input', () => {
          const it = items.find((x) => x.id === el.getAttribute('data-item-text'));
          if (it) it.text = el.value;
        });
        el.addEventListener('blur', renderList);
      });
      listEl.querySelectorAll('[data-item-href]').forEach((el) => {
        el.addEventListener('input', () => {
          const it = items.find((x) => x.id === el.getAttribute('data-item-href'));
          if (it) it.href = el.value;
        });
        el.addEventListener('blur', renderList);
      });
      listEl.querySelectorAll('[data-toggle-hide]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const it = items.find((x) => x.id === btn.getAttribute('data-toggle-hide'));
          if (!it) return;
          it.hidden = !it.hidden;
          renderList();
        });
      });
      listEl.querySelectorAll('[data-reset-item]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const it = items.find((x) => x.id === btn.getAttribute('data-reset-item'));
          if (!it) return;
          it.hidden = false;
          if (it.type === 'link') {
            it.text = it.originalText;
            it.href = it.originalHref;
          } else {
            it.value = it.original;
          }
          renderList();
        });
      });
    };

    main.innerHTML = `
      <div class="space-y-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <button type="button" id="pg-back-btn" class="inline-flex items-center gap-1.5 text-xs font-extrabold text-neutral-700 hover:text-black">
            <i data-lucide="arrow-left" class="w-4 h-4"></i><span>Back to All Pages</span>
          </button>
          <button type="button" id="pg-reset-all" class="px-3 py-1.5 rounded-xl border border-red-200 text-red-700 text-xs font-bold hover:bg-red-50 transition">
            Reset Page to Default
          </button>
        </div>

        <!-- SEO Settings -->
        <div class="bg-white rounded-2xl border-2 border-[#000000] p-5 space-y-4">
          <div class="flex items-center gap-2">
            <i data-lucide="search" class="w-4 h-4 text-[#000000]"></i>
            <h3 class="font-display font-extrabold text-sm text-[#000000]">SEO, Indexing, Canonical &amp; Schema</h3>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label for="pg-seo-title" class="block text-xs font-bold text-neutral-700 mb-1">Page Title (recommended 50–60 chars)</label>
              <input id="pg-seo-title" type="text" value="${esc(curSeoTitle)}" class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm focus:border-black focus:outline-none" />
            </div>
            <div>
              <label for="pg-seo-desc" class="block text-xs font-bold text-neutral-700 mb-1">Meta Description (recommended 140–160 chars)</label>
              <textarea id="pg-seo-desc" rows="2" class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm focus:border-black focus:outline-none">${esc(curSeoDesc)}</textarea>
            </div>
            <div>
              <label for="pg-robots" class="block text-xs font-bold text-neutral-700 mb-1">Robots Meta (Index / Follow)</label>
              <select id="pg-robots" class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm bg-white focus:border-black focus:outline-none">
                <option value="index, follow" ${curRobots === 'index, follow' ? 'selected' : ''}>index, follow (Default — show in Google)</option>
                <option value="noindex, follow" ${curRobots === 'noindex, follow' ? 'selected' : ''}>noindex, follow (Hide from Google, follow links)</option>
                <option value="index, nofollow" ${curRobots === 'index, nofollow' ? 'selected' : ''}>index, nofollow (Show in Google, don't follow links)</option>
                <option value="noindex, nofollow" ${curRobots === 'noindex, nofollow' ? 'selected' : ''}>noindex, nofollow (Hide completely)</option>
              </select>
            </div>
            <div>
              <label for="pg-canonical" class="block text-xs font-bold text-neutral-700 mb-1">Canonical URL (optional)</label>
              <input id="pg-canonical" type="url" value="${esc(curCanonical)}" placeholder="https://www.thinkwithm.com${esc(meta.url)}" class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm font-mono focus:border-black focus:outline-none" />
            </div>
            <div class="md:col-span-2 pt-2 border-t border-neutral-200 grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
              <div>
                <label for="pg-custom-slug" class="block text-xs font-bold text-neutral-700 mb-1">Custom URL Slug (optional)</label>
                <input id="pg-custom-slug" type="text" ${pageKey === 'home' ? 'disabled' : ''} value="${esc(curCustomSlug)}" placeholder="${pageKey === 'home' ? '/ (fixed for Home page)' : 'e.g. /shopify-development (leave blank for default)'}" class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm font-mono focus:border-black focus:outline-none disabled:bg-neutral-100 disabled:text-neutral-500" />
                <p class="text-[11px] text-neutral-500 mt-1">Default URL: <code>${esc(meta.url)}</code></p>
              </div>
              <div class="pb-1 md:pb-6">
                <label class="inline-flex items-center gap-2 text-xs font-bold text-neutral-700 cursor-pointer ${pageKey === 'home' ? 'opacity-50' : ''}">
                  <input id="pg-auto-redirect" type="checkbox" ${pageKey === 'home' ? 'disabled' : 'checked'} class="w-4 h-4 rounded border-neutral-300 accent-black" />
                  <span>Auto-create 301 redirect from old URL to new slug</span>
                </label>
              </div>
            </div>
          </div>
          <div class="space-y-2 pt-1 border-t border-neutral-200">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <label for="pg-schema" class="text-xs font-bold text-neutral-700">Schema Markup (JSON-LD)</label>
              <div class="flex items-center gap-2">
                <span id="pg-schema-status" class="text-[11px] font-bold text-neutral-500">Optional</span>
                <button type="button" id="pg-schema-sample" class="px-2.5 py-1 rounded-lg border border-neutral-300 text-[11px] font-bold text-neutral-700 hover:bg-neutral-100">Insert Sample</button>
                <button type="button" id="pg-schema-format" class="px-2.5 py-1 rounded-lg border border-neutral-300 text-[11px] font-bold text-neutral-700 hover:bg-neutral-100">Format JSON</button>
              </div>
            </div>
            <textarea id="pg-schema" rows="6" spellcheck="false" placeholder='{"@context":"https://schema.org","@type":"WebPage","name":"${esc(meta.label)}"}' class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-xs font-mono leading-relaxed bg-neutral-50 focus:bg-white focus:border-black focus:outline-none">${esc(curSchema)}</textarea>
          </div>
        </div>

        <!-- Filter & Search -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex flex-wrap gap-1.5" id="pg-filter-tabs">
            ${[
              ['all', `All (${items.length})`],
              ['headings', 'Headings'],
              ['text', 'Paragraphs & Lists'],
              ['links', 'Links & Buttons'],
              ['modified', 'Modified Only'],
            ].map(([k, lbl]) => `
              <button type="button" data-pg-tab="${k}" class="px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${k === 'all' ? 'bg-[#000000] text-[#FFCC00]' : 'bg-white border border-neutral-200 text-neutral-700 hover:border-black'}">${esc(lbl)}</button>
            `).join('')}
          </div>
          <input id="pg-search" type="search" placeholder="Search text or link…" class="px-3.5 py-2 rounded-xl border border-neutral-300 text-xs bg-white w-full sm:w-64 focus:border-black focus:outline-none" />
        </div>

        <div id="pg-items-list" class="space-y-3"></div>
      </div>
    `;
    refreshIcons(main);
    renderList();

    document.getElementById('pg-back-btn')?.addEventListener('click', () => navigate('pages'));
    document.getElementById('pg-seo-title')?.addEventListener('input', (e) => { curSeoTitle = e.target.value; });
    document.getElementById('pg-seo-desc')?.addEventListener('input', (e) => { curSeoDesc = e.target.value; });
    document.getElementById('pg-robots')?.addEventListener('change', (e) => { curRobots = e.target.value; });
    document.getElementById('pg-canonical')?.addEventListener('input', (e) => { curCanonical = e.target.value; });
    document.getElementById('pg-custom-slug')?.addEventListener('input', (e) => { curCustomSlug = e.target.value; });
    document.getElementById('pg-auto-redirect')?.addEventListener('change', (e) => { curAutoRedirect = e.target.checked; });
    const updateSchemaStatus = () => {
      const st = document.getElementById('pg-schema-status');
      if (!st) return;
      const val = curSchema.trim();
      if (!val) {
        st.textContent = 'Optional';
        st.className = 'text-[11px] font-bold text-neutral-500';
        return;
      }
      try {
        JSON.parse(val);
        st.textContent = 'Valid JSON';
        st.className = 'text-[11px] font-extrabold text-emerald-700';
      } catch {
        st.textContent = 'Invalid JSON';
        st.className = 'text-[11px] font-extrabold text-red-600';
      }
    };
    updateSchemaStatus();
    document.getElementById('pg-schema')?.addEventListener('input', (e) => {
      curSchema = e.target.value;
      updateSchemaStatus();
    });
    document.getElementById('pg-schema-sample')?.addEventListener('click', () => {
      const isService = ['services', 'shopify', 'wordpress', 'ai-website', 'ai-seo', 'consulting', 'course', 'corporate'].includes(pageKey);
      const sample = isService
        ? {
            '@context': 'https://schema.org',
            '@type': 'Service',
            name: meta.label,
            provider: { '@type': 'Organization', name: 'ThinkWithM', url: 'https://www.thinkwithm.com' },
            url: `https://www.thinkwithm.com${meta.url}`,
            description: curSeoDesc || meta.label,
          }
        : {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: curSeoTitle || meta.label,
            url: `https://www.thinkwithm.com${meta.url}`,
            description: curSeoDesc || '',
          };
      curSchema = JSON.stringify(sample, null, 2);
      const ta = document.getElementById('pg-schema');
      if (ta) ta.value = curSchema;
      updateSchemaStatus();
    });
    document.getElementById('pg-schema-format')?.addEventListener('click', () => {
      if (!curSchema.trim()) return;
      try {
        curSchema = JSON.stringify(JSON.parse(curSchema), null, 2);
        const ta = document.getElementById('pg-schema');
        if (ta) ta.value = curSchema;
        updateSchemaStatus();
      } catch {
        toast('Fix JSON syntax errors before formatting.', 'error');
      }
    });
    document.getElementById('pg-search')?.addEventListener('input', (e) => { searchQuery = e.target.value; renderList(); });
    main.querySelectorAll('[data-pg-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.getAttribute('data-pg-tab');
        main.querySelectorAll('[data-pg-tab]').forEach((b) => {
          const active = b.getAttribute('data-pg-tab') === activeTab;
          b.className = `px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${active ? 'bg-[#000000] text-[#FFCC00]' : 'bg-white border border-neutral-200 text-neutral-700 hover:border-black'}`;
        });
        renderList();
      });
    });

    document.getElementById('pg-save-btn')?.addEventListener('click', async () => {
      const btn = document.getElementById('pg-save-btn');
      btn.disabled = true;
      try {
        const blocks = items
          .filter(isItemModified)
          .map((it) => {
            if (it.type === 'link') {
              const out = {
                type: 'link',
                selector: it.selector,
                tag: 'a',
                originalText: it.originalText,
                originalHref: it.originalHref,
              };
              if (it.hidden) out.hidden = true;
              if (!it.cardLinkOnly && it.text.trim() !== it.originalText.trim()) out.text = it.text.trim();
              if (it.href.trim() !== it.originalHref.trim()) out.href = it.href.trim();
              return out;
            }
            const textOut = {
              type: 'text',
              selector: it.selector,
              tag: it.tag,
              original: it.original,
              value: it.value.trim(),
            };
            if (it.hidden) textOut.hidden = true;
            return textOut;
          });

        const trimmedSchema = curSchema.trim();
        if (trimmedSchema) {
          try {
            JSON.parse(trimmedSchema);
          } catch {
            toast('Schema JSON is invalid. Please fix it before saving.', 'error');
            btn.disabled = false;
            return;
          }
        }
        const payload = {
          seo_title: curSeoTitle.trim() !== defaultSeoTitle.trim() ? curSeoTitle.trim() : null,
          seo_description: curSeoDesc.trim() !== defaultSeoDesc.trim() ? curSeoDesc.trim() : null,
          robots: curRobots,
          canonical_url: curCanonical.trim() || null,
          schema_json: trimmedSchema || null,
          custom_slug: curCustomSlug.trim(),
          auto_redirect: curAutoRedirect,
          blocks,
        };
        await api(`/api/admin/pages/${encodeURIComponent(pageKey)}`, {
          method: 'PUT',
          body: payload,
        });
        try {
          sessionStorage.removeItem(`twm_page_override_${pageKey}`);
          sessionStorage.removeItem('twm_redirects_cache');
        } catch {}
        toast(`Saved & published ${meta.label}!`);
      } catch (err) {
        toast(err.message || 'Could not save page content.', 'error');
      } finally {
        btn.disabled = false;
      }
    });

    document.getElementById('pg-reset-all')?.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: `Reset ${meta.label} to default?`,
        message: 'This removes all custom text, SEO, and link overrides for this page and restores the original HTML content.',
        confirmText: 'Reset Page',
        danger: true,
      });
      if (!ok) return;
      try {
        await api(`/api/admin/pages/${encodeURIComponent(pageKey)}`, { method: 'DELETE' });
        try { sessionStorage.removeItem(`twm_page_override_${pageKey}`); } catch {}
        toast(`${meta.label} reset to default.`);
        renderPageEditor(pageKey);
      } catch (err) {
        toast(err.message || 'Reset failed.', 'error');
      }
    });
  }

  // --------------------------------------------------------------------------
  // 3C. 301 / 302 URL REDIRECTS MANAGER
  // --------------------------------------------------------------------------
  async function renderRedirects() {
    setTopbar('Redirects (301 / 302)');
    const main = document.getElementById('cms-main');
    main.innerHTML = `<div class="py-12 text-center text-sm text-neutral-500">Loading redirects…</div>`;

    let rows = [];
    let migrationMissing = false;
    try {
      const res = await api('/api/admin/redirects');
      rows = res.redirects || [];
    } catch {
      migrationMissing = true;
    }

    let editingId = null;

    const renderView = (search = '') => {
      const q = search.trim().toLowerCase();
      const filtered = rows.filter((r) =>
        !q ||
        String(r.from_path || '').toLowerCase().includes(q) ||
        String(r.to_url || '').toLowerCase().includes(q) ||
        String(r.note || '').toLowerCase().includes(q)
      );

      main.innerHTML = `
        <div class="space-y-6">
          ${migrationMissing ? `
            <div class="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 text-amber-900 space-y-1">
              <div class="text-sm font-extrabold">One-time Supabase setup required</div>
              <p class="text-xs">Run <code>supabase/migration_seo_redirects.sql</code> in your Supabase SQL Editor, then refresh this tab.</p>
            </div>
          ` : ''}

          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div class="lg:col-span-4 bg-white rounded-2xl border-2 border-[#000000] p-6 space-y-4">
              <h3 id="redir-form-title" class="font-display font-extrabold text-base text-[#000000]">${editingId ? 'Edit Redirect' : 'Add 301 / 302 Redirect'}</h3>
              <form id="redir-form" class="space-y-3">
                <div>
                  <label for="redir-from" class="block text-xs font-bold text-neutral-700 mb-1">From URL (Old Path) *</label>
                  <input id="redir-from" type="text" required placeholder="/old-page" class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm font-mono focus:border-black focus:outline-none" />
                </div>
                <div>
                  <label for="redir-to" class="block text-xs font-bold text-neutral-700 mb-1">To URL (New Destination) *</label>
                  <input id="redir-to" type="text" required placeholder="/new-page or https://..." class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm font-mono focus:border-black focus:outline-none" />
                </div>
                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label for="redir-code" class="block text-xs font-bold text-neutral-700 mb-1">Redirect Type</label>
                    <select id="redir-code" class="w-full px-3 py-2.5 rounded-xl border border-neutral-300 text-sm bg-white focus:border-black focus:outline-none">
                      <option value="301">301 (Permanent)</option>
                      <option value="302">302 (Temporary)</option>
                    </select>
                  </div>
                  <div class="flex items-end pb-2">
                    <label class="inline-flex items-center gap-2 text-xs font-bold text-neutral-700 cursor-pointer">
                      <input id="redir-active" type="checkbox" checked class="w-4 h-4 rounded border-neutral-300 accent-black" />
                      <span>Active</span>
                    </label>
                  </div>
                </div>
                <div>
                  <label for="redir-note" class="block text-xs font-bold text-neutral-700 mb-1">Note (optional)</label>
                  <input id="redir-note" type="text" placeholder="e.g., Old SEO URL moved" class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm focus:border-black focus:outline-none" />
                </div>
                <div class="flex items-center gap-2 pt-1">
                  <button type="submit" id="redir-submit" class="flex-1 py-2.5 px-4 rounded-xl bg-[#FFCC00] text-[#000000] font-extrabold text-xs hover:brightness-95 transition">
                    ${editingId ? 'Update Redirect' : 'Save Redirect'}
                  </button>
                  ${editingId ? `<button type="button" id="redir-cancel" class="py-2.5 px-3 rounded-xl border border-neutral-300 text-xs font-bold text-neutral-700 hover:bg-neutral-100">Cancel</button>` : ''}
                </div>
              </form>
              <p class="text-[11px] text-neutral-500 leading-relaxed">
                Non-existent old paths return a real HTTP <strong>301/302</strong> from Vercel. Existing live pages also redirect seamlessly on load.
              </p>
            </div>

            <div class="lg:col-span-8 bg-white rounded-2xl border border-neutral-200 overflow-hidden">
              <div class="p-4 border-b border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div class="text-sm font-extrabold text-[#000000]">Active &amp; Saved Redirects (${rows.length})</div>
                <input id="redir-search" type="search" value="${esc(search)}" placeholder="Search from/to URL…" class="px-3.5 py-2 rounded-xl border border-neutral-300 text-xs w-full sm:w-60 focus:border-black focus:outline-none" />
              </div>
              <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse">
                  <thead class="bg-[#F7F7F7] border-b border-neutral-200 text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">
                    <tr>
                      <th class="px-4 py-3">From URL</th>
                      <th class="px-4 py-3">To URL</th>
                      <th class="px-4 py-3">Type</th>
                      <th class="px-4 py-3">Status</th>
                      <th class="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-neutral-100 text-xs">
                    ${filtered.length
                      ? filtered.map((r) => `
                        <tr class="hover:bg-neutral-50">
                          <td class="px-4 py-3 font-mono font-bold text-[#000000]">${esc(r.from_path)}</td>
                          <td class="px-4 py-3 font-mono text-neutral-700 break-all">${esc(r.to_url)}${r.note ? `<div class="font-sans text-[10px] text-neutral-400 mt-0.5">${esc(r.note)}</div>` : ''}</td>
                          <td class="px-4 py-3"><span class="px-2 py-0.5 rounded-full bg-neutral-900 text-[#FFCC00] text-[10px] font-extrabold">${esc(r.status_code)}</span></td>
                          <td class="px-4 py-3">
                            <button type="button" data-redir-toggle="${r.id}" class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${r.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-neutral-200 text-neutral-600'}">
                              ${r.is_active ? 'Active' : 'Paused'}
                            </button>
                          </td>
                          <td class="px-4 py-3 text-right whitespace-nowrap space-x-1">
                            <a href="${esc(r.from_path)}" target="_blank" rel="noopener" class="inline-flex p-1.5 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-100" title="Test redirect"><i data-lucide="external-link" class="w-3.5 h-3.5"></i></a>
                            <button type="button" data-redir-edit="${r.id}" class="inline-flex p-1.5 rounded-lg border border-neutral-200 text-neutral-700 hover:bg-neutral-100" title="Edit"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
                            <button type="button" data-redir-del="${r.id}" class="inline-flex p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50" title="Delete"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                          </td>
                        </tr>
                      `).join('')
                      : `<tr><td colspan="5" class="px-6 py-10 text-center text-sm text-neutral-500">No redirects configured yet.</td></tr>`}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      `;
      refreshIcons(main);

      if (editingId) {
        const cur = rows.find((x) => x.id === editingId);
        if (cur) {
          document.getElementById('redir-from').value = cur.from_path || '';
          document.getElementById('redir-to').value = cur.to_url || '';
          document.getElementById('redir-code').value = String(cur.status_code || 301);
          document.getElementById('redir-active').checked = Boolean(cur.is_active);
          document.getElementById('redir-note').value = cur.note || '';
        }
      }

      document.getElementById('redir-search')?.addEventListener('input', (e) => renderView(e.target.value));
      document.getElementById('redir-cancel')?.addEventListener('click', () => {
        editingId = null;
        renderView(document.getElementById('redir-search')?.value || '');
      });

      document.getElementById('redir-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
          from_path: document.getElementById('redir-from').value.trim(),
          to_url: document.getElementById('redir-to').value.trim(),
          status_code: Number(document.getElementById('redir-code').value) === 302 ? 302 : 301,
          is_active: document.getElementById('redir-active').checked,
          note: document.getElementById('redir-note').value.trim(),
        };
        try {
          if (editingId) {
            await api(`/api/admin/redirects/${editingId}`, { method: 'PATCH', body: payload });
            toast('Redirect updated!');
          } else {
            await api('/api/admin/redirects', { method: 'POST', body: payload });
            toast('Redirect added!');
          }
          try { sessionStorage.removeItem('twm_redirects_cache'); } catch {}
          editingId = null;
          renderRedirects();
        } catch (err) {
          toast(err.message || 'Could not save redirect.', 'error');
        }
      });

      main.querySelectorAll('[data-redir-toggle]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const rid = Number(btn.getAttribute('data-redir-toggle'));
          const cur = rows.find((x) => x.id === rid);
          if (!cur) return;
          try {
            await api(`/api/admin/redirects/${rid}`, { method: 'PATCH', body: { is_active: !cur.is_active } });
            try { sessionStorage.removeItem('twm_redirects_cache'); } catch {}
            toast(cur.is_active ? 'Redirect paused.' : 'Redirect activated.');
            renderRedirects();
          } catch (err) {
            toast(err.message, 'error');
          }
        });
      });

      main.querySelectorAll('[data-redir-edit]').forEach((btn) => {
        btn.addEventListener('click', () => {
          editingId = Number(btn.getAttribute('data-redir-edit'));
          renderView(document.getElementById('redir-search')?.value || '');
        });
      });

      main.querySelectorAll('[data-redir-del]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const rid = Number(btn.getAttribute('data-redir-del'));
          const ok = await confirmDialog({
            title: 'Delete redirect?',
            message: 'This URL redirect rule will be removed permanently.',
            confirmText: 'Delete',
            danger: true,
          });
          if (!ok) return;
          try {
            await api(`/api/admin/redirects/${rid}`, { method: 'DELETE' });
            try { sessionStorage.removeItem('twm_redirects_cache'); } catch {}
            toast('Redirect deleted.');
            renderRedirects();
          } catch (err) {
            toast(err.message, 'error');
          }
        });
      });
    };

    renderView('');
  }

  // --------------------------------------------------------------------------
  // 3D. SITEMAP.XML & ROBOTS.TXT MANAGER
  // --------------------------------------------------------------------------
  async function renderSeoFiles() {
    setTopbar(
      'Sitemap, Robots & LLMs',
      `<div class="flex flex-wrap items-center gap-2">
        <a href="/sitemap.xml" target="_blank" rel="noopener" class="px-3 py-2 rounded-xl border border-neutral-300 text-xs font-bold text-neutral-800 hover:bg-neutral-100 inline-flex items-center gap-1.5">
          <i data-lucide="external-link" class="w-3.5 h-3.5"></i><span>sitemap.xml</span>
        </a>
        <a href="/robots.txt" target="_blank" rel="noopener" class="px-3 py-2 rounded-xl border border-neutral-300 text-xs font-bold text-neutral-800 hover:bg-neutral-100 inline-flex items-center gap-1.5">
          <i data-lucide="external-link" class="w-3.5 h-3.5"></i><span>robots.txt</span>
        </a>
        <a href="/llms.txt" target="_blank" rel="noopener" class="px-3 py-2 rounded-xl border border-neutral-300 text-xs font-bold text-neutral-800 hover:bg-neutral-100 inline-flex items-center gap-1.5">
          <i data-lucide="external-link" class="w-3.5 h-3.5"></i><span>llms.txt</span>
        </a>
        <button type="button" id="sf-save-btn" class="px-4 py-2 rounded-xl bg-[#FFCC00] text-[#000000] font-extrabold text-xs hover:brightness-95 transition inline-flex items-center gap-1.5">
          <i data-lucide="save" class="w-3.5 h-3.5"></i><span>Save &amp; Publish</span>
        </button>
      </div>`
    );

    const main = document.getElementById('cms-main');
    main.innerHTML = `<div class="py-12 text-center text-sm text-neutral-500">Loading sitemap &amp; robots settings…</div>`;

    let data;
    try {
      data = await api('/api/admin/seo-files');
    } catch (err) {
      main.innerHTML = `<div class="rounded-2xl border-2 border-red-300 bg-red-50 p-6 text-sm font-bold text-red-700">${esc(err.message)}</div>`;
      return;
    }

    const sf = data.seo_files;
    const st = data.stats || { static_pages: 15, published_posts: 0, noindex_excluded: 0 };

    main.innerHTML = `
      <div class="space-y-6">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="bg-white rounded-2xl border border-neutral-200 p-4">
            <div class="text-[11px] font-bold uppercase text-neutral-500">Public Pages</div>
            <div class="text-2xl font-extrabold text-[#000000] mt-1">${st.static_pages}</div>
            <div class="text-[11px] text-neutral-500 mt-0.5">Auto-included in sitemap.xml</div>
          </div>
          <div class="bg-white rounded-2xl border border-neutral-200 p-4">
            <div class="text-[11px] font-bold uppercase text-neutral-500">Published Blog Posts</div>
            <div class="text-2xl font-extrabold text-emerald-700 mt-1">${st.published_posts}</div>
            <div class="text-[11px] text-neutral-500 mt-0.5">Auto-synced from Insights CMS</div>
          </div>
          <div class="bg-white rounded-2xl border border-neutral-200 p-4">
            <div class="text-[11px] font-bold uppercase text-neutral-500">Noindex Excluded</div>
            <div class="text-2xl font-extrabold text-amber-700 mt-1">${st.noindex_excluded}</div>
            <div class="text-[11px] text-neutral-500 mt-0.5">Hidden via Pages SEO settings</div>
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <!-- robots.txt editor -->
          <div class="bg-white rounded-2xl border-2 border-[#000000] p-6 space-y-4">
            <div class="flex items-center justify-between gap-2">
              <div>
                <h3 class="font-display font-extrabold text-base text-[#000000]">robots.txt</h3>
                <p class="text-xs text-neutral-500">Controls search engine crawlers at <code>/robots.txt</code>.</p>
              </div>
              <button type="button" id="sf-reset-robots" class="px-3 py-1.5 rounded-xl border border-neutral-300 text-[11px] font-bold text-neutral-700 hover:bg-neutral-100">Reset Default</button>
            </div>
            <textarea id="sf-robots-txt" rows="12" spellcheck="false" class="w-full px-3.5 py-3 rounded-xl border border-neutral-300 text-xs font-mono leading-relaxed bg-neutral-50 focus:bg-white focus:border-black focus:outline-none">${esc(sf.robots_txt)}</textarea>
          </div>

          <!-- sitemap.xml editor -->
          <div class="bg-white rounded-2xl border-2 border-[#000000] p-6 space-y-4">
            <div>
              <h3 class="font-display font-extrabold text-base text-[#000000]">sitemap.xml</h3>
              <p class="text-xs text-neutral-500">Served dynamically at <code>/sitemap.xml</code> (updates automatically on new posts or noindex changes).</p>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label for="sf-sitemap-mode" class="block text-xs font-bold text-neutral-700 mb-1">Sitemap Mode</label>
                <select id="sf-sitemap-mode" class="w-full px-3 py-2.5 rounded-xl border border-neutral-300 text-xs font-bold bg-white focus:border-black focus:outline-none">
                  <option value="auto" ${sf.sitemap_mode === 'auto' ? 'selected' : ''}>Auto-Dynamic (Recommended)</option>
                  <option value="custom" ${sf.sitemap_mode === 'custom' ? 'selected' : ''}>Custom XML Override</option>
                </select>
              </div>
              <div>
                <label for="sf-base-url" class="block text-xs font-bold text-neutral-700 mb-1">Canonical Site Base URL</label>
                <input id="sf-base-url" type="url" value="${esc(sf.sitemap_base_url)}" class="w-full px-3 py-2.5 rounded-xl border border-neutral-300 text-xs font-mono focus:border-black focus:outline-none" />
              </div>
            </div>

            <div id="sf-auto-wrap" class="${sf.sitemap_mode === 'auto' ? '' : 'hidden'} space-y-2">
              <label for="sf-extra-urls" class="block text-xs font-bold text-neutral-700">Extra URLs to Include (optional, one per line)</label>
              <textarea id="sf-extra-urls" rows="7" spellcheck="false" placeholder="/special-landing-page&#10;https://www.thinkwithm.com/custom-offer" class="w-full px-3.5 py-3 rounded-xl border border-neutral-300 text-xs font-mono leading-relaxed bg-neutral-50 focus:bg-white focus:border-black focus:outline-none">${esc(sf.sitemap_extra_urls)}</textarea>
            </div>

            <div id="sf-custom-wrap" class="${sf.sitemap_mode === 'custom' ? '' : 'hidden'} space-y-2">
              <div class="flex items-center justify-between gap-2">
                <label for="sf-custom-xml" class="block text-xs font-bold text-neutral-700">Custom Sitemap XML</label>
                <button type="button" id="sf-load-live-xml" class="px-2.5 py-1 rounded-lg border border-neutral-300 text-[11px] font-bold text-neutral-700 hover:bg-neutral-100">Load Live XML</button>
              </div>
              <textarea id="sf-custom-xml" rows="10" spellcheck="false" placeholder='<?xml version="1.0" encoding="UTF-8"?>...' class="w-full px-3.5 py-3 rounded-xl border border-neutral-300 text-xs font-mono leading-relaxed bg-neutral-50 focus:bg-white focus:border-black focus:outline-none">${esc(sf.sitemap_custom_xml)}</textarea>
            </div>
          </div>
        </div>

        <!-- llms.txt editor -->
        <div class="bg-white rounded-2xl border-2 border-[#000000] p-6 space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 class="font-display font-extrabold text-base text-[#000000]">llms.txt (AI Search Guide)</h3>
              <p class="text-xs text-neutral-500">Served dynamically at <code>/llms.txt</code> for ChatGPT, Claude, Perplexity &amp; Gemini crawlers.</p>
            </div>
            <div class="flex items-center gap-2">
              <select id="sf-llms-mode" class="px-3 py-2 rounded-xl border border-neutral-300 text-xs font-bold bg-white focus:border-black focus:outline-none">
                <option value="auto" ${sf.llms_mode === 'auto' ? 'selected' : ''}>Auto-Dynamic (Recommended)</option>
                <option value="custom" ${sf.llms_mode === 'custom' ? 'selected' : ''}>Custom Markdown Override</option>
              </select>
              <button type="button" id="sf-load-live-llms" class="px-3 py-2 rounded-xl border border-neutral-300 text-xs font-bold text-neutral-700 hover:bg-neutral-100">Load Live</button>
            </div>
          </div>
          <div id="sf-llms-auto-note" class="${sf.llms_mode === 'auto' ? '' : 'hidden'} rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-xs text-emerald-900">
            <strong>Auto-Dynamic is active.</strong> <code>/llms.txt</code> automatically lists ThinkWithM's overview, all indexable pages (using custom URL slugs if set), and your latest 50 published Insights articles.
          </div>
          <div id="sf-llms-custom-wrap" class="${sf.llms_mode === 'custom' ? '' : 'hidden'} space-y-2">
            <label for="sf-llms-txt" class="block text-xs font-bold text-neutral-700">Custom llms.txt (Markdown)</label>
            <textarea id="sf-llms-txt" rows="12" spellcheck="false" placeholder="# ThinkWithM&#10;&#10;&gt; Summary for AI engines..." class="w-full px-3.5 py-3 rounded-xl border border-neutral-300 text-xs font-mono leading-relaxed bg-neutral-50 focus:bg-white focus:border-black focus:outline-none">${esc(sf.llms_custom_txt)}</textarea>
          </div>
        </div>
      </div>
    `;
    refreshIcons(main);

    const modeEl = document.getElementById('sf-sitemap-mode');
    modeEl?.addEventListener('change', () => {
      const isCustom = modeEl.value === 'custom';
      document.getElementById('sf-auto-wrap')?.classList.toggle('hidden', isCustom);
      document.getElementById('sf-custom-wrap')?.classList.toggle('hidden', !isCustom);
    });

    const llmsModeEl = document.getElementById('sf-llms-mode');
    llmsModeEl?.addEventListener('change', () => {
      const isCustom = llmsModeEl.value === 'custom';
      document.getElementById('sf-llms-auto-note')?.classList.toggle('hidden', isCustom);
      document.getElementById('sf-llms-custom-wrap')?.classList.toggle('hidden', !isCustom);
    });

    document.getElementById('sf-load-live-llms')?.addEventListener('click', async () => {
      try {
        const res = await fetch('/llms.txt', { cache: 'no-store' });
        const txt = await res.text();
        const ta = document.getElementById('sf-llms-txt');
        if (ta) ta.value = txt;
        if (llmsModeEl) {
          llmsModeEl.value = 'custom';
          document.getElementById('sf-llms-auto-note')?.classList.add('hidden');
          document.getElementById('sf-llms-custom-wrap')?.classList.remove('hidden');
        }
        toast('Loaded current live llms.txt.');
      } catch {
        toast('Could not fetch live llms.txt.', 'error');
      }
    });

    document.getElementById('sf-reset-robots')?.addEventListener('click', () => {
      const ta = document.getElementById('sf-robots-txt');
      if (ta) ta.value = sf.default_robots_txt || '';
      toast('Default robots.txt loaded. Click Save & Publish to apply.', 'info');
    });

    document.getElementById('sf-load-live-xml')?.addEventListener('click', async () => {
      try {
        const res = await fetch('/sitemap.xml', { cache: 'no-store' });
        const xml = await res.text();
        const ta = document.getElementById('sf-custom-xml');
        if (ta) ta.value = xml;
        toast('Loaded current live sitemap.xml.');
      } catch {
        toast('Could not fetch live sitemap.xml.', 'error');
      }
    });

    document.getElementById('sf-save-btn')?.addEventListener('click', async () => {
      const btn = document.getElementById('sf-save-btn');
      btn.disabled = true;
      try {
        await api('/api/admin/seo-files', {
          method: 'PUT',
          body: {
            robots_txt: document.getElementById('sf-robots-txt').value,
            sitemap_mode: document.getElementById('sf-sitemap-mode').value,
            sitemap_base_url: document.getElementById('sf-base-url').value,
            sitemap_extra_urls: document.getElementById('sf-extra-urls').value,
            sitemap_custom_xml: document.getElementById('sf-custom-xml').value,
            llms_mode: document.getElementById('sf-llms-mode').value,
            llms_custom_txt: document.getElementById('sf-llms-txt').value,
          },
        });
        toast('Saved & published sitemap.xml, robots.txt & llms.txt!');
      } catch (err) {
        toast(err.message || 'Could not save SEO files.', 'error');
      } finally {
        btn.disabled = false;
      }
    });
  }

  // --------------------------------------------------------------------------
  // 4. CATEGORIES VIEW
  // --------------------------------------------------------------------------
  async function renderCategories() {
    setTopbar('Categories');
    const main = document.getElementById('cms-main');
    const res = await api('/api/admin/categories');
    state.categories = res.categories;

    main.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div class="lg:col-span-4 bg-white rounded-2xl border-2 border-[#000000] p-6 space-y-4">
          <h3 id="cat-form-title" class="font-display font-extrabold text-base">Add New Category</h3>
          <form id="cat-form" class="space-y-3">
            <input type="hidden" id="cat-edit-id" value="" />
            <div>
              <label class="block text-xs font-bold text-neutral-600 mb-1">Name *</label>
              <input id="cat-name" type="text" required placeholder="e.g., Local SEO" class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm" />
            </div>
            <div>
              <label class="block text-xs font-bold text-neutral-600 mb-1">Slug</label>
              <input id="cat-slug" type="text" placeholder="auto-generated" class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm font-mono" />
            </div>
            <div>
              <label class="block text-xs font-bold text-neutral-600 mb-1">Description</label>
              <textarea id="cat-desc" rows="2" placeholder="Optional category description…" class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm"></textarea>
            </div>
            <div class="flex gap-2">
              <button type="submit" class="flex-1 py-2.5 rounded-xl bg-[#FFCC00] text-[#000000] text-xs font-extrabold hover:brightness-95">Save Category</button>
              <button type="button" id="cat-cancel" class="hidden px-4 py-2.5 rounded-xl border border-neutral-300 text-xs font-bold">Cancel</button>
            </div>
          </form>
        </div>

        <div class="lg:col-span-8 bg-white rounded-2xl border border-neutral-200 overflow-hidden">
          <table class="w-full text-sm text-left">
            <thead class="bg-[#F7F7F7] text-[11px] uppercase tracking-wider text-neutral-500 border-b border-neutral-200">
              <tr>
                <th class="px-5 py-3 font-extrabold">Category</th>
                <th class="px-4 py-3 font-extrabold">Slug</th>
                <th class="px-4 py-3 font-extrabold">Posts</th>
                <th class="px-5 py-3 text-right font-extrabold">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-neutral-100">
              ${state.categories
                .map(
                  (c) => `
                <tr class="hover:bg-neutral-50">
                  <td class="px-5 py-3.5">
                    <div class="font-extrabold">${esc(c.name)}</div>
                    <div class="text-xs text-neutral-500">${esc(c.description || '')}</div>
                  </td>
                  <td class="px-4 py-3.5 font-mono text-xs text-neutral-600">${esc(c.slug)}</td>
                  <td class="px-4 py-3.5"><span class="px-2.5 py-0.5 rounded-full bg-neutral-100 text-xs font-bold">${c.post_count}</span></td>
                  <td class="px-5 py-3.5 text-right whitespace-nowrap space-x-1">
                    <button type="button" data-edit-cat='${esc(JSON.stringify(c))}' class="px-2.5 py-1 rounded-lg bg-neutral-100 hover:bg-[#FFCC00] text-xs font-bold">Edit</button>
                    <button type="button" data-del-cat="${c.id}" data-del-name="${esc(c.name)}" class="px-2.5 py-1 rounded-lg bg-red-50 text-red-600 hover:bg-red-600 hover:text-white text-xs font-bold">Delete</button>
                  </td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
    refreshIcons(main);

    const nameEl = document.getElementById('cat-name');
    const slugEl = document.getElementById('cat-slug');
    nameEl.addEventListener('input', () => {
      if (!document.getElementById('cat-edit-id').value) slugEl.value = slugify(nameEl.value);
    });
    document.getElementById('cat-cancel').addEventListener('click', renderCategories);

    document.getElementById('cat-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const editId = document.getElementById('cat-edit-id').value;
      const body = { name: nameEl.value.trim(), slug: slugEl.value.trim(), description: document.getElementById('cat-desc').value.trim() };
      try {
        if (editId) await api(`/api/admin/categories/${editId}`, { method: 'PUT', body });
        else await api('/api/admin/categories', { method: 'POST', body });
        toast(editId ? 'Category updated.' : 'Category created.');
        await renderCategories();
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    main.querySelectorAll('[data-edit-cat]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const c = JSON.parse(btn.getAttribute('data-edit-cat'));
        document.getElementById('cat-form-title').textContent = 'Edit Category';
        document.getElementById('cat-edit-id').value = c.id;
        nameEl.value = c.name;
        slugEl.value = c.slug;
        document.getElementById('cat-desc').value = c.description || '';
        document.getElementById('cat-cancel').classList.remove('hidden');
      })
    );

    main.querySelectorAll('[data-del-cat]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const ok = await confirmDialog({
          title: 'Delete category?',
          message: `Delete "${btn.getAttribute('data-del-name')}"? Posts in this category will become Uncategorised.`,
          confirmText: 'Delete',
          danger: true,
        });
        if (!ok) return;
        try {
          await api(`/api/admin/categories/${btn.getAttribute('data-del-cat')}`, { method: 'DELETE' });
          toast('Category deleted.');
          await renderCategories();
        } catch (err) {
          toast(err.message, 'error');
        }
      })
    );
  }

  // --------------------------------------------------------------------------
  // 5. TAGS VIEW
  // --------------------------------------------------------------------------
  async function renderTags() {
    setTopbar('Tags');
    const res = await api('/api/admin/tags');
    state.allTags = res.tags;
    const main = document.getElementById('cms-main');

    main.innerHTML = `
      <div class="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
        <div class="px-6 py-4 border-b border-neutral-200">
          <h3 class="font-display font-extrabold text-base">Manage Tags (${res.tags.length})</h3>
          <p class="text-xs text-neutral-500">Rename or remove tags across all posts at once, or click a tag to filter matching posts.</p>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-sm text-left">
            <thead class="bg-[#F7F7F7] text-[11px] uppercase tracking-wider text-neutral-500 border-b border-neutral-200">
              <tr>
                <th class="px-6 py-3 font-extrabold">Tag</th>
                <th class="px-4 py-3 font-extrabold">Total</th>
                <th class="px-4 py-3 font-extrabold">Published</th>
                <th class="px-4 py-3 font-extrabold">Scheduled</th>
                <th class="px-4 py-3 font-extrabold">Draft</th>
                <th class="px-6 py-3 text-right font-extrabold">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-neutral-100">
              ${
                res.tags.length
                  ? res.tags
                      .map(
                        (t) => `
                      <tr class="hover:bg-neutral-50">
                        <td class="px-6 py-3.5"><button type="button" data-filter-tag="${esc(t.name)}" class="px-3 py-1 rounded-full bg-[#000000] text-[#FFCC00] text-xs font-bold hover:opacity-85">#${esc(t.name)}</button></td>
                        <td class="px-4 py-3.5 font-bold">${t.total}</td>
                        <td class="px-4 py-3.5 text-emerald-700 font-semibold">${t.published}</td>
                        <td class="px-4 py-3.5 text-amber-700 font-semibold">${t.scheduled}</td>
                        <td class="px-4 py-3.5 text-neutral-500 font-semibold">${t.draft}</td>
                        <td class="px-6 py-3.5 text-right space-x-1">
                          <button type="button" data-rename-tag="${esc(t.name)}" class="px-2.5 py-1 rounded-lg bg-neutral-100 hover:bg-[#FFCC00] text-xs font-bold">Rename</button>
                          <button type="button" data-delete-tag="${esc(t.name)}" class="px-2.5 py-1 rounded-lg bg-red-50 text-red-600 hover:bg-red-600 hover:text-white text-xs font-bold">Delete</button>
                        </td>
                      </tr>`
                      )
                      .join('')
                  : `<tr><td colspan="6" class="px-6 py-10 text-center text-sm text-neutral-500">No tags yet. Add tags inside any blog post.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
    refreshIcons(main);

    main.querySelectorAll('[data-filter-tag]').forEach((btn) =>
      btn.addEventListener('click', () => navigate('posts', { status: 'all', tag: btn.getAttribute('data-filter-tag'), page: 1 }))
    );
    main.querySelectorAll('[data-rename-tag]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const oldName = btn.getAttribute('data-rename-tag');
        openModal(`
          <div class="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
            <div class="bg-white rounded-2xl border-2 border-[#000000] max-w-sm w-full p-6 space-y-4">
              <h3 class="font-display font-extrabold text-base">Rename Tag “${esc(oldName)}”</h3>
              <input id="rename-tag-input" type="text" value="${esc(oldName)}" class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm" />
              <div class="flex justify-end gap-2">
                <button type="button" data-modal-close class="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-bold">Cancel</button>
                <button type="button" id="rename-tag-save" class="px-4 py-2 rounded-xl bg-[#FFCC00] text-[#000000] text-xs font-extrabold">Rename</button>
              </div>
            </div>
          </div>
        `);
        document.getElementById('rename-tag-save').addEventListener('click', async () => {
          const newName = document.getElementById('rename-tag-input').value.trim();
          if (!newName) return;
          try {
            const r = await api('/api/admin/tags/rename', { method: 'POST', body: { old_name: oldName, new_name: newName } });
            closeModal();
            toast(`Renamed tag across ${r.updated_posts} post(s).`);
            renderTags();
          } catch (err) {
            toast(err.message, 'error');
          }
        });
      })
    );
    main.querySelectorAll('[data-delete-tag]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const name = btn.getAttribute('data-delete-tag');
        const ok = await confirmDialog({
          title: `Delete tag “${name}”?`,
          message: 'This removes the tag from every post using it.',
          confirmText: 'Remove Tag',
          danger: true,
        });
        if (!ok) return;
        try {
          await api('/api/admin/tags/delete', { method: 'POST', body: { name } });
          toast('Tag removed.');
          renderTags();
        } catch (err) {
          toast(err.message, 'error');
        }
      })
    );
  }

  // --------------------------------------------------------------------------
  // 6. MEDIA LIBRARY VIEW + PICKER MODAL
  // --------------------------------------------------------------------------
  async function renderMediaLibrary() {
    setTopbar(
      'Media Library',
      `<button type="button" id="media-upload-btn" class="px-4 py-2 rounded-xl bg-[#FFCC00] text-[#000000] font-extrabold text-xs hover:brightness-95 inline-flex items-center gap-1.5">
        <i data-lucide="upload" class="w-4 h-4"></i><span>Upload Images</span>
      </button>`
    );

    const res = await api('/api/admin/media');
    const main = document.getElementById('cms-main');

    main.innerHTML = `
      <div class="space-y-5">
        <div id="media-dropzone" class="bg-white rounded-2xl border-2 border-dashed border-neutral-300 p-8 text-center space-y-2 hover:border-[#000000] transition cursor-pointer">
          <i data-lucide="upload-cloud" class="w-9 h-9 mx-auto text-neutral-400"></i>
          <div class="font-bold text-sm">Drag &amp; drop images here, or click to browse</div>
          <div class="text-xs text-neutral-500">PNG, JPG, WEBP, GIF, SVG • Up to 10 MB per file</div>
          <input id="media-file-input" type="file" accept="image/*" multiple class="hidden" />
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          ${
            res.media.length
              ? res.media
                  .map(
                    (m) => `
                  <div class="bg-white rounded-2xl border border-neutral-200 overflow-hidden flex flex-col">
                    <div class="aspect-video bg-[#F7F7F7] overflow-hidden">
                      <img src="${esc(m.url)}" alt="${esc(m.alt_text || m.original_name)}" class="w-full h-full object-cover" />
                    </div>
                    <div class="p-3 space-y-2 flex-1 flex flex-col justify-between">
                      <div>
                        <div class="text-xs font-bold truncate" title="${esc(m.original_name)}">${esc(m.original_name)}</div>
                        <div class="text-[10px] text-neutral-500">${esc(formatBytes(m.size_bytes))}</div>
                      </div>
                      <div class="flex items-center gap-1 pt-1">
                        <button type="button" data-copy-url="${esc(m.url)}" class="flex-1 py-1 rounded-lg bg-neutral-100 hover:bg-[#FFCC00] text-[11px] font-bold">Copy URL</button>
                        <button type="button" data-del-media="${m.id}" class="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-600 hover:text-white" title="Delete"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                      </div>
                    </div>
                  </div>`
                  )
                  .join('')
              : `<div class="col-span-full bg-white rounded-2xl border border-neutral-200 p-10 text-center text-sm text-neutral-500">No uploaded images yet. Upload your first featured image above.</div>`
          }
        </div>
      </div>
    `;
    refreshIcons(main);

    const fileInput = document.getElementById('media-file-input');
    const dz = document.getElementById('media-dropzone');
    document.getElementById('media-upload-btn').addEventListener('click', () => fileInput.click());
    dz.addEventListener('click', () => fileInput.click());
    const uploadMany = async (files) => {
      if (!files.length) return;
      try {
        for (const f of files) {
          await uploadImageFile(f);
        }
        toast(`Uploaded ${files.length} image(s).`);
        renderMediaLibrary();
      } catch (err) {
        toast(err.message, 'error');
      }
    };
    fileInput.addEventListener('change', () => uploadMany(Array.from(fileInput.files)));
    dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('border-[#000000]'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('border-[#000000]'));
    dz.addEventListener('drop', (e) => {
      e.preventDefault();
      dz.classList.remove('border-[#000000]');
      uploadMany(Array.from(e.dataTransfer.files));
    });

    main.querySelectorAll('[data-copy-url]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const url = btn.getAttribute('data-copy-url');
        try {
          await navigator.clipboard.writeText(url);
          toast('Image URL copied.');
        } catch {
          toast(url, 'info');
        }
      })
    );
    main.querySelectorAll('[data-del-media]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const ok = await confirmDialog({
          title: 'Delete image?',
          message: 'Posts referencing this file URL will show a broken image.',
          confirmText: 'Delete',
          danger: true,
        });
        if (!ok) return;
        try {
          await api(`/api/admin/media/${btn.getAttribute('data-del-media')}`, { method: 'DELETE' });
          toast('Image deleted.');
          renderMediaLibrary();
        } catch (err) {
          toast(err.message, 'error');
        }
      })
    );
  }

  async function openMediaPicker(onSelect) {
    const res = await api('/api/admin/media');
    openModal(`
      <div class="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" role="dialog" aria-modal="true">
        <div class="bg-white rounded-3xl border-2 border-[#000000] max-w-3xl w-full max-h-[85vh] overflow-hidden flex flex-col">
          <div class="px-6 py-4 bg-[#000000] text-white flex items-center justify-between">
            <h3 class="font-display font-extrabold text-base">Select or Upload Media</h3>
            <button type="button" data-modal-close class="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700"><i data-lucide="x" class="w-4 h-4"></i></button>
          </div>
          <div class="p-5 overflow-y-auto twm-scroll space-y-4">
            <div class="flex items-center gap-3">
              <label class="px-4 py-2 rounded-xl bg-[#FFCC00] text-[#000000] text-xs font-extrabold cursor-pointer hover:brightness-95">
                + Upload New Image
                <input type="file" id="picker-upload-input" accept="image/*" class="hidden" />
              </label>
              <span class="text-xs text-neutral-500">Click any image below to insert it.</span>
            </div>
            <div id="picker-grid" class="grid grid-cols-2 sm:grid-cols-3 gap-3">
              ${
                res.media.length
                  ? res.media
                      .map(
                        (m) => `
                      <button type="button" data-pick-item='${esc(JSON.stringify(m))}' class="rounded-xl border-2 border-neutral-200 hover:border-[#FFCC00] overflow-hidden text-left transition">
                        <img src="${esc(m.url)}" alt="" class="w-full h-28 object-cover bg-[#F7F7F7]" />
                        <div class="px-2.5 py-1.5 text-[11px] font-bold truncate">${esc(m.original_name)}</div>
                      </button>`
                      )
                      .join('')
                  : '<div class="col-span-full py-10 text-center text-xs text-neutral-500">No images uploaded yet.</div>'
              }
            </div>
          </div>
        </div>
      </div>
    `);

    document.getElementById('picker-upload-input').addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        const media = await uploadImageFile(f);
        closeModal();
        onSelect(media);
        toast('Image uploaded and selected.');
      } catch (err) {
        toast(err.message, 'error');
      }
    });
    document.querySelectorAll('[data-pick-item]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const item = JSON.parse(btn.getAttribute('data-pick-item'));
        closeModal();
        onSelect(item);
      })
    );
  }

  // --------------------------------------------------------------------------
  // 7. SETTINGS & BACKUP VIEW
  // --------------------------------------------------------------------------
  async function renderSettings() {
    setTopbar('Settings & Backup');
    const res = await api('/api/admin/settings');
    const st = res.settings;
    const main = document.getElementById('cms-main');

    main.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <form id="settings-form" class="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
          <h3 class="font-display font-extrabold text-base">Blog &amp; Pagination Settings</h3>
          <div>
            <label for="st-title" class="block text-xs font-bold text-neutral-600 mb-1">Blog Title</label>
            <input id="st-title" type="text" value="${esc(st.blog_title || '')}" class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm" />
          </div>
          <div>
            <label for="st-tagline" class="block text-xs font-bold text-neutral-600 mb-1">Tagline</label>
            <input id="st-tagline" type="text" value="${esc(st.blog_tagline || '')}" class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm" />
          </div>
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label for="st-ppp" class="block text-xs font-bold text-neutral-600 mb-1">Posts Per Page (Insights)</label>
              <input id="st-ppp" type="number" min="1" max="50" value="${esc(st.posts_per_page || '6')}" class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm font-bold" />
            </div>
            <div>
              <label for="st-author" class="block text-xs font-bold text-neutral-600 mb-1">Default Author</label>
              <input id="st-author" type="text" value="${esc(st.default_author || '')}" class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm" />
            </div>
          </div>
          <div>
            <label for="st-url" class="block text-xs font-bold text-neutral-600 mb-1">Production Site URL (for SEO canonicals)</label>
            <input id="st-url" type="url" value="${esc(st.site_url || 'https://thinkwithm.com')}" class="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm" />
          </div>
          <button type="submit" class="px-5 py-2.5 rounded-xl bg-[#FFCC00] text-[#000000] text-xs font-extrabold hover:brightness-95">Save Settings</button>
        </form>

        <div class="space-y-6">
          <form id="pw-form" class="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
            <h3 class="font-display font-extrabold text-base">Change Admin Password</h3>
            <div>
              <label for="pw-current" class="block text-xs font-bold text-neutral-600 mb-1">Current Password</label>
              <div class="relative">
                <input id="pw-current" type="password" required class="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-neutral-300 text-sm" />
                <button type="button" data-pw-toggle="pw-current" aria-label="Show password" aria-pressed="false" title="Show password"
                  class="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-neutral-500 hover:text-[#000000]">
                  <i data-lucide="eye" class="w-4 h-4"></i>
                </button>
              </div>
            </div>
            <div>
              <label for="pw-new" class="block text-xs font-bold text-neutral-600 mb-1">New Password (min 8 chars)</label>
              <div class="relative">
                <input id="pw-new" type="password" required minlength="8" class="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-neutral-300 text-sm" />
                <button type="button" data-pw-toggle="pw-new" aria-label="Show password" aria-pressed="false" title="Show password"
                  class="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-neutral-500 hover:text-[#000000]">
                  <i data-lucide="eye" class="w-4 h-4"></i>
                </button>
              </div>
            </div>
            <button type="submit" class="px-5 py-2.5 rounded-xl bg-[#000000] text-[#FFCC00] text-xs font-extrabold hover:opacity-90">Update Password</button>
          </form>

          <div class="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
            <h3 class="font-display font-extrabold text-base">Backup &amp; Restore</h3>
            <p class="text-xs text-neutral-600">Export all categories, posts, and settings as JSON, or import a backup file.</p>
            <div class="flex flex-wrap gap-3">
              <a href="/api/admin/export" class="px-4 py-2.5 rounded-xl bg-[#000000] text-white text-xs font-extrabold inline-flex items-center gap-1.5">
                <i data-lucide="download" class="w-4 h-4 text-[#FFCC00]"></i><span>Export JSON Backup</span>
              </a>
              <label class="px-4 py-2.5 rounded-xl border border-neutral-300 text-xs font-extrabold cursor-pointer hover:bg-neutral-100 inline-flex items-center gap-1.5">
                <i data-lucide="upload" class="w-4 h-4"></i><span>Import JSON Backup</span>
                <input id="import-json-input" type="file" accept="application/json" class="hidden" />
              </label>
            </div>
          </div>
        </div>
      </div>
    `;
    refreshIcons(main);
    bindPasswordToggles(main);

    document.getElementById('settings-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api('/api/admin/settings', {
          method: 'PUT',
          body: {
            blog_title: document.getElementById('st-title').value.trim(),
            blog_tagline: document.getElementById('st-tagline').value.trim(),
            posts_per_page: Number(document.getElementById('st-ppp').value) || 6,
            default_author: document.getElementById('st-author').value.trim(),
            site_url: document.getElementById('st-url').value.trim(),
          },
        });
        toast('Settings saved.');
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    document.getElementById('pw-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api('/api/admin/password', {
          method: 'POST',
          body: {
            current_password: document.getElementById('pw-current').value,
            new_password: document.getElementById('pw-new').value,
          },
        });
        document.getElementById('pw-form').reset();
        toast('Password updated.');
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    document.getElementById('import-json-input').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const json = JSON.parse(text);
        const res = await api('/api/admin/import', { method: 'POST', body: json });
        toast(`Imported ${res.imported_posts} post(s).`);
        await syncMeta();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  // --------------------------------------------------------------------------
  // Bootstrap
  // --------------------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', async () => {
    bindPasswordToggles(document);
    // Login form
    document.getElementById('login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = document.getElementById('login-error');
      errBox.classList.add('hidden');
      const username = document.getElementById('login-username').value.trim();
      const password = document.getElementById('login-password').value;
      try {
        const res = await api('/api/auth/login', { method: 'POST', body: { username, password } });
        showApp(res.user);
        await navigate('dashboard');
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.remove('hidden');
      }
    });

    // Logout
    document.getElementById('logout-btn').addEventListener('click', async () => {
      try {
        await api('/api/auth/logout', { method: 'POST' });
      } catch {}
      showLogin();
    });

    // Sidebar nav
    document.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const view = btn.getAttribute('data-view');
        const filterStatus = btn.getAttribute('data-filter-status');
        navigate(view, { status: filterStatus || 'all', page: 1, tag: '' });
      });
    });
    document.querySelectorAll('[data-action="new-post"]').forEach((btn) => {
      btn.addEventListener('click', () => navigate('editor', { postId: null }));
    });

    // Mobile sidebar
    document.getElementById('sidebar-open').addEventListener('click', () => {
      document.getElementById('cms-sidebar').classList.remove('-translate-x-full');
      document.getElementById('sidebar-backdrop').classList.remove('hidden');
    });
    document.getElementById('sidebar-close').addEventListener('click', closeMobileSidebar);
    document.getElementById('sidebar-backdrop').addEventListener('click', closeMobileSidebar);

    // Keyboard Escape closes modal
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });

    // Check existing session
    try {
      const me = await api('/api/auth/me');
      if (me.authenticated) {
        showApp(me.user);
        await navigate('dashboard');
      } else {
        showLogin();
      }
    } catch {
      showLogin();
    }
  });
})();
