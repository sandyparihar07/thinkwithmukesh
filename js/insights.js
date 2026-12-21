/**
 * ThinkWithM — Knowledge Hub / Insights Dynamic Blog Listing (insights.html)
 * Loads published posts from /api/posts with search, category/tag filters,
 * sort selector, and server-side pagination synced with URL query params.
 */
document.addEventListener('DOMContentLoaded', () => {
  const TWM = window.THINKWITHM;
  const gridEl = document.getElementById('insights-posts-grid');
  const pagEl = document.getElementById('insights-pagination');
  const catsEl = document.getElementById('insights-category-pills');
  const metaEl = document.getElementById('insights-results-meta');
  const searchInput = document.getElementById('insights-search');
  const sortSelect = document.getElementById('insights-sort');
  const searchBtn = document.getElementById('insights-search-btn');
  const activeTagWrap = document.getElementById('insights-active-tag');

  if (!gridEl) return;

  const params = new URLSearchParams(window.location.search);
  const state = {
    page: Math.max(1, parseInt(params.get('page') || '1', 10) || 1),
    category: params.get('category') || 'all',
    tag: params.get('tag') || '',
    q: params.get('q') || '',
    sort: params.get('sort') || 'newest',
  };

  if (searchInput) searchInput.value = state.q;
  if (sortSelect) sortSelect.value = state.sort;

  const esc = TWM.escapeHtml;

  function syncUrl() {
    const next = new URLSearchParams();
    if (state.page > 1) next.set('page', String(state.page));
    if (state.category && state.category !== 'all') next.set('category', state.category);
    if (state.tag) next.set('tag', state.tag);
    if (state.q) next.set('q', state.q);
    if (state.sort && state.sort !== 'newest') next.set('sort', state.sort);
    const qs = next.toString();
    const target = `${window.location.pathname}${qs ? `?${qs}` : ''}`;
    window.history.replaceState({}, '', target);
  }

  function formatDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  async function loadCategories() {
    if (!catsEl) return;
    try {
      const res = await fetch('/api/categories');
      if (!res.ok) return;
      const data = await res.json();
      const cats = (data.categories || []).filter((c) => c.post_count > 0 || c.slug === state.category);
      const pillCls = (active) =>
        `px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${
          active
            ? 'bg-[#000000] text-[#FFCC00]'
            : 'bg-white text-[#000000] border border-neutral-300 hover:border-[#000000]'
        }`;
      catsEl.innerHTML = [
        `<button type="button" data-cat-pill="all" class="${pillCls(state.category === 'all')}">All Topics</button>`,
        ...cats.map(
          (c) => `<button type="button" data-cat-pill="${esc(c.slug)}" class="${pillCls(state.category === c.slug)}">${esc(c.name)} <span class="opacity-60">(${c.post_count})</span></button>`
        ),
      ].join('');
      catsEl.querySelectorAll('[data-cat-pill]').forEach((btn) =>
        btn.addEventListener('click', () => {
          state.category = btn.getAttribute('data-cat-pill');
          state.page = 1;
          loadCategories();
          loadPosts(true);
        })
      );
    } catch {}
  }

  function renderActiveTag() {
    if (!activeTagWrap) return;
    if (!state.tag) {
      activeTagWrap.innerHTML = '';
      activeTagWrap.classList.add('hidden');
      return;
    }
    activeTagWrap.classList.remove('hidden');
    activeTagWrap.innerHTML = `
      <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFCC00] text-[#000000] text-xs font-extrabold">
        Tag: #${esc(state.tag)}
        <button type="button" id="insights-clear-tag" aria-label="Clear tag filter" class="hover:opacity-70">
          <i data-lucide="x" class="w-3.5 h-3.5"></i>
        </button>
      </span>
    `;
    TWM.refreshIcons(activeTagWrap);
    document.getElementById('insights-clear-tag')?.addEventListener('click', () => {
      state.tag = '';
      state.page = 1;
      renderActiveTag();
      loadPosts(true);
    });
  }

  async function loadPosts(scrollToSection = false) {
    syncUrl();
    gridEl.innerHTML = `
      <div class="col-span-full py-12 text-center text-sm font-semibold text-neutral-500">
        Loading published guides…
      </div>
    `;
    try {
      const qs = new URLSearchParams({
        page: String(state.page),
        sort: state.sort,
      });
      if (state.category && state.category !== 'all') qs.set('category', state.category);
      if (state.tag) qs.set('tag', state.tag);
      if (state.q) qs.set('q', state.q);

      const res = await fetch(`/api/posts?${qs.toString()}`);
      if (!res.ok) throw new Error('Failed to load posts.');
      const data = await res.json();
      const posts = data.posts || [];
      const pag = data.pagination;

      if (metaEl) {
        const start = pag.total === 0 ? 0 : (pag.page - 1) * pag.limit + 1;
        const end = Math.min(pag.total, pag.page * pag.limit);
        metaEl.textContent = pag.total
          ? `Showing ${start}–${end} of ${pag.total} published article${pag.total === 1 ? '' : 's'}`
          : 'No matching articles found';
      }

      if (!posts.length) {
        gridEl.innerHTML = `
          <div class="col-span-full rounded-3xl bg-[#F7F7F7] border border-dashed border-neutral-300 p-10 text-center space-y-3">
            <h3 class="text-lg font-extrabold text-[#000000]">No articles match your filter</h3>
            <p class="text-sm text-neutral-600">Try clearing your search or selecting a different category.</p>
            <button type="button" id="insights-reset-filters" class="px-5 py-2.5 rounded-xl bg-[#000000] text-[#FFCC00] text-xs font-extrabold">Show All Articles</button>
          </div>
        `;
        if (pagEl) pagEl.innerHTML = '';
        document.getElementById('insights-reset-filters')?.addEventListener('click', () => {
          state.page = 1;
          state.category = 'all';
          state.tag = '';
          state.q = '';
          if (searchInput) searchInput.value = '';
          renderActiveTag();
          loadCategories();
          loadPosts();
        });
        return;
      }

      gridEl.innerHTML = posts
        .map((art) => {
          const url = `/blog/${encodeURIComponent(art.slug)}`;
          const pubDate = formatDate(art.published_at || art.created_at);
          return `
            <article class="rounded-3xl bg-[#F7F7F7] border border-neutral-200 hover:border-[#000000] transition overflow-hidden flex flex-col justify-between">
              <div>
                ${
                  art.featured_image
                    ? `<a href="${url}" class="block aspect-[16/9] bg-neutral-200 overflow-hidden">
                        <img src="${esc(art.featured_image)}" alt="${esc(art.featured_image_alt || art.title)}" class="w-full h-full object-cover hover:scale-105 transition-transform duration-300" loading="lazy" />
                      </a>`
                    : ''
                }
                <div class="p-6 space-y-4">
                  <div class="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                    <span class="px-2.5 py-1 rounded bg-[#000000] text-[#FFCC00]">${esc(art.category_name)}</span>
                    <span class="text-neutral-500">${esc(art.read_time)}${pubDate ? ` • ${esc(pubDate)}` : ''}</span>
                  </div>
                  <h3 class="text-xl font-extrabold text-[#000000] leading-snug">
                    <a href="${url}" class="hover:underline">${esc(art.title)}</a>
                  </h3>
                  <p class="text-sm text-neutral-700 leading-relaxed">${esc(art.excerpt)}</p>
                  ${
                    art.takeaways && art.takeaways.length
                      ? `<div class="pt-3 border-t border-neutral-200 space-y-1.5">
                          <div class="text-xs font-bold uppercase text-neutral-500">Key Takeaways</div>
                          ${art.takeaways
                            .slice(0, 3)
                            .map(
                              (t) => `<div class="flex items-start gap-2 text-xs font-semibold text-[#000000]"><i data-lucide="check" class="w-3.5 h-3.5 text-[#000000] shrink-0 mt-0.5"></i><span>${esc(t)}</span></div>`
                            )
                            .join('')}
                        </div>`
                      : ''
                  }
                </div>
              </div>

              <div class="px-6 pb-6 space-y-3">
                ${
                  art.tags && art.tags.length
                    ? `<div class="flex flex-wrap gap-1.5">
                        ${art.tags
                          .slice(0, 4)
                          .map(
                            (t) => `<button type="button" data-card-tag="${esc(t)}" class="px-2 py-0.5 rounded bg-white border border-neutral-300 hover:bg-[#FFCC00] text-[11px] font-bold">#${esc(t)}</button>`
                          )
                          .join('')}
                      </div>`
                    : ''
                }
                <a href="${url}" class="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#000000] hover:underline">
                  <span>Read Full Article</span>
                  <i data-lucide="arrow-right" class="w-4 h-4"></i>
                </a>
              </div>
            </article>
          `;
        })
        .join('');
      TWM.refreshIcons(gridEl);

      gridEl.querySelectorAll('[data-card-tag]').forEach((btn) =>
        btn.addEventListener('click', () => {
          state.tag = btn.getAttribute('data-card-tag');
          state.page = 1;
          renderActiveTag();
          loadPosts(true);
        })
      );

      // Pagination bar
      if (pagEl) {
        if (pag.total_pages <= 1) {
          pagEl.innerHTML = '';
        } else {
          const pages = [];
          for (let i = 1; i <= pag.total_pages; i++) {
            if (i === 1 || i === pag.total_pages || Math.abs(i - pag.page) <= 1) {
              pages.push(i);
            } else if (pages[pages.length - 1] !== '...') {
              pages.push('...');
            }
          }
          pagEl.innerHTML = `
            <nav aria-label="Blog pagination" class="flex flex-wrap items-center justify-center gap-2 pt-6">
              <button type="button" data-pag-page="${pag.page - 1}" ${pag.has_prev ? '' : 'disabled'}
                class="inline-flex items-center gap-1 px-4 py-2.5 rounded-xl border border-neutral-300 bg-white text-sm font-bold text-[#000000] hover:border-[#000000] disabled:opacity-40 disabled:cursor-not-allowed">
                <i data-lucide="chevron-left" class="w-4 h-4"></i><span>Prev</span>
              </button>
              ${pages
                .map((p) =>
                  p === '...'
                    ? '<span class="px-2 text-neutral-400 font-bold">…</span>'
                    : `<button type="button" data-pag-page="${p}" aria-current="${p === pag.page ? 'page' : 'false'}"
                        class="w-10 h-10 rounded-xl text-sm font-extrabold transition ${
                          p === pag.page
                            ? 'bg-[#000000] text-[#FFCC00]'
                            : 'bg-white border border-neutral-300 text-[#000000] hover:border-[#000000]'
                        }">${p}</button>`
                )
                .join('')}
              <button type="button" data-pag-page="${pag.page + 1}" ${pag.has_next ? '' : 'disabled'}
                class="inline-flex items-center gap-1 px-4 py-2.5 rounded-xl border border-neutral-300 bg-white text-sm font-bold text-[#000000] hover:border-[#000000] disabled:opacity-40 disabled:cursor-not-allowed">
                <span>Next</span><i data-lucide="chevron-right" class="w-4 h-4"></i>
              </button>
            </nav>
          `;
          TWM.refreshIcons(pagEl);
          pagEl.querySelectorAll('[data-pag-page]').forEach((btn) =>
            btn.addEventListener('click', () => {
              const targetPage = Number(btn.getAttribute('data-pag-page'));
              if (targetPage >= 1 && targetPage <= pag.total_pages && targetPage !== state.page) {
                state.page = targetPage;
                loadPosts(true);
              }
            })
          );
        }
      }

      if (scrollToSection) {
        document.getElementById('featured-guides')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } catch {
      gridEl.innerHTML = `
        <div class="col-span-full rounded-2xl bg-amber-50 border border-amber-200 p-6 text-center text-sm text-amber-900">
          Could not connect to the blog API. Make sure the CMS server (<code>python3 server.py</code>) is running.
        </div>
      `;
    }
  }

  const doSearch = () => {
    state.q = (searchInput?.value || '').trim();
    state.sort = sortSelect?.value || 'newest';
    state.page = 1;
    loadPosts();
  };

  searchBtn?.addEventListener('click', doSearch);
  searchInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') doSearch();
  });
  sortSelect?.addEventListener('change', doSearch);

  renderActiveTag();
  loadCategories();
  loadPosts(false);
});
