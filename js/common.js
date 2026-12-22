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

    const isOffering = ['course', 'consulting', 'corporate', 'services'].includes(activePage);
    const navClass = (isActive) =>
      `px-3.5 py-2 rounded-xl text-sm font-bold transition ${
        isActive ? 'bg-[#000000] text-[#FFCC00]' : 'text-neutral-800 hover:bg-[#F7F7F7]'
      }`;

    const mobileItems = [
      { id: 'home', label: 'Home' },
      { id: 'about', label: 'About & Founder' },
      { id: 'consulting', label: '01. Business Growth & Consulting' },
      { id: 'services', label: '02. Digital Marketing Services' },
      { id: 'course', label: '03. Digital Marketing Training' },
      { id: 'corporate', label: '04. Corporate Training' },
      { id: 'insights', label: 'Knowledge Hub & Gyaan' },
      { id: 'contact', label: 'Contact & Enquiries' },
    ];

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
            href="${PATH_PREFIX}index.html"
            class="inline-flex items-center justify-center rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#FFCC00]"
            aria-label="ThinkWithM Home"
            title="ThinkWithM"
          >
            ${logoMarkup('compactIcon', 'md')}
          </a>

          <!-- Desktop Navigation -->
          <nav class="hidden lg:flex items-center gap-1" aria-label="Primary Navigation">
            <a href="${PATH_PREFIX}index.html" class="${navClass(activePage === 'home')}">Home</a>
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
                class="hidden absolute left-0 top-full pt-2 w-80 z-50"
              >
                <div class="rounded-2xl bg-white border-2 border-[#000000] shadow-2xl p-2 space-y-1">
                <a href="${PATH_PREFIX}consulting.html" class="w-full text-left p-3 rounded-xl hover:bg-[#F7F7F7] transition flex items-start gap-3">
                  <span class="p-2 rounded-lg bg-[#000000] text-[#FFCC00] shrink-0">
                    <i data-lucide="compass" class="w-4 h-4"></i>
                  </span>
                  <div>
                    <div class="text-sm font-extrabold text-[#000000]">Business Growth &amp; Consulting</div>
                    <div class="text-xs text-neutral-600">Turn business chaos into structured growth</div>
                  </div>
                </a>
                <a href="${PATH_PREFIX}services.html" class="w-full text-left p-3 rounded-xl hover:bg-[#F7F7F7] transition flex items-start gap-3">
                  <span class="p-2 rounded-lg bg-[#F7F7F7] text-[#000000] border border-neutral-300 shrink-0">
                    <i data-lucide="trending-up" class="w-4 h-4"></i>
                  </span>
                  <div>
                    <div class="text-sm font-extrabold text-[#000000]">Digital Marketing Services</div>
                    <div class="text-xs text-neutral-600">Strategy-led SEO, PPC, Social &amp; Analytics</div>
                  </div>
                </a>
                <a href="${PATH_PREFIX}course.html" class="w-full text-left p-3 rounded-xl hover:bg-[#F7F7F7] transition flex items-start gap-3">
                  <span class="p-2 rounded-lg bg-[#FFCC00] text-[#000000] shrink-0">
                    <i data-lucide="graduation-cap" class="w-4 h-4"></i>
                  </span>
                  <div>
                    <div class="text-sm font-extrabold text-[#000000]">Digital Marketing Training</div>
                    <div class="text-xs text-neutral-600">Live projects &amp; mentorship for career mastery</div>
                  </div>
                </a>
                <a href="${PATH_PREFIX}corporate.html" class="w-full text-left p-3 rounded-xl hover:bg-[#F7F7F7] transition flex items-start gap-3">
                  <span class="p-2 rounded-lg bg-[#F7F7F7] text-[#000000] border border-neutral-300 shrink-0">
                    <i data-lucide="users" class="w-4 h-4"></i>
                  </span>
                  <div>
                    <div class="text-sm font-extrabold text-[#000000]">Corporate Training</div>
                    <div class="text-xs text-neutral-600">Customised workshops for teams &amp; institutions</div>
                  </div>
                </a>
                </div>
              </div>
            </div>

            <a href="${PATH_PREFIX}insights.html" class="${navClass(activePage === 'insights')}">Knowledge Hub</a>
            <a href="${PATH_PREFIX}contact.html" class="${navClass(activePage === 'contact')}">Contact</a>
          </nav>

          <!-- Clean Action-Focused CTA -->
          <div class="hidden lg:flex items-center">
            <a
              href="${PATH_PREFIX}contact.html?journey=consulting"
              class="px-5 py-2.5 rounded-xl bg-[#FFCC00] text-[#000000] font-extrabold text-sm hover:brightness-95 transition shadow-sm"
            >
              Book Consultation
            </a>
          </div>

          <!-- Mobile Drawer Toggle -->
          <button
            type="button"
            id="twm-mobile-toggle"
            class="lg:hidden p-2.5 rounded-xl border border-neutral-300 text-[#000000]"
            aria-label="Toggle navigation menu"
            aria-expanded="false"
          >
            <i data-lucide="menu" class="w-5 h-5" id="twm-mobile-icon-open"></i>
            <i data-lucide="x" class="w-5 h-5 hidden" id="twm-mobile-icon-close"></i>
          </button>
        </div>

        <!-- Mobile Drawer -->
        <div id="twm-mobile-drawer" class="hidden lg:hidden bg-white border-t border-neutral-200 px-4 py-5 space-y-2 shadow-xl">
          ${mobileItems
            .map((item) => {
              const href = DATA.PAGE_FILES[item.id];
              const active = activePage === item.id;
              return `<a href="${PATH_PREFIX}${href}" class="block w-full text-left px-4 py-3 rounded-xl text-sm font-bold ${
                active ? 'bg-[#000000] text-[#FFCC00]' : 'text-[#000000] hover:bg-[#F7F7F7]'
              }">${escapeHtml(item.label)}</a>`;
            })
            .join('')}
        </div>
      </header>
      ${
        activePage !== 'home'
          ? `<div class="bg-[#F7F7F7] border-b border-neutral-200 px-4 sm:px-6 lg:px-8 py-3">
              <div class="max-w-7xl mx-auto flex items-center gap-2 text-xs font-semibold text-neutral-600">
                <a href="${PATH_PREFIX}index.html" class="hover:text-[#000000] underline">Home</a>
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

    // Bind Mobile Drawer
    const mobileBtn = document.getElementById('twm-mobile-toggle');
    const drawer = document.getElementById('twm-mobile-drawer');
    const iconOpen = document.getElementById('twm-mobile-icon-open');
    const iconClose = document.getElementById('twm-mobile-icon-close');
    mobileBtn?.addEventListener('click', () => {
      const willOpen = drawer.classList.contains('hidden');
      drawer.classList.toggle('hidden', !willOpen);
      mobileBtn.setAttribute('aria-expanded', String(willOpen));
      iconOpen.classList.toggle('hidden', willOpen);
      iconClose.classList.toggle('hidden', !willOpen);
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
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-24">
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
            <div class="lg:col-span-4 space-y-4">
              ${logoMarkup('darkBg', 'md')}
              <p class="text-sm text-neutral-400 leading-relaxed max-w-sm">
                Marketing. Mindset. Mastery. Simplifying digital marketing, empowering individuals
                with practical knowledge and helping businesses achieve sustainable growth.
              </p>
            </div>

            <div class="lg:col-span-3 space-y-3">
              <div class="text-xs font-extrabold uppercase tracking-wider text-[#FFCC00]">Offerings</div>
              <ul class="space-y-2 text-sm text-neutral-300">
                <li><a href="${PATH_PREFIX}consulting.html" class="hover:text-[#FFCC00]">Business Growth &amp; Consulting</a></li>
                <li><a href="${PATH_PREFIX}services.html" class="hover:text-[#FFCC00]">Digital Marketing Services</a></li>
                <li><a href="${PATH_PREFIX}course.html" class="hover:text-[#FFCC00]">Digital Marketing Training</a></li>
                <li><a href="${PATH_PREFIX}corporate.html" class="hover:text-[#FFCC00]">Corporate Training</a></li>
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
                  class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-[#FFCC00] hover:text-[#000000] text-xs font-bold transition"
                >
                  <i data-lucide="linkedin" class="w-3.5 h-3.5"></i>
                  <span>Founder LinkedIn</span>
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
                <button
                  type="button"
                  data-whatsapp-fill
                  class="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-neutral-300 text-xs font-bold text-[#000000] hover:bg-[#F7F7F7] transition"
                >
                  <i data-lucide="message-square" class="w-4 h-4 text-[#000000]"></i>
                  <span>WhatsApp Enquiry ([Add Official Number])</span>
                </button>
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

          formEl.addEventListener('submit', (e) => {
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
            submitted = true;
            render();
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

  // Expose helper API
  window.THINKWITHM = {
    escapeHtml,
    refreshIcons,
    isReducedMotion: () => reducedMotion,
    buildBattiSirMarkup,
    applyEnquiryContext: () => {},
  };

  document.addEventListener('DOMContentLoaded', () => {
    const activePage = document.body.getAttribute('data-page') || 'home';
    document.body.classList.toggle('reduced-motion', reducedMotion);
    renderHeader(activePage);
    renderFooter();
    hydrateBattiCharacters(document);
    initEnquiryForms();
    renderFloatingHelper();
    refreshIcons(document);
  });
})();
