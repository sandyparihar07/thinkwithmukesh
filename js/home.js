/**
 * ThinkWithM — Home Page Interactions (index.html)
 * Includes: Batti Hero Actor, 30s Interactive Walkthrough Stage,
 * Dual Direction Switcher (Grow/Learn), Animated Counters,
 * Strategic Frameworks Switcher, and FAQ Accordion.
 */
document.addEventListener('DOMContentLoaded', () => {
  const DATA = window.THINKWITHM_DATA;
  const TWM = window.THINKWITHM;

  // --------------------------------------------------------------------------
  // 1. Batti Sir Hero Actor
  // --------------------------------------------------------------------------
  const heroRoot = document.getElementById('twm-hero-actor');
  if (heroRoot) {
    let bulbOn = false;
    let pose = TWM.isReducedMotion() ? 'point' : 'waveA';
    let speaking = false;
    let timers = [];

    const greetingAudio = new Audio('assets/batti-hero-greeting.mp3');
    const responseAudio = new Audio('assets/batti-hero-success.mp3');
    greetingAudio.preload = 'auto';
    responseAudio.preload = 'auto';

    // Preload all 5 hero keyframes
    Object.values(DATA.HERO_POSES).forEach((src) => {
      const img = new Image();
      img.src = src;
    });

    greetingAudio.addEventListener('ended', () => {
      speaking = false;
      syncHeroUI();
    });
    greetingAudio.addEventListener('error', () => {
      speaking = false;
      syncHeroUI();
    });
    responseAudio.addEventListener('ended', () => {
      speaking = false;
      syncHeroUI();
    });
    responseAudio.addEventListener('error', () => {
      speaking = false;
      syncHeroUI();
    });

    heroRoot.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="px-3 py-1 rounded-full bg-[#000000] text-[#FFCC00] text-xs font-extrabold">
          Meet Batti Sir
        </span>
        <button
          type="button"
          id="hero-hear-btn"
          class="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-neutral-300 hover:border-[#000000] text-[#000000] text-xs font-bold transition"
          title="Hear Batti Sir’s greeting"
          aria-label="Hear Batti Sir’s greeting"
        >
          <i data-lucide="volume-2" class="w-4 h-4" id="hero-voice-icon"></i>
          <span>Hear Batti Sir</span>
        </button>
      </div>

      <div class="relative my-3 h-[292px] sm:h-[302px] flex items-end justify-center overflow-hidden">
        <div
          id="hero-glow"
          aria-hidden="true"
          class="absolute inset-0 pointer-events-none batti-transition"
          style="background:radial-gradient(ellipse at 54% 47%, rgba(255,204,0,.28), rgba(255,204,0,.06) 45%, transparent 73%);opacity:.15;transition:opacity .4s ease"
        ></div>

        <div id="hero-pose-stage" class="relative h-full w-[78%] max-w-[255px]" role="img" aria-label="">
          ${Object.entries(DATA.HERO_POSES)
            .map(
              ([key, src]) => `
            <img
              data-hero-pose="${key}"
              src="${src}"
              alt=""
              draggable="false"
              class="absolute inset-0 w-full h-full object-contain object-bottom pointer-events-none batti-transition"
              style="opacity:0;transition:opacity 85ms ease"
            />`
            )
            .join('')}
        </div>

        <span
          id="hero-hello-badge"
          aria-hidden="true"
          class="hidden absolute top-[10%] left-[3%] sm:left-[8%] rounded-full bg-white border border-neutral-200 px-3 py-1 text-sm font-extrabold shadow-sm"
        >Hello!</span>

        <button
          type="button"
          id="hero-bulb-btn"
          aria-label="Tap the bulb to switch it on"
          aria-pressed="false"
          class="absolute top-5 right-[3%] sm:right-[6%] z-10 flex flex-col items-center gap-1.5 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
        >
          <span
            id="hero-bulb-circle"
            class="w-[58px] h-[58px] rounded-full border-2 flex items-center justify-center transition bg-white border-neutral-300 hover:border-[#FFCC00] shadow-sm"
          >
            <i data-lucide="lightbulb" id="hero-bulb-icon" class="w-9 h-9 text-neutral-500" stroke-width="1.6"></i>
          </span>
          <span id="hero-bulb-label" class="text-xs text-neutral-700 font-bold">Tap the bulb</span>
        </button>
      </div>

      <div class="rounded-2xl bg-[#000000] text-white p-4 space-y-2">
        <div class="text-xs font-extrabold uppercase tracking-wider text-[#FFCC00]">
          “Socho Mat, Batti Jalao!”
        </div>
        <p id="hero-quote" class="text-sm sm:text-base font-extrabold">
          “${DATA.HERO_INVITATION}”
        </p>
        <p id="hero-subcopy" class="text-xs sm:text-sm text-neutral-200 leading-relaxed">
          Tap the bulb to switch on a brighter idea! Watch the 30-second interactive walkthrough below to see how we help businesses and learners grow.
        </p>
        <div class="pt-1">
          <a
            href="#batti-explainer"
            id="hero-watch-link"
            class="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FFCC00] hover:underline"
          >
            <i data-lucide="play" class="w-3.5 h-3.5 fill-[#FFCC00]"></i>
            <span>Watch 30s Interactive Walkthrough</span>
          </a>
        </div>
      </div>
    `;
    TWM.refreshIcons(heroRoot);

    const clearGreeting = () => {
      timers.forEach(clearTimeout);
      timers = [];
    };

    const stopVoice = () => {
      [greetingAudio, responseAudio].forEach((a) => {
        a.pause();
        try {
          a.currentTime = 0;
        } catch {}
      });
      speaking = false;
    };

    const playVoice = (audio) => {
      stopVoice();
      audio.volume = 0.9;
      speaking = true;
      syncHeroUI();
      audio.play().catch(() => {
        speaking = false;
        syncHeroUI();
      });
    };

    const syncHeroUI = () => {
      const reduced = TWM.isReducedMotion();
      const greeting = !bulbOn && (pose === 'waveA' || pose === 'waveB');
      const activePose = bulbOn ? 'celebrate' : pose;

      const poseLabel = bulbOn
        ? 'Batti Sir smiles and gives a thumbs-up as the bulb lights up'
        : greeting
          ? 'Batti Sir waves hello with his right hand'
          : activePose === 'waist'
            ? 'Batti Sir rests his right hand on his waist and turns towards the bulb'
            : 'Batti Sir points at the bulb with his left hand and invites you to tap it';

      const stage = heroRoot.querySelector('#hero-pose-stage');
      if (stage) {
        stage.setAttribute('aria-label', poseLabel);
        stage.className = `relative h-full w-[78%] max-w-[255px] ${
          reduced
            ? ''
            : bulbOn
              ? speaking
                ? 'batti-hero-speaking'
                : 'batti-hero-celebrating'
              : activePose === 'point'
                ? 'batti-hero-inviting'
                : ''
        }`;
      }

      heroRoot.querySelectorAll('[data-hero-pose]').forEach((img) => {
        img.style.opacity = img.getAttribute('data-hero-pose') === activePose ? '1' : '0';
      });

      const glow = heroRoot.querySelector('#hero-glow');
      if (glow) glow.style.opacity = bulbOn ? '1' : '0.15';

      const hello = heroRoot.querySelector('#hero-hello-badge');
      if (hello) hello.classList.toggle('hidden', !greeting);

      const hearBtn = heroRoot.querySelector('#hero-hear-btn');
      const hearTitle = bulbOn ? 'Replay Batti Sir’s celebration' : 'Hear Batti Sir’s greeting';
      if (hearBtn) {
        hearBtn.title = hearTitle;
        hearBtn.setAttribute('aria-label', hearTitle);
      }

      const voiceIcon = heroRoot.querySelector('#hero-voice-icon');
      if (voiceIcon) voiceIcon.classList.toggle('text-[#B48200]', speaking);

      const bulbBtn = heroRoot.querySelector('#hero-bulb-btn');
      if (bulbBtn) {
        bulbBtn.setAttribute('aria-pressed', String(bulbOn));
        bulbBtn.setAttribute(
          'aria-label',
          bulbOn ? 'Turn Batti Sir’s lightbulb off' : 'Tap the bulb to switch it on'
        );
      }

      const bulbCircle = heroRoot.querySelector('#hero-bulb-circle');
      if (bulbCircle) {
        bulbCircle.className = `w-[58px] h-[58px] rounded-full border-2 flex items-center justify-center transition ${
          bulbOn
            ? 'bg-[#FFF6CD] border-[#FFCC00] shadow-[0_0_26px_rgba(255,204,0,.7)]'
            : 'bg-white border-neutral-300 hover:border-[#FFCC00] shadow-sm'
        } ${!reduced && !bulbOn && activePose === 'point' ? 'batti-bulb-invite' : ''}`;
      }

      const bulbIcon = heroRoot.querySelector('#hero-bulb-icon');
      if (bulbIcon) {
        bulbIcon.setAttribute('class', `w-9 h-9 ${bulbOn ? 'fill-[#FFCC00] text-[#161616]' : 'text-neutral-500'}`);
      }

      const bulbLabel = heroRoot.querySelector('#hero-bulb-label');
      if (bulbLabel) bulbLabel.textContent = bulbOn ? 'Idea unlocked!' : 'Tap the bulb';

      const quote = heroRoot.querySelector('#hero-quote');
      if (quote) quote.textContent = `“${bulbOn ? DATA.HERO_SUCCESS : DATA.HERO_INVITATION}”`;

      const subcopy = heroRoot.querySelector('#hero-subcopy');
      if (subcopy) {
        subcopy.textContent = `${
          bulbOn ? 'Light on, confusion gone!' : 'Tap the bulb to switch on a brighter idea!'
        } Watch the 30-second interactive walkthrough below to see how we help businesses and learners grow.`;
      }
    };

    const runGreeting = () => {
      clearGreeting();
      if (TWM.isReducedMotion()) {
        pose = 'point';
        syncHeroUI();
        return;
      }
      pose = 'waveA';
      syncHeroUI();
      const cues = [
        [280, 'waveB'],
        [560, 'waveA'],
        [840, 'waveB'],
        [1120, 'waveA'],
        [1450, 'waist'],
        [2100, 'point'],
      ];
      timers = cues.map(([time, frame]) =>
        window.setTimeout(() => {
          pose = frame;
          syncHeroUI();
        }, time)
      );
    };

    heroRoot.querySelector('#hero-hear-btn')?.addEventListener('click', () => {
      if (!bulbOn) {
        runGreeting();
        playVoice(greetingAudio);
      } else {
        playVoice(responseAudio);
      }
    });

    heroRoot.querySelector('#hero-bulb-btn')?.addEventListener('click', () => {
      bulbOn = !bulbOn;
      clearGreeting();
      stopVoice();
      pose = bulbOn ? 'celebrate' : 'point';
      syncHeroUI();
      if (bulbOn) playVoice(responseAudio);
    });

    heroRoot.querySelector('#hero-watch-link')?.addEventListener('click', () => {
      clearGreeting();
      pose = bulbOn ? 'celebrate' : 'point';
      stopVoice();
      syncHeroUI();
      // Dispatch synchronously while still in a trusted click gesture so audio can start
      window.dispatchEvent(new Event('thinkwithm:watch-walkthrough'));
    });

    window.addEventListener('thinkwithm:motion-change', () => {
      if (TWM.isReducedMotion()) {
        clearGreeting();
        pose = bulbOn ? 'celebrate' : 'point';
      }
      syncHeroUI();
    });

    runGreeting();
  }

  // --------------------------------------------------------------------------
  // 2. Batti Sir 30-Second Interactive Explainer Stage
  // --------------------------------------------------------------------------
  const stageRoot = document.getElementById('twm-explainer-stage');
  if (stageRoot) {
    const TOTAL_DURATION = 30;
    let isPlaying = false;
    let currentTime = 1.5;
    let showCaptions = true;
    let soundCue = true;
    let musicFailed = false;
    let playbackRate = 1;
    let selectedSkillPin = 'SEO';
    let lastSceneId = null;
    let tickInterval = null;
    let musicFallbackUsed = false;
    let musicAttempt = 0;

    const musicAudio = new Audio('assets/thinkwithm-walkthrough-music.mp3');
    musicAudio.preload = 'auto';
    musicAudio.addEventListener('playing', () => {
      musicFailed = false;
      updateControls();
    });

    // Preload all 12 walkthrough keyframes
    DATA.EXPLAINER_ACTOR_POSES.forEach(({ first, second }) => {
      [first, second].forEach((src) => {
        const img = new Image();
        img.src = src;
      });
    });

    const easeCue = (value) => {
      const t = Math.max(0, Math.min(1, value));
      return t * t * (3 - 2 * t);
    };

    const getActiveScene = () =>
      DATA.EXPLAINER_SCENES.find((s) => currentTime >= s.start && currentTime < s.end) ||
      DATA.EXPLAINER_SCENES[DATA.EXPLAINER_SCENES.length - 1];

    stageRoot.innerHTML = `
      <div class="rounded-3xl bg-[#000000] text-white border-2 border-[#000000] shadow-2xl overflow-hidden">
        <!-- Top Studio Bar -->
        <div class="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-[#141414] border-b border-neutral-800">
          <div class="flex items-center gap-2.5">
            <span class="inline-flex h-2.5 w-2.5 rounded-full bg-[#FFCC00]"></span>
            <span class="text-xs font-bold uppercase tracking-wider text-neutral-200">
              Interactive Service Walkthrough • Batti Sir
            </span>
          </div>
          <div class="flex items-center gap-2">
            <span id="stage-badge" class="text-xs font-mono font-bold text-[#000000] bg-[#FFCC00] px-3 py-0.5 rounded-full"></span>
          </div>
        </div>

        <!-- Main Animated Viewport -->
        <div class="relative px-6 py-8 md:px-10 md:py-10 bg-gradient-to-br from-[#0D0D0D] via-[#1A1A1A] to-[#000000] min-h-[390px] flex flex-col justify-between">
          <div
            class="absolute inset-0 opacity-15 pointer-events-none"
            style="background-image:radial-gradient(#FFCC00 1.2px, transparent 1.2px);background-size:26px 26px"
          ></div>

          <div class="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <!-- Left: Batti Sir Actor -->
            <div class="lg:col-span-5 flex flex-col items-center justify-center">
              <div class="relative flex items-center justify-center w-full min-h-[300px]">
                <div
                  id="stage-actor-root"
                  class="relative w-full max-w-[340px] h-[300px] sm:h-[315px] flex items-end justify-center select-none"
                  role="img"
                  aria-label=""
                >
                  <div
                    id="stage-actor-glow"
                    aria-hidden="true"
                    class="absolute inset-0 rounded-full pointer-events-none"
                    style="background:radial-gradient(ellipse at 50% 52%, rgba(255,204,0,0.25) 0%, rgba(255,204,0,0.08) 38%, transparent 72%);opacity:0.74"
                  ></div>
                  <div
                    id="stage-actor-transform"
                    class="relative h-full w-full"
                    style="transform-origin:50% 92%;mask-image:linear-gradient(to bottom, black 0%, black 94%, transparent 100%);-webkit-mask-image:linear-gradient(to bottom, black 0%, black 94%, transparent 100%)"
                    aria-hidden="true"
                  >
                    <img
                      id="stage-actor-img-a"
                      src=""
                      class="absolute inset-0 w-full h-full object-contain object-bottom pointer-events-none"
                      style="filter:drop-shadow(0 9px 16px rgba(0,0,0,0.32))"
                      alt=""
                      draggable="false"
                    />
                    <img
                      id="stage-actor-img-b"
                      src=""
                      class="absolute inset-0 w-full h-full object-contain object-bottom pointer-events-none"
                      style="filter:drop-shadow(0 9px 16px rgba(0,0,0,0.32))"
                      alt=""
                      draggable="false"
                    />
                  </div>
                  <div
                    id="stage-actor-bulb"
                    aria-hidden="true"
                    class="hidden absolute top-[5%] right-[6%] h-11 w-11 rounded-full flex items-center justify-center pointer-events-none"
                    style="background:radial-gradient(circle, rgba(255,204,0,0.2), transparent 72%)"
                  >
                    <i data-lucide="lightbulb" class="w-8 h-8 text-[#FFCC00] drop-shadow-[0_0_8px_rgba(255,204,0,0.65)] fill-[#FFCC00] stroke-[#1A1A1A]" stroke-width="1.3"></i>
                  </div>
                </div>
              </div>
            </div>

            <!-- Right: Scene Content -->
            <div class="lg:col-span-7 space-y-5">
              <h3 id="stage-headline" class="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-white leading-tight font-display"></h3>
              <div id="stage-scene-body"></div>
              <div id="stage-caption" class="px-4 py-2.5 rounded-xl bg-black/80 border border-neutral-800 text-sm text-[#FFCC00] font-medium" aria-live="polite"></div>
            </div>
          </div>
        </div>

        <!-- Timeline Scrubber & Studio Controls -->
        <div class="px-5 py-4 bg-[#121212] border-t border-neutral-800 space-y-3">
          <div class="flex items-center gap-3">
            <span id="stage-time-label" class="text-xs font-mono text-neutral-400 w-11">00:01</span>
            <input
              type="range"
              id="stage-scrubber"
              min="0"
              max="30"
              step="0.1"
              value="1.5"
              aria-label="Interactive explainer timeline"
              class="w-full h-2 bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-[#FFCC00]"
            />
            <span class="text-xs font-mono text-neutral-400 w-11 text-right">00:30</span>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-2">
              <button
                type="button"
                id="stage-play-btn"
                class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FFCC00] text-[#000000] font-extrabold text-xs sm:text-sm hover:brightness-95 transition"
              >
                <i data-lucide="play" class="w-4 h-4"></i>
                <span>Play Walkthrough</span>
              </button>
              <button
                type="button"
                id="stage-restart-btn"
                class="p-2 rounded-xl bg-neutral-800 text-neutral-200 hover:text-[#FFCC00] transition"
                title="Restart walkthrough"
                aria-label="Restart walkthrough"
              >
                <i data-lucide="rotate-ccw" class="w-4 h-4"></i>
              </button>
              <button
                type="button"
                id="stage-rate-btn"
                class="px-2.5 py-2 rounded-xl bg-neutral-800 text-xs font-mono font-bold text-neutral-200 hover:text-[#FFCC00] transition"
                title="Toggle playback speed"
              >
                1x
              </button>
              <button
                type="button"
                id="stage-cc-btn"
                class="p-2 rounded-xl border transition bg-neutral-800 border-[#FFCC00]/60 text-[#FFCC00]"
                title="Toggle closed captions"
                aria-label="Toggle closed captions"
              >
                <i data-lucide="subtitles" class="w-4 h-4"></i>
              </button>
              <button
                type="button"
                id="stage-sound-btn"
                class="p-2 rounded-xl border transition bg-neutral-800 border-[#FFCC00]/60 text-[#FFCC00]"
                title="Mute background music"
                aria-label="Mute background music"
                aria-pressed="true"
              >
                <i data-lucide="volume-2" class="w-4 h-4"></i>
              </button>
            </div>

            <div id="stage-chapters" class="flex flex-wrap items-center gap-1.5">
              ${DATA.EXPLAINER_SCENES.map(
                (s) => `
                <button
                  type="button"
                  data-scene-jump="${s.id}"
                  class="px-2.5 py-1 rounded-lg text-xs font-bold transition bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
                >${TWM.escapeHtml(s.chapter)}</button>`
              ).join('')}
            </div>
          </div>
        </div>
      </div>
    `;
    TWM.refreshIcons(stageRoot);

    const syncMusic = (time, playing, enabled = soundCue, rate = playbackRate) => {
      const attempt = ++musicAttempt;
      musicAudio.volume = 0.76;
      musicAudio.muted = false;
      musicAudio.playbackRate = rate;
      if (Number.isFinite(time)) {
        try {
          musicAudio.currentTime = Math.min(time, TOTAL_DURATION);
        } catch {}
      }
      if (playing && enabled) {
        musicFailed = false;
        musicAudio.play().catch(async (error) => {
          if (attempt !== musicAttempt || error.name === 'AbortError') return;
          if (
            error.name !== 'NotAllowedError' &&
            !musicFallbackUsed &&
            window.WALKTHROUGH_MUSIC_FALLBACK
          ) {
            musicFallbackUsed = true;
            try {
              musicAudio.src = window.WALKTHROUGH_MUSIC_FALLBACK;
              musicAudio.load();
              musicAudio.currentTime = Math.min(time || 0, TOTAL_DURATION);
              await musicAudio.play();
              if (attempt === musicAttempt) {
                musicFailed = false;
                updateControls();
              }
              return;
            } catch (fallbackError) {
              if (attempt !== musicAttempt || fallbackError.name === 'AbortError') return;
            }
          }
          if (attempt === musicAttempt) {
            musicFailed = true;
            updateControls();
          }
        });
      } else {
        musicAudio.pause();
      }
    };

    const renderSceneBody = (scene) => {
      const bodyEl = stageRoot.querySelector('#stage-scene-body');
      if (!bodyEl) return;

      if (scene.id === 0) {
        bodyEl.innerHTML = `
          <div class="space-y-4">
            <p class="text-sm sm:text-base text-neutral-300 leading-relaxed">
              Whether you are scaling an established business or building your digital marketing
              skills, Batti Sir breaks complex strategy into practical steps.
            </p>
            <div class="grid grid-cols-3 gap-2.5">
              ${[
                { num: '01', label: 'Growth Consulting' },
                { num: '02', label: 'Marketing Services' },
                { num: '03', label: 'Practical Training & Workshops' },
              ]
                .map(
                  (item) => `
                <div class="p-3 rounded-xl bg-white/5 border border-white/10 text-center">
                  <div class="text-xs font-extrabold text-[#FFCC00]">${item.num}</div>
                  <div class="text-xs font-bold text-white mt-0.5">${TWM.escapeHtml(item.label)}</div>
                </div>`
                )
                .join('')}
            </div>
          </div>
        `;
      } else if (scene.id === 1) {
        bodyEl.innerHTML = `
          <div class="space-y-3">
            <div class="flex flex-wrap gap-2">
              ${Object.keys(DATA.INTERACTIVE_SKILL_PINS)
                .map((skill) => {
                  const active = selectedSkillPin === skill;
                  return `<button
                    type="button"
                    data-skill-pin="${TWM.escapeHtml(skill)}"
                    class="px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition ${
                      active
                        ? 'bg-[#FFCC00] text-[#000000]'
                        : 'bg-white/10 text-white hover:bg-white/20'
                    }"
                  >${TWM.escapeHtml(skill)}</button>`;
                })
                .join('')}
            </div>
            <div class="p-4 rounded-2xl bg-white/10 border border-[#FFCC00]/40 text-sm text-neutral-100">
              <span class="text-xs font-extrabold uppercase text-[#FFCC00] block mb-1">
                ${TWM.escapeHtml(selectedSkillPin)} Module Focus:
              </span>
              ${TWM.escapeHtml(DATA.INTERACTIVE_SKILL_PINS[selectedSkillPin])}
            </div>
          </div>
        `;
        bodyEl.querySelectorAll('[data-skill-pin]').forEach((btn) => {
          btn.addEventListener('click', () => {
            selectedSkillPin = btn.getAttribute('data-skill-pin');
            setPlaying(false);
            renderSceneBody(getActiveScene());
          });
        });
      } else if (scene.id === 2) {
        bodyEl.innerHTML = `
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="p-4 rounded-2xl bg-white/5 border border-white/10">
              <div class="text-xs font-bold uppercase text-neutral-400">Before</div>
              <div class="text-sm font-bold text-white mt-1">
                Scattered ads, unclear tracking &amp; wasted budget
              </div>
            </div>
            <div class="p-4 rounded-2xl bg-[#FFCC00] text-[#000000]">
              <div class="text-xs font-extrabold uppercase">After Strategy Audit</div>
              <div class="text-sm font-extrabold mt-1">
                Clear funnel, GA4 attribution &amp; qualified inbound leads
              </div>
            </div>
          </div>
        `;
      } else if (scene.id === 5) {
        bodyEl.innerHTML = `
          <div class="space-y-3">
            <div class="grid grid-cols-2 gap-3">
              ${[
                { label: 'SEO & Content', icon: 'search' },
                { label: 'Google Ads & PPC', icon: 'target' },
                { label: 'Social Media', icon: 'message-square' },
                { label: 'Lead Generation & CRO', icon: 'trending-up' },
              ]
                .map(
                  (item) => `
                <div class="p-3 rounded-xl bg-white/10 border border-white/15 flex items-center gap-2">
                  <i data-lucide="${item.icon}" class="w-4 h-4 text-[#FFCC00] shrink-0"></i>
                  <span class="text-xs sm:text-sm font-bold">${TWM.escapeHtml(item.label)}</span>
                </div>`
                )
                .join('')}
            </div>
            <p class="text-sm text-neutral-300 leading-relaxed">
              Strategy-led execution to turn the right traffic into qualified leads, conversions and sustainable growth.
            </p>
          </div>
        `;
      } else if (scene.id === 3) {
        bodyEl.innerHTML = `
          <div class="p-4 rounded-2xl bg-white/10 border border-white/15 space-y-2">
            <div class="text-xs font-extrabold uppercase text-[#FFCC00]">
              For Organisations &amp; Marketing Teams
            </div>
            <p class="text-sm text-neutral-200 leading-relaxed">
              Customised SEO, Performance Marketing &amp; AI productivity workshops to build
              stronger in-house marketing capabilities.
            </p>
          </div>
        `;
      } else if (scene.id === 4) {
        bodyEl.innerHTML = `
          <div class="flex flex-wrap items-center gap-3 pt-1">
            <a href="consulting.html" class="px-5 py-3 rounded-xl bg-[#FFCC00] text-[#000000] font-extrabold text-sm hover:brightness-95 transition">
              Book Strategy Consultation
            </a>
            <a href="services.html" class="px-5 py-3 rounded-xl bg-white text-[#000000] font-extrabold text-sm hover:bg-neutral-100 transition">
              Explore Marketing Services
            </a>
            <a href="course.html" class="px-4 py-3 text-[#FFCC00] font-extrabold text-sm hover:underline">
              Explore Training
            </a>
          </div>
        `;
      }
      TWM.refreshIcons(bodyEl);
    };

    const updateControls = () => {
      const playBtn = stageRoot.querySelector('#stage-play-btn');
      if (playBtn) {
        playBtn.innerHTML = isPlaying
          ? '<i data-lucide="pause" class="w-4 h-4"></i><span>Pause</span>'
          : '<i data-lucide="play" class="w-4 h-4"></i><span>Play Walkthrough</span>';
        TWM.refreshIcons(playBtn);
      }

      const rateBtn = stageRoot.querySelector('#stage-rate-btn');
      if (rateBtn) rateBtn.textContent = `${playbackRate}x`;

      const ccBtn = stageRoot.querySelector('#stage-cc-btn');
      if (ccBtn) {
        ccBtn.className = `p-2 rounded-xl border transition ${
          showCaptions
            ? 'bg-neutral-800 border-[#FFCC00]/60 text-[#FFCC00]'
            : 'bg-neutral-900 border-neutral-800 text-neutral-400'
        }`;
      }

      const soundBtn = stageRoot.querySelector('#stage-sound-btn');
      if (soundBtn) {
        const activeSound = soundCue && !musicFailed;
        const label = musicFailed
          ? 'Retry background music'
          : soundCue
            ? 'Mute background music'
            : 'Unmute background music';
        soundBtn.className = `p-2 rounded-xl border transition ${
          activeSound
            ? 'bg-neutral-800 border-[#FFCC00]/60 text-[#FFCC00]'
            : 'bg-neutral-900 border-neutral-800 text-neutral-400'
        }`;
        soundBtn.title = label;
        soundBtn.setAttribute('aria-label', label);
        soundBtn.setAttribute('aria-pressed', String(activeSound));
        soundBtn.innerHTML = activeSound
          ? '<i data-lucide="volume-2" class="w-4 h-4"></i>'
          : '<i data-lucide="volume-x" class="w-4 h-4"></i>';
        TWM.refreshIcons(soundBtn);
      }

      const captionEl = stageRoot.querySelector('#stage-caption');
      if (captionEl) captionEl.classList.toggle('hidden', !showCaptions);
    };

    const renderFrame = () => {
      const scene = getActiveScene();
      const actor = DATA.EXPLAINER_ACTOR_POSES[scene.id];
      const reduced = TWM.isReducedMotion();
      const elapsed = Math.max(0, Math.min(scene.end - scene.start, currentTime - scene.start));
      const progress = elapsed / (scene.end - scene.start);

      const showAlternate = reduced
        ? 0
        : easeCue((progress - 0.3) / 0.055) * (1 - easeCue((progress - 0.76) / 0.055));
      const swing = reduced ? 0 : Math.sin(elapsed * Math.PI * 0.72);
      const bow = actor.motion === 'bow' ? 5.5 * showAlternate : 0;
      const lift = actor.motion === 'celebrate' ? -3 * showAlternate : 0;
      const tilt = actor.motion === 'bow' ? -0.6 * showAlternate : swing * 0.7;
      const glow = reduced ? 0.72 : 0.74 + Math.sin(elapsed * 2.2) * 0.1;

      const actorRoot = stageRoot.querySelector('#stage-actor-root');
      if (actorRoot) actorRoot.setAttribute('aria-label', actor.label);

      const glowEl = stageRoot.querySelector('#stage-actor-glow');
      if (glowEl) glowEl.style.opacity = String(glow);

      const transformEl = stageRoot.querySelector('#stage-actor-transform');
      if (transformEl) {
        transformEl.style.transform = `translateY(${bow + lift + swing * 1.4}px) rotate(${tilt}deg)`;
      }

      const imgA = stageRoot.querySelector('#stage-actor-img-a');
      const imgB = stageRoot.querySelector('#stage-actor-img-b');
      if (imgA && imgA.getAttribute('src') !== actor.first) imgA.setAttribute('src', actor.first);
      if (imgB && imgB.getAttribute('src') !== actor.second) imgB.setAttribute('src', actor.second);
      if (imgA) imgA.style.opacity = String(1 - showAlternate);
      if (imgB) imgB.style.opacity = String(showAlternate);

      const bulb = stageRoot.querySelector('#stage-actor-bulb');
      if (bulb) {
        const showBulb = scene.id === 0 || scene.id === 4;
        bulb.classList.toggle('hidden', !showBulb);
        if (showBulb) {
          bulb.style.transform = `translateY(${reduced ? 0 : Math.sin(elapsed * 1.8) * 2.8}px) scale(${
            1 + (reduced ? 0 : 0.035 * Math.sin(elapsed * 3))
          })`;
        }
      }

      const scrubber = stageRoot.querySelector('#stage-scrubber');
      if (scrubber) scrubber.value = String(currentTime);
      const timeLabel = stageRoot.querySelector('#stage-time-label');
      if (timeLabel) timeLabel.textContent = `00:${Math.floor(currentTime).toString().padStart(2, '0')}`;

      if (lastSceneId !== scene.id) {
        lastSceneId = scene.id;
        const badge = stageRoot.querySelector('#stage-badge');
        if (badge) badge.textContent = scene.badge;
        const headline = stageRoot.querySelector('#stage-headline');
        if (headline) headline.textContent = scene.headline;
        const caption = stageRoot.querySelector('#stage-caption');
        if (caption) caption.textContent = scene.caption;
        renderSceneBody(scene);

        stageRoot.querySelectorAll('[data-scene-jump]').forEach((btn) => {
          const isCurrent = Number(btn.getAttribute('data-scene-jump')) === scene.id;
          btn.className = `px-2.5 py-1 rounded-lg text-xs font-bold transition ${
            isCurrent
              ? 'bg-[#FFCC00] text-[#000000]'
              : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
          }`;
        });
      }
    };

    const setPlaying = (next) => {
      isPlaying = Boolean(next);
      if (tickInterval) {
        clearInterval(tickInterval);
        tickInterval = null;
      }
      if (!isPlaying) {
        musicAttempt += 1;
        musicAudio.pause();
      } else {
        let previous = performance.now();
        tickInterval = window.setInterval(() => {
          const now = performance.now();
          const delta = ((now - previous) / 1000) * playbackRate;
          previous = now;
          currentTime = Math.min(TOTAL_DURATION, currentTime + delta);
          if (currentTime >= TOTAL_DURATION) {
            setPlaying(false);
          } else if (
            soundCue &&
            !musicAudio.paused &&
            Math.abs(musicAudio.currentTime - currentTime) > 0.4
          ) {
            try {
              musicAudio.currentTime = currentTime;
            } catch {}
          }
          renderFrame();
        }, 80);
      }
      updateControls();
    };

    // Bind Controls
    stageRoot.querySelector('#stage-play-btn')?.addEventListener('click', () => {
      const next = !isPlaying;
      const time = currentTime >= TOTAL_DURATION ? 0 : currentTime;
      if (time !== currentTime) {
        currentTime = time;
        renderFrame();
      }
      syncMusic(time, next);
      setPlaying(next);
    });

    stageRoot.querySelector('#stage-restart-btn')?.addEventListener('click', () => {
      currentTime = 0;
      renderFrame();
      syncMusic(0, true);
      setPlaying(true);
    });

    stageRoot.querySelector('#stage-rate-btn')?.addEventListener('click', () => {
      playbackRate = playbackRate === 1 ? 1.25 : 1;
      musicAudio.playbackRate = playbackRate;
      updateControls();
    });

    stageRoot.querySelector('#stage-cc-btn')?.addEventListener('click', () => {
      showCaptions = !showCaptions;
      updateControls();
    });

    stageRoot.querySelector('#stage-sound-btn')?.addEventListener('click', () => {
      soundCue = musicFailed ? true : !soundCue;
      musicFailed = false;
      syncMusic(currentTime >= TOTAL_DURATION ? 0 : currentTime, isPlaying, soundCue);
      updateControls();
    });

    stageRoot.querySelector('#stage-scrubber')?.addEventListener('input', (e) => {
      currentTime = parseFloat(e.target.value);
      syncMusic(currentTime, isPlaying);
      renderFrame();
    });

    stageRoot.querySelectorAll('[data-scene-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sceneId = Number(btn.getAttribute('data-scene-jump'));
        const scene = DATA.EXPLAINER_SCENES.find((s) => s.id === sceneId);
        if (!scene) return;
        currentTime = scene.start + 0.2;
        renderFrame();
        syncMusic(currentTime, true);
        setPlaying(true);
      });
    });

    window.addEventListener('thinkwithm:watch-walkthrough', () => {
      currentTime = 0;
      soundCue = true;
      renderFrame();
      syncMusic(0, true, true);
      setPlaying(true);
    });

    window.addEventListener('thinkwithm:motion-change', () => {
      renderFrame();
    });

    renderFrame();
    updateControls();
  }

  // --------------------------------------------------------------------------
  // 3. Dual Direction Switcher (Grow vs Learn)
  // --------------------------------------------------------------------------
  const growBtn = document.getElementById('dir-grow-btn');
  const learnBtn = document.getElementById('dir-learn-btn');
  const growPanel = document.getElementById('dir-grow-panel');
  const learnPanel = document.getElementById('dir-learn-panel');
  if (growBtn && learnBtn && growPanel && learnPanel) {
    const activeCls = 'px-5 py-2.5 rounded-xl text-sm font-extrabold transition bg-[#000000] text-[#FFCC00]';
    const inactiveCls = 'px-5 py-2.5 rounded-xl text-sm font-extrabold transition text-neutral-700 hover:text-[#000000]';
    const setDirection = (dir) => {
      const isGrow = dir === 'grow';
      growBtn.className = isGrow ? activeCls : inactiveCls;
      learnBtn.className = isGrow ? inactiveCls : activeCls;
      growBtn.setAttribute('aria-pressed', String(isGrow));
      learnBtn.setAttribute('aria-pressed', String(!isGrow));
      growPanel.classList.toggle('hidden', !isGrow);
      learnPanel.classList.toggle('hidden', isGrow);
    };
    growBtn.addEventListener('click', () => setDirection('grow'));
    learnBtn.addEventListener('click', () => setDirection('learn'));
    setDirection('grow');
  }

  // --------------------------------------------------------------------------
  // 4. Animated Credibility Counters
  // --------------------------------------------------------------------------
  const counterEls = document.querySelectorAll('[data-counter-target]');
  if (counterEls.length > 0) {
    const animateCounter = (el) => {
      const target = Number(el.getAttribute('data-counter-target')) || 0;
      const suffix = el.getAttribute('data-counter-suffix') || '';
      if (TWM.isReducedMotion()) {
        el.textContent = `${target.toLocaleString()}${suffix}`;
        return;
      }
      if (el.dataset.animated === 'true') return;
      el.dataset.animated = 'true';
      let current = 0;
      const duration = 1100;
      const stepTime = 24;
      const increment = Math.max(1, Math.ceil(target / (duration / stepTime)));
      const timer = window.setInterval(() => {
        current += increment;
        if (current >= target) {
          el.textContent = `${target.toLocaleString()}${suffix}`;
          clearInterval(timer);
        } else {
          el.textContent = `${current.toLocaleString()}${suffix}`;
        }
      }, stepTime);
    };

    if ('IntersectionObserver' in window && !TWM.isReducedMotion()) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              animateCounter(entry.target);
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.3 }
      );
      counterEls.forEach((el) => observer.observe(el));
    } else {
      counterEls.forEach(animateCounter);
    }

    window.addEventListener('thinkwithm:motion-change', () => {
      if (TWM.isReducedMotion()) {
        counterEls.forEach((el) => {
          const target = Number(el.getAttribute('data-counter-target')) || 0;
          const suffix = el.getAttribute('data-counter-suffix') || '';
          el.textContent = `${target.toLocaleString()}${suffix}`;
        });
      }
    });
  }

  // --------------------------------------------------------------------------
  // 5. Strategic Case Frameworks Switcher
  // --------------------------------------------------------------------------
  const fwTabs = document.getElementById('twm-framework-tabs');
  const fwCard = document.getElementById('twm-framework-card');
  if (fwTabs && fwCard) {
    let activeId = 'local-service';

    const renderFramework = () => {
      const fw =
        DATA.SAMPLE_FRAMEWORKS.find((f) => f.id === activeId) || DATA.SAMPLE_FRAMEWORKS[0];
      fwTabs.innerHTML = DATA.SAMPLE_FRAMEWORKS.map(
        (item) => `
        <button
          type="button"
          data-fw-id="${item.id}"
          class="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition ${
            item.id === activeId
              ? 'bg-[#000000] text-[#FFCC00]'
              : 'bg-white text-[#000000] border border-neutral-300 hover:border-[#000000]'
          }"
        >${TWM.escapeHtml(item.category)}</button>`
      ).join('');

      fwCard.innerHTML = `
        <div class="lg:col-span-7 space-y-4">
          <span class="inline-block px-3 py-1 rounded-xl bg-[#FFCC00] text-[#000000] text-xs font-extrabold leading-snug">
            ${TWM.escapeHtml(fw.context)}
          </span>
          <h3 class="text-2xl font-extrabold text-[#000000]">${TWM.escapeHtml(fw.title)}</h3>
          <p class="text-sm text-neutral-700 leading-relaxed">
            <strong>The Challenge:</strong> ${TWM.escapeHtml(fw.challenge)}
          </p>
          <div class="space-y-2">
            <div class="text-xs font-bold uppercase tracking-wider text-neutral-500">
              Strategic Intervention
            </div>
            ${fw.intervention
              .map(
                (step) => `
              <div class="flex items-start gap-2.5 text-sm text-[#000000]">
                <i data-lucide="check-circle-2" class="w-4 h-4 text-[#000000] fill-[#FFCC00] shrink-0 mt-0.5"></i>
                <span>${TWM.escapeHtml(step)}</span>
              </div>`
              )
              .join('')}
          </div>
        </div>

        <div class="lg:col-span-5 rounded-2xl bg-[#000000] text-white p-6 space-y-5">
          <div class="text-xs font-extrabold uppercase tracking-wider text-[#FFCC00]">
            ${TWM.escapeHtml(fw.visualMetric.label)}
          </div>
          <div class="space-y-2">
            <div class="flex justify-between text-xs text-neutral-400">
              <span>Before: ${TWM.escapeHtml(fw.visualMetric.beforeLabel)}</span>
              <span>${fw.visualMetric.beforeScore}%</span>
            </div>
            <div class="h-3 rounded-full bg-neutral-800 overflow-hidden">
              <div class="h-full bg-neutral-500 rounded-full transition-all duration-500" style="width:${fw.visualMetric.beforeScore}%"></div>
            </div>
          </div>
          <div class="space-y-2">
            <div class="flex justify-between text-xs font-bold text-[#FFCC00]">
              <span>After: ${TWM.escapeHtml(fw.visualMetric.afterLabel)}</span>
              <span>${fw.visualMetric.afterScore}%</span>
            </div>
            <div class="h-3 rounded-full bg-neutral-800 overflow-hidden">
              <div class="h-full bg-[#FFCC00] rounded-full transition-all duration-500" style="width:${fw.visualMetric.afterScore}%"></div>
            </div>
          </div>
          <p class="text-xs text-neutral-400 pt-1">
            Want to apply this structure to your business?
            <a href="consulting.html" class="text-[#FFCC00] font-bold underline">Book a diagnostic session</a>.
          </p>
        </div>
      `;
      TWM.refreshIcons(fwCard);

      fwTabs.querySelectorAll('[data-fw-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeId = btn.getAttribute('data-fw-id');
          renderFramework();
        });
      });
    };

    renderFramework();
  }

  // --------------------------------------------------------------------------
  // 6. FAQ Accordion
  // --------------------------------------------------------------------------
  const faqBtns = document.querySelectorAll('[data-faq-btn]');
  if (faqBtns.length > 0) {
    faqBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = btn.getAttribute('data-faq-btn');
        const currentlyOpen = btn.getAttribute('aria-expanded') === 'true';
        faqBtns.forEach((other) => {
          const otherIdx = other.getAttribute('data-faq-btn');
          const panel = document.querySelector(`[data-faq-panel="${otherIdx}"]`);
          const icon = other.querySelector('[data-faq-icon]');
          const isOpen = otherIdx === idx && !currentlyOpen;
          other.setAttribute('aria-expanded', String(isOpen));
          if (panel) panel.classList.toggle('hidden', !isOpen);
          if (icon) {
            icon.classList.toggle('rotate-180', isOpen);
            icon.classList.toggle('text-[#000000]', isOpen);
            icon.classList.toggle('text-neutral-400', !isOpen);
          }
        });
      });
    });
  }

  // --------------------------------------------------------------------------
  // 7. Live Knowledge Hub Feed (progressive enhancement from CMS API)
  // --------------------------------------------------------------------------
  const homeKnowledgeGrid = document.getElementById('home-knowledge-grid');
  if (homeKnowledgeGrid) {
    fetch('/api/posts?limit=3&sort=newest')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || !Array.isArray(data.posts) || !data.posts.length) return;
        const esc = TWM.escapeHtml;
        homeKnowledgeGrid.innerHTML = data.posts
          .map(
            (art) => `
          <article class="rounded-2xl border border-neutral-200 p-6 flex flex-col justify-between hover:border-[#000000] transition">
            <div class="space-y-3">
              <div class="flex items-center justify-between text-xs font-bold">
                <span class="px-2.5 py-1 rounded-md bg-[#FFCC00] text-[#000000]">${esc(art.category_name)}</span>
                <span class="text-neutral-500">${esc(art.read_time)}</span>
              </div>
              <h3 class="text-lg font-extrabold text-[#000000] leading-snug">
                <a href="/insights/${encodeURIComponent(art.slug)}" class="hover:underline">${esc(art.title)}</a>
              </h3>
              <p class="text-sm text-neutral-600 leading-relaxed">${esc(art.excerpt)}</p>
            </div>
            <a href="/insights/${encodeURIComponent(art.slug)}" class="mt-5 inline-flex items-center gap-1.5 text-xs font-extrabold text-[#000000] hover:underline">
              <span>Read Key Takeaways</span>
              <i data-lucide="arrow-up-right" class="w-3.5 h-3.5"></i>
            </a>
          </article>`
          )
          .join('');
        TWM.refreshIcons(homeKnowledgeGrid);
      })
      .catch(() => {});
  }
});
