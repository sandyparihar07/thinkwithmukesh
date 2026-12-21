/**
 * ThinkWithM — Insights Article Reader (/insights/<slug> & blog-post.html)
 */
document.addEventListener('DOMContentLoaded', async () => {
  const TWM = window.THINKWITHM;
  const esc = TWM.escapeHtml;
  const container = document.getElementById('twm-article-root');
  if (!container) return;

  const params = new URLSearchParams(window.location.search);
  const slug =
    window.__TWM_INITIAL_SLUG__ ||
    params.get('slug') ||
    window.location.pathname.replace(/^\/(insights|blog)\//, '').replace(/\/$/, '');

  function formatDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });
  }

  function sanitizeHtml(raw) {
    const tmp = document.createElement('div');
    tmp.innerHTML = raw || '';
    tmp.querySelectorAll('script, style, object, embed, form, iframe').forEach((n) => n.remove());
    tmp.querySelectorAll('*').forEach((el) => {
      [...el.attributes].forEach((attr) => {
        if (/^on/i.test(attr.name)) el.removeAttribute(attr.name);
        if ((attr.name === 'href' || attr.name === 'src') && /^\s*(javascript|vbscript):/i.test(attr.value)) {
          el.setAttribute(attr.name, '#');
        }
      });
    });
    return tmp.innerHTML;
  }

  if (!slug || slug === 'blog-post.html') {
    container.innerHTML = `
      <div class="max-w-2xl mx-auto text-center py-20 space-y-4">
        <h1 class="font-display text-3xl font-extrabold">Article Not Found</h1>
        <p class="text-neutral-600">This guide may have been moved or unpublished.</p>
        <a href="/insights.html" class="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#000000] text-[#FFCC00] font-extrabold text-sm">Back to Knowledge Hub</a>
      </div>
    `;
    return;
  }

  try {
    const res = await fetch(`/api/posts/${encodeURIComponent(slug)}`);
    if (!res.ok) throw new Error('Not found');
    const data = await res.json();
    const post = data.post;
    const related = data.related || [];

    const breadTitle = document.getElementById('twm-article-crumb');
    if (breadTitle) breadTitle.textContent = post.title;
    document.title = post.seo_title || `${post.title} — ThinkWithM`;

    const pubDate = formatDate(post.published_at || post.created_at);
    const shareUrl = window.location.href;

    container.innerHTML = `
      <article class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <header class="space-y-5">
          <div class="flex flex-wrap items-center gap-2.5 text-xs font-bold">
            <a href="/insights.html?category=${encodeURIComponent(post.category_slug)}" class="px-3 py-1 rounded-full bg-[#FFCC00] text-[#000000] hover:brightness-95">${esc(post.category_name)}</a>
            <span class="text-neutral-500">${esc(post.read_time)}</span>
            ${pubDate ? `<span class="text-neutral-400">•</span><span class="text-neutral-500">${esc(pubDate)}</span>` : ''}
            <span class="text-neutral-400">•</span>
            <span class="text-neutral-500 inline-flex items-center gap-1"><i data-lucide="eye" class="w-3.5 h-3.5"></i>${post.views} view${post.views === 1 ? '' : 's'}</span>
          </div>

          <h1 class="font-display text-3xl sm:text-5xl font-extrabold text-[#000000] leading-tight">${esc(post.title)}</h1>

          ${post.excerpt ? `<p class="text-lg text-neutral-700 leading-relaxed">${esc(post.excerpt)}</p>` : ''}

          <div class="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-neutral-200">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-full bg-[#000000] text-[#FFCC00] flex items-center justify-center font-extrabold text-sm">
                ${esc((post.author || 'M').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase())}
              </div>
              <div>
                <div class="text-sm font-extrabold text-[#000000]">${esc(post.author)}</div>
                <div class="text-xs text-neutral-500">ThinkWithM Editorial</div>
              </div>
            </div>

            <div class="flex items-center gap-2">
              <button type="button" id="copy-article-link" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-neutral-300 bg-white text-xs font-bold hover:border-[#000000] transition">
                <i data-lucide="link-2" class="w-3.5 h-3.5"></i><span>Copy Link</span>
              </button>
              <a href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}" target="_blank" rel="noopener noreferrer"
                class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#000000] text-[#FFCC00] text-xs font-bold hover:opacity-90 transition">
                <i data-lucide="linkedin" class="w-3.5 h-3.5"></i><span>Share</span>
              </a>
            </div>
          </div>
        </header>

        ${
          post.featured_image
            ? `<figure class="rounded-3xl overflow-hidden border border-neutral-200 bg-[#F7F7F7]">
                <img src="${esc(post.featured_image)}" alt="${esc(post.featured_image_alt || post.title)}" class="w-full max-h-[500px] object-cover" />
              </figure>`
            : ''
        }

        ${
          post.takeaways && post.takeaways.length
            ? `<div class="rounded-2xl bg-[#F7F7F7] border-2 border-[#000000] p-6 space-y-3">
                <div class="text-xs font-extrabold uppercase tracking-wider text-[#000000] flex items-center gap-2">
                  <i data-lucide="lightbulb" class="w-4 h-4 fill-[#FFCC00]"></i>
                  <span>Key Takeaways</span>
                </div>
                <ul class="space-y-2">
                  ${post.takeaways
                    .map(
                      (t) => `<li class="flex items-start gap-2.5 text-sm font-semibold text-[#000000]">
                        <i data-lucide="check-circle-2" class="w-4 h-4 text-[#000000] fill-[#FFCC00] shrink-0 mt-0.5"></i>
                        <span>${esc(t)}</span>
                      </li>`
                    )
                    .join('')}
                </ul>
              </div>`
            : ''
        }

        <div class="twm-prose">${sanitizeHtml(post.content_html)}</div>

        ${
          post.tags && post.tags.length
            ? `<div class="flex flex-wrap items-center gap-2 pt-6 border-t border-neutral-200">
                <span class="text-xs font-extrabold uppercase tracking-wider text-neutral-500 mr-1">Tags:</span>
                ${post.tags
                  .map(
                    (t) => `<a href="/insights.html?tag=${encodeURIComponent(t)}" class="px-3 py-1 rounded-full bg-[#F7F7F7] border border-neutral-300 hover:bg-[#FFCC00] text-xs font-bold">#${esc(t)}</a>`
                  )
                  .join('')}
              </div>`
            : ''
        }

        <!-- CTA Banner -->
        <div class="rounded-3xl bg-[#000000] text-white p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div class="space-y-1.5">
            <span class="text-xs font-extrabold uppercase tracking-wider text-[#FFCC00]">Socho Mat, Batti Jalao!</span>
            <h2 class="font-display text-xl sm:text-2xl font-extrabold">Want to apply these strategies to your business?</h2>
            <p class="text-sm text-neutral-300">Book a practical consultation or join our live-project training cohort.</p>
          </div>
          <div class="flex flex-wrap gap-3 shrink-0">
            <a href="/consulting.html" class="px-5 py-3 rounded-xl bg-[#FFCC00] text-[#000000] text-sm font-extrabold hover:brightness-95">Book Consultation</a>
            <a href="/insights.html" class="px-5 py-3 rounded-xl bg-white/10 text-white text-sm font-bold hover:bg-white/20">More Guides</a>
          </div>
        </div>
      </article>

      ${
        related.length
          ? `<section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 mt-16 border-t border-neutral-200 space-y-6">
              <div class="flex items-center justify-between">
                <h2 class="font-display text-2xl font-extrabold">Related Guides</h2>
                <a href="/insights.html" class="text-sm font-extrabold underline">View All</a>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                ${related
                  .map(
                    (r) => `
                  <article class="rounded-2xl bg-[#F7F7F7] border border-neutral-200 hover:border-[#000000] transition overflow-hidden flex flex-col justify-between">
                    <div>
                      ${
                        r.featured_image
                          ? `<a href="/insights/${encodeURIComponent(r.slug)}" class="block aspect-[16/9] overflow-hidden bg-neutral-200">
                              <img src="${esc(r.featured_image)}" alt="${esc(r.title)}" class="w-full h-full object-cover" />
                            </a>`
                          : ''
                      }
                      <div class="p-5 space-y-2.5">
                        <div class="flex items-center justify-between text-[11px] font-bold">
                          <span class="px-2 py-0.5 rounded bg-[#000000] text-[#FFCC00]">${esc(r.category_name)}</span>
                          <span class="text-neutral-500">${esc(r.read_time)}</span>
                        </div>
                        <h3 class="font-extrabold text-base leading-snug">
                          <a href="/insights/${encodeURIComponent(r.slug)}" class="hover:underline">${esc(r.title)}</a>
                        </h3>
                        <p class="text-xs text-neutral-600 line-clamp-2">${esc(r.excerpt)}</p>
                      </div>
                    </div>
                  </article>`
                  )
                  .join('')}
              </div>
            </section>`
          : ''
      }
    `;
    TWM.refreshIcons(container);

    document.getElementById('copy-article-link')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      let copied = false;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(shareUrl);
          copied = true;
        }
      } catch {}
      if (!copied) {
        const ta = document.createElement('textarea');
        ta.value = shareUrl;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try {
          copied = document.execCommand('copy');
        } catch {}
        ta.remove();
      }
      if (copied) {
        btn.innerHTML = '<i data-lucide="check" class="w-3.5 h-3.5 text-emerald-600"></i><span>Copied!</span>';
        TWM.refreshIcons(btn);
        setTimeout(() => {
          btn.innerHTML = '<i data-lucide="link-2" class="w-3.5 h-3.5"></i><span>Copy Link</span>';
          TWM.refreshIcons(btn);
        }, 2200);
      }
    });
  } catch {
    container.innerHTML = `
      <div class="max-w-2xl mx-auto text-center py-20 px-4 space-y-4">
        <span class="inline-block px-3 py-1 rounded-full bg-[#FFCC00] text-[#000000] text-xs font-extrabold uppercase">404</span>
        <h1 class="font-display text-3xl font-extrabold">Article Not Found</h1>
        <p class="text-neutral-600 text-sm">This blog post may be a draft, scheduled for later, or deleted.</p>
        <a href="/insights.html" class="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#000000] text-[#FFCC00] font-extrabold text-sm">Browse All Published Guides</a>
      </div>
    `;
  }
});
