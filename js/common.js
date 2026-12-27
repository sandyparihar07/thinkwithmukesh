/**
 * ThinkWithM — Shared UI Components & Interactions (Vanilla JS)
 * Renders header, breadcrumbs, footer, floating Batti Sir helper,
 * Batti Sir SVG character, and Multi-Journey Enquiry Form.
 */
(function () {
  const DATA = window.THINKWITHM_DATA;
  const PATH_PREFIX = (window.location.pathname.startsWith('/insights/') || window.location.pathname.startsWith('/blog/')) ? '/' : '';
  let battiUidCounter = 0;

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function refreshIcons(root) {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons(root ? { attrs: {}, root } : undefined);
    }
  }

  // --------------------------------------------------------------------------
  // Reduced Motion State (follows OS/browser prefers-reduced-motion setting)
  // --------------------------------------------------------------------------
  const motionQuery = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;
  let reducedMotion = Boolean(motionQuery && motionQuery.matches);

  function applyReducedMotion(value) {
    reducedMotion = Boolean(value);
    document.body.classList.toggle('reduced-motion', reducedMotion);
    window.dispatchEvent(
      new CustomEvent('thinkwithm:motion-change', { detail: { reducedMotion } })
    );
  }

  if (motionQuery) {
    const listener = (e) => applyReducedMotion(e.matches);
    if (motionQuery.addEventListener) motionQuery.addEventListener('change', listener);
  }

  // --------------------------------------------------------------------------
  // Official ThinkWithM Logo Markup
  // --------------------------------------------------------------------------
  function logoMarkup(variant = 'lightBg', size = 'md') {
    if (variant === 'compactIcon') {
      const iconDim = size === 'sm' ? 42 : size === 'lg' ? 58 : 48;
      return `
        <div class="inline-flex items-center justify-center select-none">
          <img
            src="${PATH_PREFIX}assets/thinkwithm-icon.svg"
            width="${iconDim}"
            height="${iconDim}"
            alt="ThinkWithM"
            class="block object-contain"
            style="border-radius:${Math.round(iconDim * 0.22)}px"
          />
        </div>
      `;
    }
    const widthMap = { sm: 140, md: 188, lg: 224 };
    const logoWidth = widthMap[size] || 188;
    const logoHeight = Math.round(logoWidth * 0.57);
    return `
      <div class="inline-flex items-center select-none" style="padding:2px;width:${logoWidth + 4}px;height:${logoHeight + 4}px">
        <img
          src="${PATH_PREFIX}assets/thinkwithm-logo.svg"
          alt="ThinkWithM Official Logo"
          width="${logoWidth}"
          height="${Math.round((logoWidth * 310) / 762)}"
          class="block w-full object-contain"
        />
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // Original Batti Sir SVG Character (Model Sheet + View-Specific Clipping)
  // --------------------------------------------------------------------------
  function buildBattiSirMarkup(opts = {}) {
    const view = opts.view || 'front';
    const framing = opts.framing || 'full';
    const pose = opts.pose || 'wave';
    const bulbOn = opts.bulbOn !== false;
    const size = Number(opts.size) || 240;
    const className = opts.className || '';
    const views = window.BATTI_VIEWS || {};
    const model = views[view] || views.front;
    if (!model) return '';

    const isHalf = framing === 'half';
    const aspectHeight = isHalf ? Math.round(size * 1.04) : Math.round(size * 1.56);
    const cropHeight = isHalf ? 540 : 900;
    const cropWidth = (cropHeight * size) / aspectHeight;
    const viewBox = `${model.center - cropWidth / 2} 177 ${cropWidth} ${cropHeight}`;
    const uid = ++battiUidCounter;
    const clipId = `batti-clip-${uid}`;
    const bulbId = `batti-bulb-${uid}`;
    const poseTilt = reducedMotion
      ? 0
      : pose === 'wave'
        ? -1.2
        : pose === 'present'
          ? 0.8
          : pose === 'idea'
            ? -0.6
            : 0;

    return `
      <div
        class="relative inline-flex items-center justify-center select-none ${escapeHtml(className)}"
        style="width:${size}px;height:${aspectHeight}px;flex-shrink:0"
        role="img"
        aria-label="Batti Singh (Batti Sir) — ${escapeHtml(view)} view"
        data-batti-character
        data-pose="${escapeHtml(pose)}"
        data-bulb-on="${bulbOn ? 'true' : 'false'}"
      >
        ${
          bulbOn
            ? `<div
                class="batti-glow-pulse absolute inset-3 rounded-full pointer-events-none transition-opacity duration-500 ${reducedMotion ? '' : 'animate-pulse'}"
                style="background:radial-gradient(circle, rgba(255,204,0,0.26) 0%, rgba(255,204,0,0.06) 56%, rgba(255,204,0,0) 76%)"
              ></div>`
            : ''
        }
        <svg
          viewBox="${viewBox}"
          width="${size}"
          height="${aspectHeight}"
          xmlns="http://www.w3.org/2000/svg"
          class="relative z-10 overflow-hidden"
          aria-hidden="true"
        >
          <defs>
            <clipPath id="${clipId}" clipPathUnits="userSpaceOnUse">
              <path d="${model.clip}" clip-rule="evenodd" />
            </clipPath>
          </defs>
          <g class="batti-transition" style="transform-box:fill-box;transform-origin:center bottom;transform:rotate(${poseTilt}deg);transition:${reducedMotion ? 'none' : 'transform 0.45s ease'}">
            <image
              href="${PATH_PREFIX}assets/batti-sir-model-sheet.webp"
              x="0"
              y="0"
              width="2048"
              height="1152"
              clip-path="url(#${clipId})"
            />
          </g>
        </svg>
        <svg
          viewBox="195 9 62 56"
          aria-hidden="true"
          class="absolute z-20 pointer-events-none batti-transition"
          style="width:${size * 0.22}px;top:3%;right:4%;transform:${!reducedMotion && bulbOn ? 'translateY(-4px)' : 'translateY(0px)'};transition:${reducedMotion ? 'none' : 'transform 0.45s ease'}"
        >
          <defs>
            <radialGradient id="${bulbId}" cx="45%" cy="35%" r="64%">
              <stop offset="0%" stop-color="#FFFDF2" />
              <stop offset="48%" stop-color="#FFCC00" />
              <stop offset="100%" stop-color="#D49E00" />
            </radialGradient>
          </defs>
          ${
            bulbOn
              ? `<g stroke="#FFCC00" stroke-width="2.8" stroke-linecap="round">
                  <line x1="226" y1="15" x2="226" y2="22" />
                  <line x1="205" y1="23" x2="210" y2="28" />
                  <line x1="247" y1="23" x2="242" y2="28" />
                  <line x1="199" y1="40" x2="206" y2="40" />
                  <line x1="253" y1="40" x2="246" y2="40" />
                </g>`
              : ''
          }
          <path
            d="M214.5 41C214.5 34.1 219.65 28.5 226 28.5C232.35 28.5 237.5 34.1 237.5 41C237.5 45.5 235.1 49.4 231.5 51.7C230.8 52.2 230.4 53 230.4 53.8V56.5H221.6V53.8C221.6 53 221.2 52.2 220.5 51.7C216.9 49.4 214.5 45.5 214.5 41Z"
            fill="${bulbOn ? `url(#${bulbId})` : '#E5E7EB'}"
            stroke="#000000"
            stroke-width="2.1"
          />
          <path d="M222.8 46.8L224.6 42.4H227.4L229.2 46.8" stroke="${bulbOn ? '#000000' : '#9CA3AF'}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
          <rect x="221.6" y="56.5" width="8.8" height="4.4" rx="2.1" fill="#1F1F23" />
        </svg>
      </div>
    `;
  }

  function hydrateBattiCharacters(root = document) {
    root.querySelectorAll('[data-batti-slot]').forEach((el) => {
      el.outerHTML = buildBattiSirMarkup({
        view: el.getAttribute('data-view') || 'front',
        framing: el.getAttribute('data-framing') || 'full',
        pose: el.getAttribute('data-pose') || 'wave',
        bulbOn: el.getAttribute('data-bulb-on') !== 'false',
        size: Number(el.getAttribute('data-size')) || 240,
        className: el.getAttribute('data-class') || '',
      });
    });
  }

  // --------------------------------------------------------------------------
  // Sticky Header + Utility Bar + Mobile Drawer + Breadcrumbs
  // --------------------------------------------------------------------------
  function renderHeader(activePage) {
    const headerMount = document.getElementById('twm-header');
    if (!headerMount) return;

    const isOffering = ['course', 'consulting', 'corporate', 'services', 'shopify', 'wordpress', 'ai-website', 'ai-seo'].includes(activePage);
    const navClass = (isActive) =>
      `px-3.5 py-2 rounded-xl text-sm font-bold transition ${
        isActive ? 'bg-[#000000] text-[#FFCC00]' : 'text-neutral-800 hover:bg-[#F7F7F7]'
      }`;
    const mobileNavClass = (isActive) =>
      `block w-full text-left px-4 py-3 rounded-xl text-sm font-bold transition ${
        isActive ? 'bg-[#000000] text-[#FFCC00]' : 'text-[#000000] hover:bg-[#F7F7F7]'
      }`;

    headerMount.innerHTML = `
      <header class="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-200">
        <!-- Top Utility Bar -->
        <div class="bg-[#000000] text-white text-xs px-4 py-1.5">
          <div class="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="inline-block w-2 h-2 rounded-full bg-[#FFCC00]"></span>
              <span class="font-medium text-neutral-200">
                Ahmedabad, India • <strong class="text-[#FFCC00]">Marketing. Mindset. Mastery.</strong>
              </span>
            </div>
          </div>
        </div>

        <!-- Main Header Row -->
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between">
          <a
            href="/"
            class="inline-flex items-center justify-center rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#FFCC00]"
            aria-label="ThinkWithM Home"
            title="ThinkWithM"
          >
            ${logoMarkup('compactIcon', 'md')}
          </a>

          <!-- Desktop Navigation -->
          <nav class="hidden lg:flex items-center gap-1" aria-label="Primary Navigation">
            <a href="/" class="${navClass(activePage === 'home')}">Home</a>
            <a href="${PATH_PREFIX}about.html" class="${navClass(activePage === 'about')}">About &amp; Founder</a>

            <!-- Offerings Dropdown -->
            <div class="relative" id="twm-offerings-wrap">
              <button
                type="button"
                id="twm-offerings-btn"
                class="${navClass(isOffering)} inline-flex items-center gap-1.5"
                aria-expanded="false"
                aria-haspopup="true"
              >
                <span>Offerings</span>
                <i data-lucide="chevron-down" class="w-4 h-4"></i>
              </button>
              <div
                id="twm-offerings-menu"
                class="hidden absolute left-0 top-full pt-2 w-[620px] max-w-[92vw] z-50"
              >
                <div class="rounded-2xl bg-white border-2 border-[#000000] shadow-2xl p-3 grid grid-cols-2 gap-3">
                  <div class="space-y-1">
                    <div class="px-3 pt-1 pb-0.5 text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">Core Offerings</div>
                    <a href="${PATH_PREFIX}consulting.html" class="w-full text-left p-2.5 rounded-xl hover:bg-[#F7F7F7] transition flex items-start gap-3">
                      <span class="p-2 rounded-lg bg-[#000000] text-[#FFCC00] shrink-0">
                        <i data-lucide="compass" class="w-4 h-4"></i>
                      </span>
                      <div>
                        <div class="text-sm font-extrabold text-[#000000]">Business Growth &amp; Consulting</div>
                        <div class="text-xs text-neutral-600">Turn business chaos into structured growth</div>
                      </div>
                    </a>
                    <a href="${PATH_PREFIX}services.html" class="w-full text-left p-2.5 rounded-xl hover:bg-[#F7F7F7] transition flex items-start gap-3">
                      <span class="p-2 rounded-lg bg-[#F7F7F7] text-[#000000] border border-neutral-300 shrink-0">
                        <i data-lucide="trending-up" class="w-4 h-4"></i>
                      </span>
                      <div>
                        <div class="text-sm font-extrabold text-[#000000]">Digital Marketing Services</div>
                        <div class="text-xs text-neutral-600">Strategy-led SEO, PPC, Social &amp; Analytics</div>
                      </div>
                    </a>
                    <a href="${PATH_PREFIX}course.html" class="w-full text-left p-2.5 rounded-xl hover:bg-[#F7F7F7] transition flex items-start gap-3">
                      <span class="p-2 rounded-lg bg-[#FFCC00] text-[#000000] shrink-0">
                        <i data-lucide="graduation-cap" class="w-4 h-4"></i>
                      </span>
                      <div>
                        <div class="text-sm font-extrabold text-[#000000]">Digital Marketing Training</div>
                        <div class="text-xs text-neutral-600">Live projects &amp; mentorship for career mastery</div>
                      </div>
                    </a>
                    <a href="${PATH_PREFIX}corporate.html" class="w-full text-left p-2.5 rounded-xl hover:bg-[#F7F7F7] transition flex items-start gap-3">
                      <span class="p-2 rounded-lg bg-[#F7F7F7] text-[#000000] border border-neutral-300 shrink-0">
                        <i data-lucide="users" class="w-4 h-4"></i>
                      </span>
                      <div>
                        <div class="text-sm font-extrabold text-[#000000]">Corporate Training</div>
                        <div class="text-xs text-neutral-600">Customised workshops for teams &amp; institutions</div>
                      </div>
                    </a>
                  </div>
                  <div class="space-y-1 border-l border-neutral-200 pl-3">
                    <div class="px-3 pt-1 pb-0.5 text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">Development &amp; AI</div>
                    <a href="${PATH_PREFIX}shopify-website-development.html" class="w-full text-left p-2.5 rounded-xl hover:bg-[#F7F7F7] transition flex items-start gap-3">
                      <span class="p-2 rounded-lg bg-[#000000] text-[#FFCC00] shrink-0">
                        <i data-lucide="shopping-bag" class="w-4 h-4"></i>
                      </span>
                      <div>
                        <div class="text-sm font-extrabold text-[#000000]">Shopify Web Development</div>
                        <div class="text-xs text-neutral-600">High-converting online stores built to scale</div>
                      </div>
                    </a>
                    <a href="${PATH_PREFIX}wordpress-website-development.html" class="w-full text-left p-2.5 rounded-xl hover:bg-[#F7F7F7] transition flex items-start gap-3">
                      <span class="p-2 rounded-lg bg-[#F7F7F7] text-[#000000] border border-neutral-300 shrink-0">
                        <i data-lucide="globe" class="w-4 h-4"></i>
                      </span>
                      <div>
                        <div class="text-sm font-extrabold text-[#000000]">WordPress Web Development</div>
                        <div class="text-xs text-neutral-600">Fast, secure &amp; SEO-ready business websites</div>
                      </div>
                    </a>
                    <a href="${PATH_PREFIX}ai-website-development.html" class="w-full text-left p-2.5 rounded-xl hover:bg-[#F7F7F7] transition flex items-start gap-3">
                      <span class="p-2 rounded-lg bg-[#FFCC00] text-[#000000] shrink-0">
                        <i data-lucide="bot" class="w-4 h-4"></i>
                      </span>
                      <div>
                        <div class="text-sm font-extrabold text-[#000000]">AI Web Development</div>
                        <div class="text-xs text-neutral-600">Smart, automated web experiences &amp; assistants</div>
                      </div>
                    </a>
                    <a href="${PATH_PREFIX}ai-seo.html" class="w-full text-left p-2.5 rounded-xl hover:bg-[#F7F7F7] transition flex items-start gap-3">
                      <span class="p-2 rounded-lg bg-[#F7F7F7] text-[#000000] border border-neutral-300 shrink-0">
                        <i data-lucide="sparkles" class="w-4 h-4"></i>
                      </span>
                      <div>
                        <div class="text-sm font-extrabold text-[#000000]">AI SEO</div>
                        <div class="text-xs text-neutral-600">Visibility across Google, ChatGPT &amp; AI Overviews</div>
                      </div>
                    </a>
                  </div>
                </div>
              </div>
            </div>

            <a href="${PATH_PREFIX}insights.html" class="${navClass(activePage === 'insights')}">Knowledge Hub</a>
            <a href="${PATH_PREFIX}contact.html" class="${navClass(activePage === 'contact')}">Contact</a>
          </nav>

          <!-- Clean Action-Focused CTAs -->
          <div class="hidden lg:flex items-center gap-2">
            <a
              href="${PATH_PREFIX}free-seo-audit.html"
              class="px-4 py-2.5 rounded-xl bg-[#000000] text-[#FFCC00] font-extrabold text-sm hover:opacity-90 transition shadow-sm whitespace-nowrap"
            >
              Free SEO Audit
            </a>
            <a
              href="${PATH_PREFIX}contact.html?journey=consulting"
              class="px-4 py-2.5 rounded-xl bg-[#FFCC00] text-[#000000] font-extrabold text-sm hover:brightness-95 transition shadow-sm whitespace-nowrap"
            >
              Book Consultation
            </a>
          </div>

          <!-- Mobile CTA + Drawer Toggle -->
          <div class="lg:hidden flex items-center gap-2 shrink-0">
            <a
              href="${PATH_PREFIX}contact.html?journey=consulting"
              class="px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-[#FFCC00] text-[#000000] font-extrabold text-xs sm:text-sm hover:brightness-95 transition shadow-sm whitespace-nowrap"
            >
              Book Consultation
            </a>
            <button
              type="button"
              id="twm-mobile-toggle"
              class="inline-flex items-center justify-center p-2.5 rounded-xl border border-neutral-300 text-[#000000] hover:border-[#000000] transition shrink-0"
              aria-label="Open navigation menu"
              aria-expanded="false"
              aria-controls="twm-mobile-drawer"
            >
              <i data-lucide="menu" class="w-5 h-5"></i>
            </button>
          </div>
        </div>
      </header>

      <!-- Mobile Drawer Backdrop (outside sticky header so z-index & fixed work everywhere) -->
      <div
        id="twm-mobile-backdrop"
        class="hidden lg:hidden fixed inset-0 bg-black/55 backdrop-blur-xs z-50"
        aria-hidden="true"
      ></div>

      <!-- Mobile Slide-Over Drawer (matches Desktop Menu structure + Offerings Accordion + CTA) -->
      <aside
        id="twm-mobile-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Mobile Navigation"
        class="hidden lg:hidden fixed top-0 right-0 bottom-0 w-[88vw] max-w-[340px] bg-white z-50 shadow-2xl border-l-2 border-[#000000] flex flex-col"
      >
        <div class="flex items-center justify-between px-4 py-3 border-b border-neutral-200 shrink-0">
          <a href="/" class="inline-flex items-center gap-2.5" aria-label="ThinkWithM Home">
            ${logoMarkup('compactIcon', 'sm')}
            <span class="font-display font-extrabold text-sm text-[#000000]">ThinkWithM</span>
          </a>
          <button
            type="button"
            id="twm-mobile-close"
            class="inline-flex items-center justify-center p-2 rounded-xl border border-neutral-300 text-[#000000] hover:bg-[#F7F7F7] transition"
            aria-label="Close navigation menu"
          >
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>

        <nav class="flex-1 overflow-y-auto px-4 py-4 space-y-1.5" aria-label="Mobile Primary Navigation">
          <a href="/" class="${mobileNavClass(activePage === 'home')}">Home</a>
          <a href="${PATH_PREFIX}about.html" class="${mobileNavClass(activePage === 'about')}">About &amp; Founder</a>

          <!-- Offerings Expandable Accordion (mirrors Desktop Dropdown) -->
          <div>
            <button
              type="button"
              id="twm-mobile-offerings-btn"
              aria-expanded="${isOffering ? 'true' : 'false'}"
              aria-controls="twm-mobile-offerings-panel"
              class="w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-bold transition ${
                isOffering ? 'bg-[#000000] text-[#FFCC00]' : 'text-[#000000] hover:bg-[#F7F7F7]'
              }"
            >
              <span>Offerings</span>
              <i data-lucide="chevron-down" id="twm-mobile-offerings-chevron" class="w-4 h-4 transition-transform ${isOffering ? 'rotate-180' : ''}"></i>
            </button>
            <div id="twm-mobile-offerings-panel" class="${isOffering ? '' : 'hidden'} mt-1.5 pl-2 space-y-1">
              <a href="${PATH_PREFIX}consulting.html" class="flex items-start gap-3 p-2.5 rounded-xl transition ${activePage === 'consulting' ? 'bg-[#FFCC00]/25' : 'hover:bg-[#F7F7F7]'}">
                <span class="p-2 rounded-lg bg-[#000000] text-[#FFCC00] shrink-0"><i data-lucide="compass" class="w-4 h-4"></i></span>
                <div>
                  <div class="text-xs font-extrabold text-[#000000]">Business Growth &amp; Consulting</div>
                  <div class="text-[11px] text-neutral-600 leading-snug">Turn business chaos into structured growth</div>
                </div>
              </a>
              <a href="${PATH_PREFIX}services.html" class="flex items-start gap-3 p-2.5 rounded-xl transition ${activePage === 'services' ? 'bg-[#FFCC00]/25' : 'hover:bg-[#F7F7F7]'}">
                <span class="p-2 rounded-lg bg-[#F7F7F7] text-[#000000] border border-neutral-300 shrink-0"><i data-lucide="trending-up" class="w-4 h-4"></i></span>
                <div>
                  <div class="text-xs font-extrabold text-[#000000]">Digital Marketing Services</div>
                  <div class="text-[11px] text-neutral-600 leading-snug">Strategy-led SEO, PPC, Social &amp; Analytics</div>
                </div>
              </a>
              <a href="${PATH_PREFIX}course.html" class="flex items-start gap-3 p-2.5 rounded-xl transition ${activePage === 'course' ? 'bg-[#FFCC00]/25' : 'hover:bg-[#F7F7F7]'}">
                <span class="p-2 rounded-lg bg-[#FFCC00] text-[#000000] shrink-0"><i data-lucide="graduation-cap" class="w-4 h-4"></i></span>
                <div>
                  <div class="text-xs font-extrabold text-[#000000]">Digital Marketing Training</div>
                  <div class="text-[11px] text-neutral-600 leading-snug">Live projects &amp; mentorship for career mastery</div>
                </div>
              </a>
              <a href="${PATH_PREFIX}corporate.html" class="flex items-start gap-3 p-2.5 rounded-xl transition ${activePage === 'corporate' ? 'bg-[#FFCC00]/25' : 'hover:bg-[#F7F7F7]'}">
                <span class="p-2 rounded-lg bg-[#F7F7F7] text-[#000000] border border-neutral-300 shrink-0"><i data-lucide="users" class="w-4 h-4"></i></span>
                <div>
                  <div class="text-xs font-extrabold text-[#000000]">Corporate Training</div>
                  <div class="text-[11px] text-neutral-600 leading-snug">Customised workshops for teams &amp; institutions</div>
                </div>
              </a>
              <div class="px-2.5 pt-2.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-neutral-500">Development &amp; AI</div>
              <a href="${PATH_PREFIX}shopify-website-development.html" class="flex items-start gap-3 p-2.5 rounded-xl transition ${activePage === 'shopify' ? 'bg-[#FFCC00]/25' : 'hover:bg-[#F7F7F7]'}">
                <span class="p-2 rounded-lg bg-[#000000] text-[#FFCC00] shrink-0"><i data-lucide="shopping-bag" class="w-4 h-4"></i></span>
                <div>
                  <div class="text-xs font-extrabold text-[#000000]">Shopify Web Development</div>
                  <div class="text-[11px] text-neutral-600 leading-snug">High-converting online stores built to scale</div>
                </div>
              </a>
              <a href="${PATH_PREFIX}wordpress-website-development.html" class="flex items-start gap-3 p-2.5 rounded-xl transition ${activePage === 'wordpress' ? 'bg-[#FFCC00]/25' : 'hover:bg-[#F7F7F7]'}">
                <span class="p-2 rounded-lg bg-[#F7F7F7] text-[#000000] border border-neutral-300 shrink-0"><i data-lucide="globe" class="w-4 h-4"></i></span>
                <div>
                  <div class="text-xs font-extrabold text-[#000000]">WordPress Web Development</div>
                  <div class="text-[11px] text-neutral-600 leading-snug">Fast, secure &amp; SEO-ready business websites</div>
                </div>
              </a>
              <a href="${PATH_PREFIX}ai-website-development.html" class="flex items-start gap-3 p-2.5 rounded-xl transition ${activePage === 'ai-website' ? 'bg-[#FFCC00]/25' : 'hover:bg-[#F7F7F7]'}">
                <span class="p-2 rounded-lg bg-[#FFCC00] text-[#000000] shrink-0"><i data-lucide="bot" class="w-4 h-4"></i></span>
                <div>
                  <div class="text-xs font-extrabold text-[#000000]">AI Web Development</div>
                  <div class="text-[11px] text-neutral-600 leading-snug">Smart, automated web experiences &amp; assistants</div>
                </div>
              </a>
              <a href="${PATH_PREFIX}ai-seo.html" class="flex items-start gap-3 p-2.5 rounded-xl transition ${activePage === 'ai-seo' ? 'bg-[#FFCC00]/25' : 'hover:bg-[#F7F7F7]'}">
                <span class="p-2 rounded-lg bg-[#F7F7F7] text-[#000000] border border-neutral-300 shrink-0"><i data-lucide="sparkles" class="w-4 h-4"></i></span>
                <div>
                  <div class="text-xs font-extrabold text-[#000000]">AI SEO</div>
                  <div class="text-[11px] text-neutral-600 leading-snug">Visibility across Google, ChatGPT &amp; AI Overviews</div>
                </div>
              </a>
            </div>
          </div>

          <a href="${PATH_PREFIX}insights.html" class="${mobileNavClass(activePage === 'insights')}">Knowledge Hub</a>
          <a href="${PATH_PREFIX}contact.html" class="${mobileNavClass(activePage === 'contact')}">Contact</a>
        </nav>

        <div class="p-4 border-t border-neutral-200 bg-[#F7F7F7] shrink-0 space-y-2">
          <a
            href="${PATH_PREFIX}free-seo-audit.html"
            class="block w-full text-center px-5 py-3 rounded-xl bg-[#000000] text-[#FFCC00] font-extrabold text-sm hover:opacity-90 transition shadow-sm"
          >
            Free SEO Audit
          </a>
          <a
            href="${PATH_PREFIX}contact.html?journey=consulting"
            class="block w-full text-center px-5 py-3 rounded-xl bg-[#FFCC00] text-[#000000] font-extrabold text-sm hover:brightness-95 transition shadow-sm"
          >
            Book Consultation
          </a>
        </div>
      </aside>
      ${
        activePage !== 'home'
          ? `<div class="bg-[#F7F7F7] border-b border-neutral-200 px-4 sm:px-6 lg:px-8 py-3">
              <div class="max-w-7xl mx-auto flex items-center gap-2 text-xs font-semibold text-neutral-600">
                <a href="/" class="hover:text-[#000000] underline">Home</a>
                <i data-lucide="chevron-right" class="w-3.5 h-3.5"></i>
                <span class="text-[#000000] font-bold">${escapeHtml(DATA.PAGE_LABELS[activePage] || '')}</span>
              </div>
            </div>`
          : ''
      }
    `;

    // Bind Offerings Dropdown (hover with bridge + grace delay + click + outside click + Escape)
    const wrap = document.getElementById('twm-offerings-wrap');
    const btn = document.getElementById('twm-offerings-btn');
    const menu = document.getElementById('twm-offerings-menu');
    let closeTimer = null;
    const clearCloseTimer = () => {
      if (closeTimer) {
        clearTimeout(closeTimer);
        closeTimer = null;
      }
    };
    const setDropdown = (open) => {
      clearCloseTimer();
      if (!menu || !btn) return;
      menu.classList.toggle('hidden', !open);
      btn.setAttribute('aria-expanded', String(open));
    };
    const scheduleClose = () => {
      clearCloseTimer();
      closeTimer = window.setTimeout(() => setDropdown(false), 180);
    };
    wrap?.addEventListener('mouseenter', () => setDropdown(true));
    wrap?.addEventListener('mouseleave', scheduleClose);
    menu?.addEventListener('mouseenter', () => setDropdown(true));
    menu?.addEventListener('mouseleave', scheduleClose);
    btn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = !menu.classList.contains('hidden');
      setDropdown(!isOpen);
    });
    document.addEventListener('click', (e) => {
      if (wrap && !wrap.contains(e.target)) setDropdown(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') setDropdown(false);
    });

    // Bind Mobile Slide-Over Drawer (scroll lock + backdrop + Escape + link tap + resize)
    const mobileBtn = document.getElementById('twm-mobile-toggle');
    const mobileCloseBtn = document.getElementById('twm-mobile-close');
    const mobileBackdrop = document.getElementById('twm-mobile-backdrop');
    const drawer = document.getElementById('twm-mobile-drawer');
    const mobileOfferingsBtn = document.getElementById('twm-mobile-offerings-btn');
    const mobileOfferingsPanel = document.getElementById('twm-mobile-offerings-panel');
    const mobileOfferingsChevron = document.getElementById('twm-mobile-offerings-chevron');

    let mobileOpen = false;
    let savedScrollY = 0;
    const setMobileDrawer = (open) => {
      const nextOpen = Boolean(open);
      if (!drawer || !mobileBackdrop || !mobileBtn || nextOpen === mobileOpen) return;
      mobileOpen = nextOpen;
      drawer.classList.toggle('hidden', !mobileOpen);
      mobileBackdrop.classList.toggle('hidden', !mobileOpen);
      if (mobileOpen) {
        savedScrollY = window.scrollY || window.pageYOffset || 0;
        document.documentElement.classList.add('mobile-menu-open');
        document.body.classList.add('mobile-menu-open');
        document.body.style.position = 'fixed';
        document.body.style.top = `-${savedScrollY}px`;
        document.body.style.left = '0';
        document.body.style.right = '0';
        document.body.style.width = '100%';
      } else {
        document.documentElement.classList.remove('mobile-menu-open');
        document.body.classList.remove('mobile-menu-open');
        document.body.style.position = '';
        document.body.style.top = '';
        document.body.style.left = '';
        document.body.style.right = '';
        document.body.style.width = '';
        const prevBehavior = document.documentElement.style.scrollBehavior;
        document.documentElement.style.scrollBehavior = 'auto';
        window.scrollTo(0, savedScrollY);
        document.documentElement.style.scrollBehavior = prevBehavior;
      }
      mobileBtn.setAttribute('aria-expanded', String(mobileOpen));
      mobileBtn.setAttribute('aria-label', mobileOpen ? 'Close navigation menu' : 'Open navigation menu');
      mobileBtn.innerHTML = mobileOpen
        ? '<i data-lucide="x" class="w-5 h-5"></i>'
        : '<i data-lucide="menu" class="w-5 h-5"></i>';
      refreshIcons(mobileBtn);
    };

    mobileBackdrop?.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
    mobileBackdrop?.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

    mobileBtn?.addEventListener('click', () => setMobileDrawer(!mobileOpen));
    mobileCloseBtn?.addEventListener('click', () => setMobileDrawer(false));
    mobileBackdrop?.addEventListener('click', () => setMobileDrawer(false));
    drawer?.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setMobileDrawer(false));
    });
    mobileOfferingsBtn?.addEventListener('click', () => {
      const willExpand = mobileOfferingsPanel.classList.contains('hidden');
      mobileOfferingsPanel.classList.toggle('hidden', !willExpand);
      mobileOfferingsBtn.setAttribute('aria-expanded', String(willExpand));
      mobileOfferingsChevron?.classList.toggle('rotate-180', willExpand);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && mobileOpen) setMobileDrawer(false);
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth >= 1024 && mobileOpen) setMobileDrawer(false);
    });
  }

  // --------------------------------------------------------------------------
  // Footer
  // --------------------------------------------------------------------------
  function renderFooter() {
    const footerMount = document.getElementById('twm-footer');
    if (!footerMount) return;
    const year = new Date().getFullYear();

    footerMount.innerHTML = `
      <footer class="bg-[#000000] text-white border-t border-neutral-800">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-32 sm:pb-28 lg:pb-24">
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
            <div class="lg:col-span-3 space-y-4">
              ${logoMarkup('darkBg', 'md')}
              <p class="text-sm text-neutral-400 leading-relaxed max-w-sm">
                Marketing. Mindset. Mastery. Simplifying digital marketing, empowering individuals
                with practical knowledge and helping businesses achieve sustainable growth.
              </p>
            </div>

            <div class="lg:col-span-2 space-y-3">
              <div class="text-xs font-extrabold uppercase tracking-wider text-[#FFCC00]">Offerings</div>
              <ul class="space-y-2 text-sm text-neutral-300">
                <li><a href="${PATH_PREFIX}consulting.html" class="hover:text-[#FFCC00]">Business Growth &amp; Consulting</a></li>
                <li><a href="${PATH_PREFIX}services.html" class="hover:text-[#FFCC00]">Digital Marketing Services</a></li>
                <li><a href="${PATH_PREFIX}course.html" class="hover:text-[#FFCC00]">Digital Marketing Training</a></li>
                <li><a href="${PATH_PREFIX}corporate.html" class="hover:text-[#FFCC00]">Corporate Training</a></li>
              </ul>
            </div>

            <div class="lg:col-span-2 space-y-3">
              <div class="text-xs font-extrabold uppercase tracking-wider text-[#FFCC00]">Development &amp; AI</div>
              <ul class="space-y-2 text-sm text-neutral-300">
                <li><a href="${PATH_PREFIX}shopify-website-development.html" class="hover:text-[#FFCC00]">Shopify Development</a></li>
                <li><a href="${PATH_PREFIX}wordpress-website-development.html" class="hover:text-[#FFCC00]">WordPress Development</a></li>
                <li><a href="${PATH_PREFIX}ai-website-development.html" class="hover:text-[#FFCC00]">AI Website Development</a></li>
                <li><a href="${PATH_PREFIX}ai-seo.html" class="hover:text-[#FFCC00]">AI SEO</a></li>
              </ul>
            </div>

            <div class="lg:col-span-2 space-y-3">
              <div class="text-xs font-extrabold uppercase tracking-wider text-[#FFCC00]">Explore</div>
              <ul class="space-y-2 text-sm text-neutral-300">
                <li><a href="${PATH_PREFIX}about.html" class="hover:text-[#FFCC00]">About &amp; Founder</a></li>
                <li><a href="${PATH_PREFIX}insights.html" class="hover:text-[#FFCC00]">Knowledge Hub</a></li>
                <li><a href="${PATH_PREFIX}contact.html" class="hover:text-[#FFCC00]">Contact Us</a></li>
              </ul>
            </div>

            <div class="lg:col-span-3 space-y-3">
              <div class="text-xs font-extrabold uppercase tracking-wider text-[#FFCC00]">Location &amp; Social</div>
              <p class="text-xs text-neutral-400">
                Ahmedabad, Gujarat, India • thinkwithm.com
              </p>
              <div class="pt-1 flex flex-wrap gap-2">
                <a
                  href="https://www.linkedin.com/in/mchouhan8120/"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-[#FFCC00] hover:text-[#000000] text-xs font-bold transition"
                >
                  <i data-lucide="linkedin" class="w-3.5 h-3.5"></i>
                  <span>Founder LinkedIn</span>
                </a>
                <a
                  href="https://www.instagram.com/thinkwithm"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="ThinkWithM on Instagram"
                  class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-[#FFCC00] hover:text-[#000000] text-xs font-bold transition"
                >
                  <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
                  </svg>
                  <span>Instagram</span>
                </a>
                <a
                  href="https://www.threads.com/@thinkwithm"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="ThinkWithM on Threads"
                  class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-[#FFCC00] hover:text-[#000000] text-xs font-bold transition"
                >
                  <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32L7.734 7.847c.98-1.454 2.568-2.256 4.478-2.256h.044c3.194.02 5.097 1.975 5.287 5.388.108.046.216.094.321.142 1.49.7 2.58 1.761 3.154 3.07.797 1.82.871 4.79-1.548 7.158-1.85 1.81-4.094 2.628-7.277 2.65Zm1.003-11.69c-.242 0-.487.007-.739.021-1.836.103-2.98.946-2.916 2.143.067 1.256 1.452 1.839 2.784 1.767 1.224-.065 2.818-.543 3.086-3.71a10.5 10.5 0 0 0-2.215-.221z"/>
                  </svg>
                  <span>Threads</span>
                </a>
                <a
                  href="https://x.com/thinkwith_m"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="ThinkWithM on X"
                  class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-[#FFCC00] hover:text-[#000000] text-xs font-bold transition"
                >
                  <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                  </svg>
                  <span>X</span>
                </a>
                <a
                  href="https://www.facebook.com/thinkwithm"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="ThinkWithM on Facebook"
                  class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-[#FFCC00] hover:text-[#000000] text-xs font-bold transition"
                >
                  <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                  </svg>
                  <span>Facebook</span>
                </a>
                <a
                  href="https://www.youtube.com/@thinkwith-m"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="ThinkWithM on YouTube"
                  class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-[#FFCC00] hover:text-[#000000] text-xs font-bold transition"
                >
                  <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
                  </svg>
                  <span>YouTube</span>
                </a>
              </div>
            </div>
          </div>

          <div class="mt-12 pt-6 border-t border-neutral-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-400">
            <div>
              © ${year} ThinkWithM. Founded by Mukesh Singh Chouhan. All rights reserved.
            </div>
            <div class="flex items-center gap-5">
              <a href="${PATH_PREFIX}privacy.html" class="hover:text-white">Privacy &amp; Cookies</a>
              <a href="${PATH_PREFIX}terms.html" class="hover:text-white">Terms &amp; Conditions</a>
            </div>
          </div>
        </div>
      </footer>
    `;
  }

  // --------------------------------------------------------------------------
  // Single Floating "Batti Sir's Gyaan" Helper Widget
  // --------------------------------------------------------------------------
  function renderFloatingHelper() {
    const mount = document.createElement('div');
    mount.id = 'twm-floating-helper';
    mount.className = 'fixed bottom-5 right-5 z-40 flex flex-col items-end';
    document.body.appendChild(mount);

    let isOpen = false;
    let tipIndex = 0;

    function update() {
      const tip = DATA.BATTI_GYAAN_TIPS[tipIndex];
      mount.innerHTML = `
        ${
          isOpen
            ? `<div class="mb-3 w-80 sm:w-96 rounded-3xl bg-[#000000] text-white border-2 border-[#FFCC00] shadow-2xl overflow-hidden">
                <div class="flex items-center justify-between px-4 py-3 bg-[#141414] border-b border-neutral-800">
                  <div class="flex items-center gap-2">
                    <span class="w-2.5 h-2.5 rounded-full bg-[#FFCC00]"></span>
                    <span class="text-xs font-extrabold uppercase tracking-wider text-[#FFCC00]">Batti Sir’s Gyaan</span>
                  </div>
                  <button type="button" id="twm-gyaan-close" class="text-neutral-400 hover:text-white p-1" aria-label="Close Gyaan drawer">
                    <i data-lucide="x" class="w-4 h-4"></i>
                  </button>
                </div>
                <div class="p-4 space-y-4">
                  <div class="flex items-start gap-3">
                    ${buildBattiSirMarkup({ view: 'three-quarter', framing: 'half', pose: 'idea', bulbOn: true, size: 84 })}
                    <div class="bg-white/5 border border-white/10 rounded-2xl p-3 flex-1">
                      <span class="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-[#FFCC00] text-[#000000]">
                        ${escapeHtml(tip.tag)}
                      </span>
                      <p class="text-xs text-neutral-200 mt-2 leading-relaxed">
                        “${escapeHtml(tip.quote)}”
                      </p>
                      <div class="text-[11px] font-bold text-[#FFCC00] mt-1.5">
                        — ${escapeHtml(tip.action)}
                      </div>
                    </div>
                  </div>
                  <div class="flex items-center justify-between gap-2 pt-1">
                    <button type="button" id="twm-gyaan-next" class="text-xs font-bold text-neutral-300 hover:text-[#FFCC00] inline-flex items-center gap-1">
                      <i data-lucide="lightbulb" class="w-3.5 h-3.5 text-[#FFCC00]"></i>
                      <span>Next Tip</span>
                    </button>
                    <div class="flex items-center gap-1.5">
                      <a href="${PATH_PREFIX}course.html" class="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold">Courses</a>
                      <a href="${PATH_PREFIX}consulting.html" class="px-2.5 py-1.5 rounded-lg bg-[#FFCC00] text-[#000000] text-[11px] font-extrabold">Consulting</a>
                    </div>
                  </div>
                </div>
              </div>`
            : ''
        }
        <button
          type="button"
          id="twm-gyaan-toggle"
          class="flex items-center gap-2.5 pl-3 pr-4 py-2 rounded-full bg-[#000000] text-white border-2 border-[#FFCC00] shadow-xl hover:scale-105 transition-transform"
          aria-label="Open Batti Sir's Gyaan"
          aria-expanded="${isOpen}"
        >
          <div class="w-8 h-8 rounded-full bg-[#FFCC00] text-[#000000] flex items-center justify-center">
            <i data-lucide="lightbulb" class="w-4 h-4 fill-[#000000]"></i>
          </div>
          <div class="text-left">
            <div class="text-[10px] font-bold uppercase tracking-wider text-[#FFCC00] leading-none">Batti Sir</div>
            <div class="text-xs font-extrabold leading-tight mt-0.5">${isOpen ? 'Close' : 'Daily Gyaan'}</div>
          </div>
        </button>
      `;
      refreshIcons(mount);

      mount.querySelector('#twm-gyaan-toggle')?.addEventListener('click', () => {
        isOpen = !isOpen;
        update();
      });
      mount.querySelector('#twm-gyaan-close')?.addEventListener('click', () => {
        isOpen = false;
        update();
      });
      mount.querySelector('#twm-gyaan-next')?.addEventListener('click', () => {
        tipIndex = (tipIndex + 1) % DATA.BATTI_GYAAN_TIPS.length;
        update();
      });
    }

    update();
  }

  // --------------------------------------------------------------------------
  // Reusable Multi-Journey Enquiry Form
  // --------------------------------------------------------------------------
  function initEnquiryForms() {
    const controllers = [];
    document.querySelectorAll('[data-enquiry-form]').forEach((container) => {
      const params = new URLSearchParams(window.location.search);
      const useQuery = container.getAttribute('data-use-query') === 'true';
      const defaultJourney = container.getAttribute('data-initial-journey') || 'consulting';
      const queryJourney = useQuery ? params.get('journey') : null;
      const queryNote = useQuery ? params.get('note') : null;

      let journey =
        queryJourney && DATA.JOURNEY_CONFIG[queryJourney] ? queryJourney : defaultJourney;
      let formData = {
        fullName: '',
        email: '',
        phone: '',
        organisationOrRole: '',
        goal: queryNote || '',
        honeypot: '',
      };
      let errors = {};
      let submitted = false;

      function render() {
        const cfg = DATA.JOURNEY_CONFIG[journey] || DATA.JOURNEY_CONFIG.student;
        if (submitted) {
          container.innerHTML = `
            <div class="rounded-3xl bg-[#000000] text-white p-8 md:p-10 border-2 border-[#000000] text-center space-y-5">
              <div class="w-16 h-16 rounded-2xl bg-[#FFCC00] text-[#000000] flex items-center justify-center mx-auto">
                <i data-lucide="check-circle-2" class="w-9 h-9"></i>
              </div>
              <h3 class="text-2xl md:text-3xl font-extrabold font-display">
                Thank You, ${escapeHtml(formData.fullName)}! Your Enquiry Is Received.
              </h3>
              <p class="text-neutral-300 max-w-xl mx-auto text-sm md:text-base leading-relaxed">
                We have recorded your <strong class="text-[#FFCC00]">${escapeHtml(cfg.label)}</strong>
                enquiry. Our team will review your objectives and respond promptly with clear next steps.
              </p>
              <div class="p-4 rounded-2xl bg-white/5 border border-white/10 max-w-md mx-auto text-left text-xs text-neutral-300 space-y-1">
                <div><strong class="text-white">Selected Track:</strong> ${escapeHtml(cfg.label)}</div>
                <div><strong class="text-white">Email:</strong> ${escapeHtml(formData.email)}</div>
                <div><strong class="text-white">Phone:</strong> ${escapeHtml(formData.phone)}</div>
              </div>
              <button
                type="button"
                data-form-reset
                class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FFCC00] text-[#000000] font-extrabold text-sm hover:brightness-95 transition"
              >
                Submit Another Enquiry
              </button>
            </div>
          `;
          refreshIcons(container);
          container.querySelector('[data-form-reset]')?.addEventListener('click', () => {
            submitted = false;
            formData = {
              fullName: '',
              email: '',
              phone: '',
              organisationOrRole: '',
              goal: '',
              honeypot: '',
            };
            errors = {};
            render();
          });
          return;
        }

        const tabKeys = ['consulting', 'services', 'student', 'corporate'];
        const errMarkup = (msg) =>
          msg
            ? `<p class="text-xs text-red-600 mt-1 flex items-center gap-1">
                <i data-lucide="alert-circle" class="w-3.5 h-3.5"></i> ${escapeHtml(msg)}
              </p>`
            : '';

        container.innerHTML = `
          <div class="rounded-3xl bg-white border-2 border-[#000000] shadow-xl overflow-hidden">
            <div class="grid grid-cols-2 lg:grid-cols-4 border-b-2 border-[#000000] bg-[#F7F7F7]">
              ${tabKeys
                .map((key) => {
                  const tcfg = DATA.JOURNEY_CONFIG[key];
                  const active = journey === key;
                  return `<button
                    type="button"
                    data-journey-tab="${key}"
                    class="px-4 py-4 text-left transition border-b-4 ${
                      active
                        ? 'bg-white border-[#FFCC00] text-[#000000]'
                        : 'border-transparent text-neutral-600 hover:text-[#000000] hover:bg-white/70'
                    }"
                  >
                    <div class="text-[11px] font-bold uppercase tracking-wider text-neutral-500">${escapeHtml(tcfg.badge)}</div>
                    <div class="text-sm font-extrabold mt-0.5">${escapeHtml(tcfg.label)}</div>
                  </button>`;
                })
                .join('')}
            </div>

            <form novalidate class="p-6 md:p-8 space-y-5" data-form-el>
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="inline-block px-3 py-1 rounded-full bg-[#FFCC00] text-[#000000] text-xs font-extrabold">
                  ${escapeHtml(cfg.badge)}
                </span>
                <span class="text-xs text-neutral-500 font-medium">
                  Practical guidance • Zero spam
                </span>
              </div>

              <input
                type="text"
                name="company_website_field"
                value="${escapeHtml(formData.honeypot)}"
                tabindex="-1"
                autocomplete="off"
                class="hidden"
                aria-hidden="true"
              />

              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    name="fullName"
                    value="${escapeHtml(formData.fullName)}"
                    placeholder="e.g., Aarav Patel"
                    class="w-full px-4 py-3 rounded-xl border border-neutral-300 text-sm text-[#000000] focus:outline-none focus:border-[#000000] focus:ring-2 focus:ring-[#FFCC00]"
                  />
                  ${errMarkup(errors.fullName)}
                </div>

                <div>
                  <label class="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    name="email"
                    value="${escapeHtml(formData.email)}"
                    placeholder="you@example.com"
                    class="w-full px-4 py-3 rounded-xl border border-neutral-300 text-sm text-[#000000] focus:outline-none focus:border-[#000000] focus:ring-2 focus:ring-[#FFCC00]"
                  />
                  ${errMarkup(errors.email)}
                </div>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                    Phone / WhatsApp Number *
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    value="${escapeHtml(formData.phone)}"
                    placeholder="+91 [Your Number]"
                    class="w-full px-4 py-3 rounded-xl border border-neutral-300 text-sm text-[#000000] focus:outline-none focus:border-[#000000] focus:ring-2 focus:ring-[#FFCC00]"
                  />
                  ${errMarkup(errors.phone)}
                </div>

                <div>
                  <label class="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                    Role / Organisation
                  </label>
                  <input
                    type="text"
                    name="organisationOrRole"
                    value="${escapeHtml(formData.organisationOrRole)}"
                    placeholder="${escapeHtml(cfg.rolePlaceholder)}"
                    class="w-full px-4 py-3 rounded-xl border border-neutral-300 text-sm text-[#000000] focus:outline-none focus:border-[#000000] focus:ring-2 focus:ring-[#FFCC00]"
                  />
                </div>
              </div>

              <div>
                <label class="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                  Your Objectives or Questions *
                </label>
                <textarea
                  rows="3"
                  name="goal"
                  placeholder="${escapeHtml(cfg.goalPlaceholder)}"
                  class="w-full px-4 py-3 rounded-xl border border-neutral-300 text-sm text-[#000000] focus:outline-none focus:border-[#000000] focus:ring-2 focus:ring-[#FFCC00]"
                >${escapeHtml(formData.goal)}</textarea>
                ${errMarkup(errors.goal)}
              </div>

              <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-2">
                <button
                  type="submit"
                  class="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#FFCC00] text-[#000000] font-extrabold text-sm hover:brightness-95 transition shadow-sm"
                >
                  <i data-lucide="send" class="w-4 h-4"></i>
                  <span>${escapeHtml(cfg.cta)}</span>
                </button>
                ${(() => {
                  const waMessages = {
                    consulting: 'Hello! I would like to book a Business Growth & Consulting session with ThinkWithM.',
                    services: "Hello! I am interested in ThinkWithM's Digital Marketing Services. Could you share more details?",
                    student: "Hello! I would like to know more about ThinkWithM's Digital Marketing Training course and syllabus.",
                    corporate: 'Hello! I would like to enquire about Corporate Digital Marketing Training workshops for our team.',
                  };
                  const waText = waMessages[journey] || 'Hello! I would like to connect with ThinkWithM.';
                  const waHref = `https://wa.me/918000376737?text=${encodeURIComponent(waText)}`;
                  return `<a
                  href="${waHref}"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-neutral-300 text-xs font-bold text-[#000000] hover:bg-[#F7F7F7] hover:border-[#000000] transition text-center"
                >
                  <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="#25D366" aria-hidden="true">
                    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.82 14.01c-.24.68-1.42 1.3-1.95 1.38-.5.08-1.12.11-1.81-.11-.42-.13-.96-.31-1.64-.61-2.89-1.25-4.78-4.16-4.92-4.35-.14-.19-1.17-1.56-1.17-2.98s.74-2.11 1.01-2.4c.26-.29.58-.36.77-.36.19 0 .38 0 .55.01.18.01.42-.07.65.5.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.58.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.28 2.3 1.42.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.38-.24.65-.14.26.1 1.68.79 1.97.94.29.14.48.22.55.34.07.12.07.69-.17 1.37z"/>
                  </svg>
                  <span>WhatsApp Enquiry</span>
                </a>`;
                })()}
              </div>
            </form>
          </div>
        `;
        refreshIcons(container);

        // Tab buttons
        container.querySelectorAll('[data-journey-tab]').forEach((btn) => {
          btn.addEventListener('click', () => {
            journey = btn.getAttribute('data-journey-tab');
            errors = {};
            render();
          });
        });

        // Input sync
        const formEl = container.querySelector('[data-form-el]');
        if (formEl) {
          formEl.querySelectorAll('input, textarea').forEach((field) => {
            const key = field.name === 'company_website_field' ? 'honeypot' : field.name;
            field.addEventListener('input', () => {
              formData[key] = field.value;
            });
          });

          formEl.querySelector('[data-whatsapp-fill]')?.addEventListener('click', () => {
            if (!formData.goal.trim()) {
              formData.goal = 'Hello, I would like to connect via WhatsApp.';
              const ta = formEl.querySelector('textarea[name="goal"]');
              if (ta) ta.value = formData.goal;
            }
          });

          formEl.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (formData.honeypot) return;
            const nextErrors = {};
            if (!formData.fullName.trim() || formData.fullName.trim().length < 2) {
              nextErrors.fullName = 'Please enter your full name.';
            }
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
              nextErrors.email = 'Please enter a valid email address.';
            }
            if (!formData.phone.trim() || formData.phone.replace(/\D/g, '').length < 8) {
              nextErrors.phone = 'Please enter a valid phone or WhatsApp number.';
            }
            if (!formData.goal.trim()) {
              nextErrors.goal = 'Please share a brief note about your objective.';
            }
            errors = nextErrors;
            if (Object.keys(nextErrors).length > 0) {
              render();
              return;
            }

            const submitBtn = formEl.querySelector('button[type="submit"]');
            const prevHtml = submitBtn ? submitBtn.innerHTML : '';
            if (submitBtn) {
              submitBtn.disabled = true;
              submitBtn.classList.add('opacity-70', 'cursor-not-allowed');
              submitBtn.innerHTML = '<span>Sending…</span>';
            }

            try {
              const res = await fetch('/api/enquiries', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  journey,
                  full_name: formData.fullName.trim(),
                  email: formData.email.trim(),
                  phone: formData.phone.trim(),
                  organisation_or_role: formData.organisationOrRole.trim(),
                  goal: formData.goal.trim(),
                  page_url: window.location.pathname || '/',
                  company_website_field: formData.honeypot,
                }),
              });
              const data = await res.json().catch(() => ({}));
              if (!res.ok) {
                throw new Error(data.error || 'Could not submit your enquiry right now. Please try WhatsApp or email hello@thinkwithm.com.');
              }
              submitted = true;
              render();
            } catch (err) {
              errors = { form: err.message || 'Submission failed. Please try again or reach out via WhatsApp.' };
              if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.classList.remove('opacity-70', 'cursor-not-allowed');
                submitBtn.innerHTML = prevHtml;
              }
              let errBox = formEl.querySelector('[data-form-error]');
              if (!errBox) {
                errBox = document.createElement('div');
                errBox.setAttribute('data-form-error', '');
                errBox.className = 'p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700';
                formEl.prepend(errBox);
              }
              errBox.textContent = errors.form;
            }
          });
        }
      }

      render();

      controllers.push({
        id: container.id,
        setContext(nextJourney, note) {
          if (nextJourney && DATA.JOURNEY_CONFIG[nextJourney]) journey = nextJourney;
          if (typeof note === 'string') formData.goal = note;
          submitted = false;
          errors = {};
          render();
        },
      });
    });

    window.THINKWITHM.applyEnquiryContext = function (nextJourney, note, targetId) {
      const target = targetId
        ? controllers.find((c) => c.id === targetId)
        : controllers[0];
      if (target) target.setContext(nextJourney, note);
    };
  }

  // --------------------------------------------------------------------------
  // Live Page Content Overrides (SEO, Text & Links managed in /insights/twm-admin)
  // --------------------------------------------------------------------------
  function replaceTextPreservingIcons(el, nextText) {
    if (!el) return;
    const textNodes = [];
    el.childNodes.forEach((n) => {
      if (n.nodeType === 3 && n.textContent.trim().length > 0) textNodes.push(n);
    });
    if (el.children.length === 0) {
      el.textContent = nextText;
      return;
    }
    if (textNodes.length === 1) {
      textNodes[0].textContent = ` ${nextText} `;
      return;
    }
    const span = Array.from(el.children).find(
      (c) => c.tagName === 'SPAN' && c.children.length === 0 && c.textContent.trim().length > 0
    );
    if (span) {
      span.textContent = nextText;
      return;
    }
    // Preserve icon children (i, svg) and replace remaining text
    const icons = Array.from(el.children).filter(
      (c) => c.tagName === 'I' || c.tagName === 'SVG' || c.tagName === 'svg'
    );
    if (icons.length > 0) {
      const hadLeading = el.firstElementChild === icons[0];
      el.textContent = '';
      if (hadLeading) {
        icons.forEach((ic) => el.appendChild(ic));
        el.appendChild(document.createTextNode(' ' + nextText));
      } else {
        el.appendChild(document.createTextNode(nextText + ' '));
        icons.forEach((ic) => el.appendChild(ic));
      }
      return;
    }
    el.textContent = nextText;
  }

  function applyPageContentPayload(page) {
    if (!page || typeof page !== 'object') return;
    if (page.seo_title) {
      document.title = String(page.seo_title);
    }
    if (page.seo_description) {
      let meta = document.querySelector('meta[name="description"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'description');
        document.head.appendChild(meta);
      }
      meta.setAttribute('content', String(page.seo_description));
    }
    if (page.robots) {
      let rMeta = document.querySelector('meta[name="robots"]');
      if (!rMeta) {
        rMeta = document.createElement('meta');
        rMeta.setAttribute('name', 'robots');
        document.head.appendChild(rMeta);
      }
      rMeta.setAttribute('content', String(page.robots));
    }
    if (page.canonical_url) {
      const safeCanon = /^(javascript|vbscript|data):/i.test(String(page.canonical_url).trim())
        ? ''
        : String(page.canonical_url).trim();
      if (safeCanon) {
        let link = document.querySelector('link[rel="canonical"]');
        if (!link) {
          link = document.createElement('link');
          link.setAttribute('rel', 'canonical');
          document.head.appendChild(link);
        }
        link.setAttribute('href', safeCanon);
      }
    }
    if (page.schema_json && String(page.schema_json).trim()) {
      try {
        const parsed = JSON.parse(String(page.schema_json));
        let sc = document.getElementById('twm-page-schema');
        if (!sc) {
          sc = document.createElement('script');
          sc.type = 'application/ld+json';
          sc.id = 'twm-page-schema';
          document.head.appendChild(sc);
        }
        sc.textContent = JSON.stringify(parsed);
      } catch {}
    }
    const blocks = Array.isArray(page.blocks) ? page.blocks : [];
    for (const b of blocks) {
      if (!b || !b.selector) continue;
      let el = null;
      try {
        el = document.querySelector(b.selector);
      } catch {
        continue;
      }
      if (!el) continue;
      if (b.hidden === true) {
        el.remove();
        continue;
      }
      if (b.type === 'link') {
        const textCleared = typeof b.text === 'string' && b.text.trim() === '';
        const hrefCleared = typeof b.href === 'string' && b.href.trim() === '';
        if (textCleared && hrefCleared) {
          el.remove();
          continue;
        }
        if (textCleared && b.href === undefined) {
          el.remove();
          continue;
        }
        if (typeof b.href === 'string') {
          const trimmedHref = b.href.trim();
          if (trimmedHref) {
            const safeHref = /^(javascript|vbscript|data):/i.test(trimmedHref) ? '#' : trimmedHref;
            el.setAttribute('href', safeHref);
          } else {
            el.removeAttribute('href');
          }
        }
        if (typeof b.text === 'string') {
          const trimmedText = b.text.trim();
          if (trimmedText) {
            replaceTextPreservingIcons(el, trimmedText);
          } else {
            el.remove();
          }
        }
      } else if (typeof b.value === 'string') {
        const trimmedVal = b.value.trim();
        if (!trimmedVal) {
          el.remove();
        } else {
          replaceTextPreservingIcons(el, trimmedVal);
        }
      }
    }
  }

  function applyPageContentOverrides(activePage) {
    const allowed = new Set([
      'home', 'about', 'services', 'shopify', 'wordpress', 'ai-website', 'ai-seo',
      'consulting', 'course', 'corporate', 'insights', 'contact', 'privacy', 'terms', 'seo-audit',
    ]);
    if (!allowed.has(activePage) && !String(activePage).startsWith('custom-')) return;
    // Do not apply Insights listing overrides onto individual blog article pages
    if (document.getElementById('twm-article-root')) return;

    const cacheKey = `twm_page_override_${activePage}`;
    const bypass = window.location.search.includes('preview_page=1');
    if (!bypass) {
      try {
        const raw = sessionStorage.getItem(cacheKey);
        if (raw) {
          const cached = JSON.parse(raw);
          if (cached && Date.now() - cached.ts < 30000) {
            if (cached.page) applyPageContentPayload(cached.page);
            return;
          }
        }
      } catch {}
    }

    fetch(`/api/pages/${encodeURIComponent(activePage)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const page = data && data.page ? data.page : null;
        try {
          sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), page }));
        } catch {}
        if (page) applyPageContentPayload(page);
      })
      .catch(() => {});
  }

  function checkClientRedirect() {
    if (window.location.search.includes('no_redirect=1')) return;
    const norm = (raw) => {
      let p = String(raw || '/').split('?')[0].split('#')[0].trim();
      if (!p.startsWith('/')) p = `/${p}`;
      p = p.replace(/\/+/g, '/');
      if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
      return p.toLowerCase();
    };
    const here = norm(window.location.pathname);
    if (!here || here === '/' || here.startsWith('/insights/twm-admin')) return;

    const applyRules = (rules) => {
      if (!Array.isArray(rules)) return false;
      const match = rules.find((r) => norm(r.from_path) === here && r.to_url);
      if (match) {
        const target = String(match.to_url).trim();
        if (target && !/^(javascript|vbscript|data):/i.test(target) && norm(target) !== here) {
          window.location.replace(target);
          return true;
        }
      }
      return false;
    };

    try {
      const raw = sessionStorage.getItem('twm_redirects_cache');
      if (raw) {
        const cached = JSON.parse(raw);
        if (cached && Date.now() - cached.ts < 60000) {
          applyRules(cached.redirects);
          return;
        }
      }
    } catch {}

    fetch('/api/redirects/public')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const redirects = data && Array.isArray(data.redirects) ? data.redirects : [];
        try {
          sessionStorage.setItem('twm_redirects_cache', JSON.stringify({ ts: Date.now(), redirects }));
        } catch {}
        applyRules(redirects);
      })
      .catch(() => {});
  }

  // Expose helper API
  window.THINKWITHM = {
    escapeHtml,
    refreshIcons,
    isReducedMotion: () => reducedMotion,
    buildBattiSirMarkup,
    applyEnquiryContext: () => {},
  };

  document.addEventListener('DOMContentLoaded', () => {
    checkClientRedirect();
    const activePage = document.body.getAttribute('data-page') || 'home';
    document.body.classList.toggle('reduced-motion', reducedMotion);
    renderHeader(activePage);
    renderFooter();
    hydrateBattiCharacters(document);
    initEnquiryForms();
    renderFloatingHelper();
    refreshIcons(document);
    applyPageContentOverrides(activePage);
  });
})();
