import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Lightbulb,
  Sparkles,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Subtitles,
  GraduationCap,
  TrendingUp,
  Users,
  Search,
  BarChart3,
  Target,
  MessageSquare,
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  Layers,
  ShieldCheck,
  Zap,
  Compass,
  Phone,
  Mail,
  MapPin,
  Linkedin,
  ExternalLink,
  Eye,
  EyeOff,
  Check,
  AlertCircle,
  Code2,
  Database,
  Send,
  BookOpen,
  Download
} from 'lucide-react';
import BATTI_VIEWS from './battiViews.json';
import WALKTHROUGH_MUSIC_FALLBACK from './walkthroughMusic.json';

/**
 * ============================================================================
 * THINKWITHM — PRODUCTION-READY INTERACTIVE WEB APPLICATION
 * Brand Tagline: Marketing. Mindset. Mastery.
 * Founder: Mukesh Singh Chouhan (Ahmedabad, Gujarat, India)
 * Strict Brand Palette:
 *   - Golden Yellow: #FFCC00
 *   - Pure Black:    #000000
 *   - Pure White:    #FFFFFF
 *   - Neutral Greys: #F7F7F7 / #EFEFEF / #222222
 * Typography: Poppins & Montserrat (Headings), Open Sans & Roboto (Body)
 * Language: British English throughout
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. OFFICIAL THINKWITHM LOGOS — original supplied PDF vector artwork.
// ----------------------------------------------------------------------------
const ThinkWithMLogo = ({
  variant = 'lightBg',
  size = 'md',
}) => {
  if (variant === 'compactIcon') {
    const iconDim = size === 'sm' ? 42 : size === 'lg' ? 58 : 48;
    return (
      <div className="inline-flex items-center justify-center select-none">
        <img
          src="/assets/thinkwithm-icon.svg"
          width={iconDim}
          height={iconDim}
          alt="ThinkWithM"
          className="block object-contain"
          style={{ borderRadius: Math.round(iconDim * 0.22) }}
        />
      </div>
    );
  }

  const widthMap = { sm: 140, md: 188, lg: 224 };
  const logoWidth = widthMap[size] || 188;
  const logoHeight = Math.round(logoWidth * 0.57);
  return (
    <div className="inline-flex items-center select-none" style={{ padding: '2px', width: logoWidth + 4, height: logoHeight + 4 }}>
      <img
        src="/assets/thinkwithm-logo.svg"
        alt="ThinkWithM Official Logo"
        width={logoWidth}
        height={Math.round(logoWidth * 310 / 762)}
        className="block w-full object-contain"
      />
    </div>
  );
};

// ----------------------------------------------------------------------------
// 2. ORIGINAL BATTI SIR — actual supplied full-body character model sheet.
//    View-specific clipping preserves the exact character artwork and face.
// ----------------------------------------------------------------------------
const BattiSirCharacter = ({
  view = 'front',
  framing = 'full',
  pose = 'wave',
  bulbOn = true,
  size = 240,
  reducedMotion = false,
  className = '',
}) => {
  const isHalf = framing === 'half';
  const aspectHeight = isHalf ? Math.round(size * 1.04) : Math.round(size * 1.56);
  const model = BATTI_VIEWS[view] || BATTI_VIEWS.front;
  const cropHeight = isHalf ? 540 : 900;
  const cropWidth = cropHeight * size / aspectHeight;
  const viewBox = `${model.center - cropWidth / 2} 177 ${cropWidth} ${cropHeight}`;
  const uid = React.useId().replace(/:/g, '');
  const clipId = `batti-clip-${uid}`;
  const bulbId = `batti-bulb-${uid}`;
  const poseTilt = reducedMotion ? 0 : pose === 'wave' ? -1.2 : pose === 'present' ? 0.8 : pose === 'idea' ? -0.6 : 0;

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: aspectHeight, flexShrink: 0 }}
      role="img"
      aria-label={`Batti Singh (Batti Sir) — ${view} view`}
    >
      {/* Preserve the existing idea glow and bulb toggle. */}
      {bulbOn && (
        <div
          className={`absolute inset-3 rounded-full pointer-events-none transition-opacity duration-500 ${reducedMotion ? '' : 'animate-pulse'}`}
          style={{ background: 'radial-gradient(circle, rgba(255,204,0,0.26) 0%, rgba(255,204,0,0.06) 56%, rgba(255,204,0,0) 76%)' }}
        />
      )}

      <svg
        viewBox={viewBox}
        width={size}
        height={aspectHeight}
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 overflow-hidden"
        aria-hidden="true"
      >
        <defs>
          <clipPath id={clipId} clipPathUnits="userSpaceOnUse">
            <path d={model.clip} clipRule="evenodd" />
          </clipPath>
        </defs>
        <g style={{ transformBox: 'fill-box', transformOrigin: 'center bottom', transform: `rotate(${poseTilt}deg)`, transition: reducedMotion ? 'none' : 'transform 0.45s ease' }}>
          <image
            href="/assets/batti-sir-model-sheet.webp"
            x="0"
            y="0"
            width="2048"
            height="1152"
            clipPath={`url(#${clipId})`}
          />
        </g>
      </svg>

      {/* The separate lightbulb companion is not part of the character artwork. */}
      <svg
        viewBox="195 9 62 56"
        aria-hidden="true"
        className="absolute z-20 pointer-events-none"
        style={{
          width: size * 0.22,
          top: '3%',
          right: '4%',
          transform: !reducedMotion && bulbOn ? 'translateY(-4px)' : 'translateY(0px)',
          transition: reducedMotion ? 'none' : 'transform 0.45s ease',
        }}
      >
        <defs>
          <radialGradient id={bulbId} cx="45%" cy="35%" r="64%">
            <stop offset="0%" stopColor="#FFFDF2" />
            <stop offset="48%" stopColor="#FFCC00" />
            <stop offset="100%" stopColor="#D49E00" />
          </radialGradient>
        </defs>
        {bulbOn && (
          <g stroke="#FFCC00" strokeWidth="2.8" strokeLinecap="round">
            <line x1="226" y1="15" x2="226" y2="22" />
            <line x1="205" y1="23" x2="210" y2="28" />
            <line x1="247" y1="23" x2="242" y2="28" />
            <line x1="199" y1="40" x2="206" y2="40" />
            <line x1="253" y1="40" x2="246" y2="40" />
          </g>
        )}
        <path
          d="M214.5 41C214.5 34.1 219.65 28.5 226 28.5C232.35 28.5 237.5 34.1 237.5 41C237.5 45.5 235.1 49.4 231.5 51.7C230.8 52.2 230.4 53 230.4 53.8V56.5H221.6V53.8C221.6 53 221.2 52.2 220.5 51.7C216.9 49.4 214.5 45.5 214.5 41Z"
          fill={bulbOn ? `url(#${bulbId})` : '#E5E7EB'}
          stroke="#000000"
          strokeWidth="2.1"
        />
        <path d="M222.8 46.8L224.6 42.4H227.4L229.2 46.8" stroke={bulbOn ? '#000000' : '#9CA3AF'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="221.6" y="56.5" width="8.8" height="4.4" rx="2.1" fill="#1F1F23" />
      </svg>
    </div>
  );
};

// The hero greeting uses aligned, bag-free character keyframes. Sound starts
// on a visitor's own interaction (browser autoplay restrictions are respected).
const HERO_INVITATION = 'Don’t just think – flip the switch';
const HERO_SUCCESS = 'You did it! Idea unlocked! Let’s grow!';
const HERO_POSES = {
  waveA: '/assets/batti-hero-wave-a.webp',
  waveB: '/assets/batti-hero-wave-b.webp',
  waist: '/assets/batti-hero-waist.webp',
  point: '/assets/batti-hero-invite.webp',
  celebrate: '/assets/batti-hero-celebrate.webp',
};
const BattiHeroActor = ({ reducedMotion }) => {
  const [bulbOn, setBulbOn] = useState(false);
  const [pose, setPose] = useState(reducedMotion ? 'point' : 'waveA');
  const [speaking, setSpeaking] = useState(false);
  const greetingRef = useRef(null);
  const responseRef = useRef(null);
  const timersRef = useRef([]);

  const clearGreeting = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }, []);

  const runGreeting = useCallback(() => {
    clearGreeting();
    if (reducedMotion) {
      setPose('point');
      return;
    }
    setPose('waveA');
    const cues = [
      [280, 'waveB'], [560, 'waveA'], [840, 'waveB'],
      [1120, 'waveA'], [1450, 'waist'], [2100, 'point'],
    ];
    timersRef.current = cues.map(([time, frame]) =>
      window.setTimeout(() => setPose(frame), time)
    );
  }, [clearGreeting, reducedMotion]);

  useEffect(() => {
    Object.values(HERO_POSES).forEach((src) => {
      const image = new Image();
      image.src = src;
    });
    runGreeting();
    return clearGreeting;
  }, [runGreeting, clearGreeting]);

  const stopVoice = useCallback(() => {
    [greetingRef.current, responseRef.current].forEach((audio) => {
      if (audio) { audio.pause(); try { audio.currentTime = 0; } catch {} }
    });
    setSpeaking(false);
  }, []);

  const playVoice = (audio) => {
    stopVoice();
    if (!audio) return;
    audio.volume = 0.9;
    setSpeaking(true);
    audio.play().catch(() => setSpeaking(false));
  };

  const hearGreeting = () => {
    if (!bulbOn) {
      runGreeting();
      playVoice(greetingRef.current);
    } else {
      playVoice(responseRef.current);
    }
  };

  const toggleBulb = () => {
    const next = !bulbOn;
    clearGreeting();
    stopVoice();
    setBulbOn(next);
    setPose(next ? 'celebrate' : 'point');
    if (next) playVoice(responseRef.current);
  };

  const watchWalkthrough = () => {
    clearGreeting();
    setPose(bulbOn ? 'celebrate' : 'point');
    stopVoice();
    // Dispatch synchronously while the click is still a trusted user gesture
    // so the walkthrough can start its soundtrack without a second click.
    window.dispatchEvent(new Event('thinkwithm:watch-walkthrough'));
  };

  const greeting = !bulbOn && (pose === 'waveA' || pose === 'waveB');
  const activePose = bulbOn ? 'celebrate' : pose;
  const poseLabel = bulbOn
    ? 'Batti Sir smiles and gives a thumbs-up as the bulb lights up'
    : greeting
      ? 'Batti Sir waves hello with his right hand'
      : activePose === 'waist'
        ? 'Batti Sir rests his right hand on his waist and turns towards the bulb'
        : 'Batti Sir points at the bulb with his left hand and invites you to tap it';

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="px-3 py-1 rounded-full bg-[#000000] text-[#FFCC00] text-xs font-extrabold">
          Meet Batti Sir
        </span>
        <button
          type="button"
          onClick={hearGreeting}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-neutral-300 hover:border-[#000000] text-[#000000] text-xs font-bold transition"
          title={bulbOn ? "Replay Batti Sir’s celebration" : "Hear Batti Sir’s greeting"}
          aria-label={bulbOn ? "Replay Batti Sir’s celebration" : "Hear Batti Sir’s greeting"}
        >
          <Volume2 className={`w-4 h-4 ${speaking ? 'text-[#B48200]' : ''}`} />
          <span>Hear Batti Sir</span>
        </button>
      </div>
      <div className="relative my-3 h-[292px] sm:h-[302px] flex items-end justify-center overflow-hidden">
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none"
          style={{ background: 'radial-gradient(ellipse at 54% 47%, rgba(255,204,0,.28), rgba(255,204,0,.06) 45%, transparent 73%)', opacity: bulbOn ? 1 : .15, transition: reducedMotion ? 'none' : 'opacity .4s ease' }} />
        <div className={`relative h-full w-[78%] max-w-[255px] ${reducedMotion ? '' : bulbOn ? (speaking ? 'batti-hero-speaking' : 'batti-hero-celebrating') : activePose === 'point' ? 'batti-hero-inviting' : ''}`}
          role="img" aria-label={poseLabel}>
          {Object.entries(HERO_POSES).map(([key, src]) => (
            <img key={key} src={src} alt="" draggable={false}
              className="absolute inset-0 w-full h-full object-contain object-bottom pointer-events-none"
              style={{ opacity: activePose === key ? 1 : 0, transition: reducedMotion ? 'none' : 'opacity 85ms ease' }} />
          ))}
        </div>
        {greeting && (
          <span aria-hidden="true" className="absolute top-[10%] left-[3%] sm:left-[8%] rounded-full bg-white border border-neutral-200 px-3 py-1 text-sm font-extrabold shadow-sm">Hello!</span>
        )}
        <button type="button" onClick={toggleBulb} aria-label={bulbOn ? 'Turn Batti Sir’s lightbulb off' : 'Tap the bulb to switch it on'} aria-pressed={bulbOn}
          className="absolute top-5 right-[3%] sm:right-[6%] z-10 flex flex-col items-center gap-1.5 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black">
          <span className={`w-[58px] h-[58px] rounded-full border-2 flex items-center justify-center transition ${bulbOn ? 'bg-[#FFF6CD] border-[#FFCC00] shadow-[0_0_26px_rgba(255,204,0,.7)]' : 'bg-white border-neutral-300 hover:border-[#FFCC00] shadow-sm'} ${!reducedMotion && !bulbOn && activePose === 'point' ? 'batti-bulb-invite' : ''}`}>
            <Lightbulb className={`w-9 h-9 ${bulbOn ? 'fill-[#FFCC00] text-[#161616]' : 'text-neutral-500'}`} strokeWidth={1.6} />
          </span>
          <span className="text-xs text-neutral-700 font-bold">{bulbOn ? 'Idea unlocked!' : 'Tap the bulb'}</span>
        </button>
      </div>
      <div className="rounded-2xl bg-[#000000] text-white p-4 space-y-2">
        <div className="text-xs font-extrabold uppercase tracking-wider text-[#FFCC00]">
          “Socho Mat, Batti Jalao!”
        </div>
        <p className="text-sm sm:text-base font-extrabold">
          “{bulbOn ? HERO_SUCCESS : HERO_INVITATION}”
        </p>
        <p className="text-xs sm:text-sm text-neutral-200 leading-relaxed">
          {bulbOn ? 'Light on, confusion gone!' : 'Tap the bulb to switch on a brighter idea!'} Watch the 30-second interactive walkthrough below to see how we help businesses and learners grow.
        </p>
        <div className="pt-1">
          <a href="#batti-explainer" onClick={watchWalkthrough} className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FFCC00] hover:underline">
            <Play className="w-3.5 h-3.5 fill-[#FFCC00]" />
            <span>Watch 30s Interactive Walkthrough</span>
          </a>
        </div>
      </div>
      <audio ref={greetingRef} src="/assets/batti-hero-greeting.mp3" preload="auto" onEnded={() => setSpeaking(false)} onError={() => setSpeaking(false)} />
      <audio ref={responseRef} src="/assets/batti-hero-success.mp3" preload="auto" onEnded={() => setSpeaking(false)} onError={() => setSpeaking(false)} />
    </>
  );
};

// ----------------------------------------------------------------------------
// 3. VERIFIED BRAND DATA (BRITISH ENGLISH, ZERO FABRICATED METRICS)
// ----------------------------------------------------------------------------
const BRAND_STATS = [
  {
    id: 'years',
    value: 14,
    suffix: '+',
    label: 'Years in Digital Marketing',
    detail: 'Hands-on leadership across SEO, PPC, Social Media, Content & Analytics',
  },
  {
    id: 'businesses',
    value: 200,
    suffix: '+',
    label: 'Businesses Helped to Grow',
    detail: 'Start-ups, SMEs, e-commerce brands and established organisations',
  },
  {
    id: 'students',
    value: 1000,
    suffix: '+',
    label: 'Students & Professionals Empowered',
    detail: 'Practical live-project mentorship turning learners into practitioners',
  },
];

const CORE_PILLARS = [
  {
    id: 'consulting',
    badge: 'Pillar 01 • Strategy',
    title: 'Business Growth & Consulting',
    subtitle: 'Build a clear roadmap for sustainable growth.',
    highlights: ['Marketing & funnel audits', 'Lead generation & CRO', 'Automation & AI adoption'],
    ctaLabel: 'Book Growth Consultation',
    route: 'consulting',
    icon: Compass,
  },
  {
    id: 'services',
    badge: 'Pillar 02 • Execution',
    title: 'Digital Marketing Services',
    subtitle: 'Turn your strategy into measurable results.',
    highlights: ['SEO & paid advertising', 'Social media & content', 'Lead generation & CRO'],
    ctaLabel: 'Explore Marketing Services',
    route: 'services',
    icon: TrendingUp,
  },
  {
    id: 'training',
    badge: 'Pillar 03 • Education',
    title: 'Digital Marketing Training',
    subtitle: 'Master digital marketing through live projects.',
    highlights: ['SEO, PPC & social media', 'Content & AI workflows', 'GA4 analytics & mentorship'],
    ctaLabel: 'Explore Course Syllabus',
    route: 'course',
    icon: GraduationCap,
  },
  {
    id: 'corporate',
    badge: 'Pillar 04 • Teams',
    title: 'Corporate Training',
    subtitle: 'Build practical skills across your teams.',
    highlights: ['Custom team workshops', 'SEO & performance marketing', 'AI productivity & playbooks'],
    ctaLabel: 'Plan Team Workshop',
    route: 'corporate',
    icon: Users,
  },
];

const SUPPORTING_SERVICES = [
  {
    title: 'Search Engine Optimisation (SEO)',
    desc: 'Technical site structure, buyer-intent content clusters and sustainable organic growth.',
    icon: Search,
  },
  {
    title: 'PPC & Paid Advertising',
    desc: 'ROI-driven Google Ads and paid social campaigns built around qualified pipeline.',
    icon: Target,
  },
  {
    title: 'Social Media Management',
    desc: 'Clear brand positioning, educational authority content and audience engagement.',
    icon: Sparkles,
  },
  {
    title: 'Content & Website Optimisation',
    desc: 'Conversion-focused landing pages, messaging clarity and user journey refinement.',
    icon: Layers,
  },
  {
    title: 'Lead Generation Systems',
    desc: 'Predictable inbound acquisition funnels tailored to your sales cycle.',
    icon: TrendingUp,
  },
  {
    title: 'Marketing Analytics (GA4)',
    desc: 'Clean conversion attribution, custom dashboards and decision-ready reporting.',
    icon: BarChart3,
  },
];

const COURSE_MODULES = [
  {
    code: 'M01',
    title: 'Digital Marketing Mindset & Funnel Architecture',
    duration: 'Week 1',
    topics: [
      'Customer psychology, positioning & buyer decision journeys',
      'Designing full-funnel acquisition systems (Awareness to Conversion)',
      'Competitor research & value proposition clarity',
      'Setting realistic KPIs and unit economics',
    ],
    practicalOutput: 'Complete Go-To-Market Funnel Blueprint for a live brand',
  },
  {
    code: 'M02',
    title: 'Website Fundamentals & Conversion Optimisation',
    duration: 'Week 2',
    topics: [
      'WordPress & high-converting landing page structure',
      'UX hierarchy, persuasive copywriting & trust signals',
      'Page speed, Core Web Vitals & mobile-first usability',
      'Lead capture forms & conversion rate optimisation (CRO)',
    ],
    practicalOutput: 'High-converting landing page wireframe & live build',
  },
  {
    code: 'M03',
    title: 'Search Engine Optimisation (SEO) Mastery',
    duration: 'Weeks 3–4',
    topics: [
      'Search intent mapping & keyword clustering',
      'On-page SEO, semantic HTML & internal linking architecture',
      'Technical SEO audits, schema markup & crawl health',
      'Local SEO for businesses & ethical authority building',
    ],
    practicalOutput: '30-Point Technical & On-Page SEO Audit Report',
  },
  {
    code: 'M04',
    title: 'Google Ads & Performance PPC',
    duration: 'Weeks 5–6',
    topics: [
      'Search, Display, Performance Max & YouTube campaign structures',
      'Match types, negative keyword hygiene & Quality Score',
      'Ad copy testing, bidding frameworks & budget pacing',
      'Conversion tracking & CPL/ROAS optimisation',
    ],
    practicalOutput: 'Live Search Campaign Structure & Ad Copy Matrix',
  },
  {
    code: 'M05',
    title: 'Social Media Marketing & Content Strategy',
    duration: 'Weeks 7–8',
    topics: [
      'Platform-native storytelling for LinkedIn, Instagram & YouTube',
      'Content pillars, hooks & educational brand building',
      'Meta Ads audience targeting & creative testing',
      'Personal branding & community growth frameworks',
    ],
    practicalOutput: '30-Day Multi-Channel Content & Paid Social Calendar',
  },
  {
    code: 'M06',
    title: 'GA4 Analytics, Reporting & AI-Powered Marketing',
    duration: 'Weeks 9–10',
    topics: [
      'Google Analytics 4 (GA4) events, funnels & Google Tag Manager',
      'Practical AI workflows for research, copy & campaign analysis',
      'Automating repetitive reporting responsibly',
      'Portfolio building, interview preparation & career roadmap',
    ],
    practicalOutput: 'Capstone Live Project Presentation & Career Portfolio',
  },
];

const BATTI_GYAAN_TIPS = [
  {
    id: 1,
    tag: 'SEO Mindset',
    quote:
      'Do not write content just to please search algorithms. Answer the customer’s real question better than anyone else—Google follows the user!',
    action: 'Light on, confusion gone!',
  },
  {
    id: 2,
    tag: 'Paid Ads Truth',
    quote:
      'Running ads on a confusing landing page is like pouring water into a leaky bucket. Fix your message and offer before scaling ad spend.',
    action: 'Socho mat, Batti jalao!',
  },
  {
    id: 3,
    tag: 'Career Advice',
    quote:
      'Certificates sit in folders; live projects win interviews. Build one real campaign, measure the numbers and explain what you learnt.',
    action: 'Skills dikhao, sirf degree nahi!',
  },
  {
    id: 4,
    tag: 'Business Growth',
    quote:
      'More traffic is a vanity metric if enquiries do not convert. Measure cost per qualified lead, not just clicks and impressions.',
    action: 'Clarity drives profitability.',
  },
  {
    id: 5,
    tag: 'AI in Marketing',
    quote:
      'AI is a brilliant co-pilot, never a replacement for strategy. Use AI for speed, but keep human insight in the driver’s seat.',
    action: 'Marketing. Mindset. Mastery.',
  },
];

const SAMPLE_FRAMEWORKS = [
  {
    id: 'local-service',
    category: 'Business Consulting Framework',
    title: 'Turning Scattered Ad Spend into Predictable Inbound Leads',
    context: 'Illustrative Consulting Structure (Anonymised Benchmark)',
    challenge:
      'A growing service business was boosting posts randomly without conversion tracking, leading to inconsistent enquiries and unclear ROI.',
    intervention: [
      'Audited historical spend and paused low-intent broad campaigns.',
      'Built dedicated high-intent landing pages with clear qualification questions.',
      'Configured GA4 + GTM conversion tracking and high-intent Google Search campaigns.',
    ],
    visualMetric: {
      label: 'Funnel Clarity & Lead Qualification Readiness',
      beforeLabel: 'Unstructured Boosted Posts',
      afterLabel: 'Intent-Led Search + CRO Funnel',
      beforeScore: 28,
      afterScore: 88,
    },
  },
  {
    id: 'organic-authority',
    category: 'SEO & Content Framework',
    title: 'Building Compounding Organic Visibility Without Paid Dependency',
    context: 'Illustrative SEO Architecture (Anonymised Benchmark)',
    challenge:
      'An established brand relied solely on referrals and paid ads, with minimal organic rankings for commercial buyer-intent searches.',
    intervention: [
      'Restructured website architecture around core service hubs and topic clusters.',
      'Resolved crawlability, metadata and internal linking bottlenecks.',
      'Published practical guides answering pre-purchase buyer questions.',
    ],
    visualMetric: {
      label: 'Search Intent Coverage & Technical Health',
      beforeLabel: 'Branded Searches Only',
      afterLabel: 'Topic Cluster Authority',
      beforeScore: 24,
      afterScore: 91,
    },
  },
  {
    id: 'team-upskilling',
    category: 'Corporate Training Framework',
    title: 'Upskilling an In-House Marketing Team for AI & Performance Execution',
    context: 'Illustrative Corporate Workshop Structure (Anonymised Benchmark)',
    challenge:
      'An internal marketing team struggled to evaluate external agency reports and lacked hands-on confidence in GA4 and paid media.',
    intervention: [
      'Delivered a tailored hands-on workshop using the company’s live accounts.',
      'Built repeatable campaign audit checklists and AI prompt SOPs.',
      'Established weekly KPI review rituals focused on qualified pipeline.',
    ],
    visualMetric: {
      label: 'Internal Execution Confidence & Audit Readiness',
      beforeLabel: 'Agency-Dependent',
      afterLabel: 'Self-Reliant Marketing Team',
      beforeScore: 34,
      afterScore: 94,
    },
  },
];

const KNOWLEDGE_ARTICLES = [
  {
    id: 'art-1',
    category: 'Business Strategy',
    readTime: '6 min read',
    title: 'Why Most Small Business Marketing Fails Before the First Ad Runs',
    excerpt:
      'Before choosing between Google Ads or Instagram Reels, every business needs clarity on three fundamentals: positioning, offer structure and follow-up speed.',
    takeaways: [
      'Why channel-first thinking wastes early budget',
      'How to diagnose whether you have a traffic problem or a conversion problem',
      'A 15-minute self-audit checklist for business owners',
    ],
  },
  {
    id: 'art-2',
    category: 'Career & Learning',
    readTime: '5 min read',
    title: 'The Practical Digital Marketing Roadmap for Fresh Graduates in India',
    excerpt:
      'How to move beyond passive video tutorials and build proof-of-work projects that hiring managers genuinely respect.',
    takeaways: [
      'Core T-shaped skills every modern marketer needs',
      'How to build a sandbox website and run real experiments',
      'Preparing for practical case-study interviews',
    ],
  },
  {
    id: 'art-3',
    category: 'AI & Analytics',
    readTime: '7 min read',
    title: 'Using AI Responsibly in SEO and Content Without Losing Brand Trust',
    excerpt:
      'Search engines reward genuine expertise and helpfulness. Here is how to pair AI research workflows with human experience.',
    takeaways: [
      'Where AI accelerates research and structuring',
      'Why generic AI copy hurts conversion rates',
      'Adding first-hand insights that differentiate your brand',
    ],
  },
];

const FAQ_ITEMS = [
  {
    q: 'Is ThinkWithM a training institute or a business consultancy?',
    a: 'ThinkWithM focuses on Business Growth & Consulting and strategy-led Digital Marketing Services, alongside practical education for students, professionals and corporate teams. All offerings are led by Mukesh Singh Chouhan’s 14+ years of industry experience.',
  },
  {
    q: 'How is the Digital Marketing Training different from typical courses?',
    a: 'We focus on practical execution rather than passive theory. Learners work on live websites, real SEO audits, ad account structures, GA4 tracking and AI-assisted workflows—guided directly with mentorship and honest feedback.',
  },
  {
    q: 'Can business owners book a one-on-one consulting session before committing to a retainer?',
    a: 'Yes. Our Business Consulting starts with a structured diagnostic and strategy session to identify your highest-leverage growth bottlenecks. You receive clear, actionable recommendations without pressure to buy bloated agency packages.',
  },
  {
    q: 'Do you offer customised corporate workshops for companies and institutions?',
    a: 'Absolutely. We design bespoke corporate training workshops on SEO, Performance Marketing, Social Media Strategy, Analytics and AI in Marketing—tailored to your team’s current skill level and industry.',
  },
  {
    q: 'Are sessions available online as well as in Ahmedabad?',
    a: 'Yes. ThinkWithM is based in Ahmedabad, Gujarat, and delivers live interactive online cohorts and consulting globally, alongside in-person workshops and advisory sessions in Ahmedabad.',
  },
];

// ----------------------------------------------------------------------------
// 4. INTERACTIVE 30-SECOND BATTI SIR EXPLAINER VIDEO STAGE
//    Features:
//    - Scene-synchronised character poses, expressions and timed gesture keyframes
//    - Automatic character direction without camera controls
//    - Interactive clickable skill hotspots inside Scene 2
// ----------------------------------------------------------------------------
const EXPLAINER_SCENES = [
  {
    id: 0, start: 0, end: 5, chapter: '01. Intro',
    headline: 'Namaste! Light On, Confusion Gone!',
    caption: '“Namaste doston! Main hoon Batti Sir — here to turn noisy marketing confusion into practical clarity!”',
    badge: 'Scene 1 of 6 • Welcome',
  },
  {
    id: 2, start: 5, end: 11, chapter: '02. Consulting',
    headline: 'Pillar 01: Business Growth & Consulting',
    caption: '“Turn business chaos into business growth! We audit your funnel, fix leaky ad spend and build an ROI roadmap.”',
    badge: 'Scene 2 of 6 • Business Growth & Consulting',
  },
  {
    id: 5, start: 11, end: 17, chapter: '03. Services',
    headline: 'Pillar 02: Digital Marketing Services',
    caption: '“Let’s turn strategy into results with SEO, PPC, social media, content and measurable lead generation!”',
    badge: 'Scene 3 of 6 • Digital Marketing Services',
  },
  {
    id: 1, start: 17, end: 23, chapter: '04. Training',
    headline: 'Pillar 03: Digital Marketing Training',
    caption: '“Learn, practise and master SEO, Google Ads, Social Media, GA4 & AI on real live projects. Click a skill pill to inspect!”',
    badge: 'Scene 4 of 6 • Digital Marketing Training',
  },
  {
    id: 3, start: 23, end: 27, chapter: '05. Corporate',
    headline: 'Pillar 04: Corporate Training',
    caption: '“Upskill in-house teams with hands-on AI & performance marketing workshops.”',
    badge: 'Scene 5 of 6 • Corporate Training',
  },
  {
    id: 4, start: 27, end: 30, chapter: '06. Finale',
    headline: 'Socho Mat, Batti Jalao!',
    caption: '“Marketing. Mindset. Mastery. Ready to scale your business or build your skills? Choose your path right below!”',
    badge: 'Scene 6 of 6 • Let’s Get Started',
  },
];

const INTERACTIVE_SKILL_PINS = {
  SEO: 'Technical audits, buyer-intent keyword clusters & compounding organic search rankings.',
  'Google Ads': 'High-intent Search & Performance Max campaigns engineered around qualified leads.',
  'Social & Content': 'Authority-building content frameworks for LinkedIn, Instagram & YouTube.',
  'AI & GA4': 'Practical AI research prompts paired with clean Google Analytics 4 conversion tracking.',
};

// Dedicated walkthrough keyframes — the original character elsewhere on the site is untouched.
// Each pair captures a different expression and gesture for a single chapter.
const EXPLAINER_ACTOR_POSES = [
  { first: '/assets/batti-walkthrough-01-a.webp', second: '/assets/batti-walkthrough-01-b.webp', label: 'Batti Sir greeting with joined palms in a traditional Namaste', motion: 'bow' },
  { first: '/assets/batti-walkthrough-02-a.webp', second: '/assets/batti-walkthrough-02-b.webp', label: 'Batti Sir teaching digital marketing with an open notebook and pointing gesture', motion: 'teach' },
  { first: '/assets/batti-walkthrough-03-a.webp', second: '/assets/batti-walkthrough-03-b.webp', label: 'Batti Sir presenting a tablet with a rising business growth chart', motion: 'consult' },
  { first: '/assets/batti-walkthrough-04-a.webp', second: '/assets/batti-walkthrough-04-b.webp', label: 'Batti Sir presenting a corporate workshop with confident open-hand gestures', motion: 'present' },
  { first: '/assets/batti-walkthrough-05-a.webp', second: '/assets/batti-walkthrough-05-b.webp', label: 'Batti Sir celebrates an idea with a raised finger and enthusiastic thumbs-up', motion: 'celebrate' },
  { first: '/assets/batti-walkthrough-services-a.webp', second: '/assets/batti-walkthrough-services-b.webp', label: 'Batti Sir shares digital marketing performance insights on a laptop and gestures toward the data', motion: 'present' },
];

const easeCue = (value) => {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
};

const BattiWalkthroughActor = ({ scene, time, reducedMotion }) => {
  const actor = EXPLAINER_ACTOR_POSES[scene.id];
  const elapsed = Math.max(0, Math.min(scene.end - scene.start, time - scene.start));
  const progress = elapsed / (scene.end - scene.start);

  // The alternate keyframe is timed to the same 30-second playhead as the scene
  // text. A paused timeline freezes the pose, and scrubbing restores it directly.
  // A short eased dissolve keeps the change intentional rather than abrupt.
  const showAlternate = reducedMotion ? 0 : easeCue((progress - 0.30) / 0.055) * (1 - easeCue((progress - 0.76) / 0.055));
  const swing = reducedMotion ? 0 : Math.sin(elapsed * Math.PI * 0.72);
  const bow = actor.motion === 'bow' ? 5.5 * showAlternate : 0;
  const lift = actor.motion === 'celebrate' ? -3 * showAlternate : 0;
  const tilt = actor.motion === 'bow' ? -0.6 * showAlternate : swing * 0.7;
  const glow = reducedMotion ? 0.72 : 0.74 + Math.sin(elapsed * 2.2) * 0.1;

  return (
    <div
      className="relative w-full max-w-[340px] h-[300px] sm:h-[315px] flex items-end justify-center select-none"
      role="img"
      aria-label={actor.label}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 rounded-full pointer-events-none"
        style={{
          background: 'radial-gradient(ellipse at 50% 52%, rgba(255,204,0,0.25) 0%, rgba(255,204,0,0.08) 38%, transparent 72%)',
          opacity: glow,
        }}
      />
      <div
        className="relative h-full w-full"
        style={{
          transform: `translateY(${bow + lift + swing * 1.4}px) rotate(${tilt}deg)`,
          transformOrigin: '50% 92%',
          maskImage: 'linear-gradient(to bottom, black 0%, black 94%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 94%, transparent 100%)',
        }}
        aria-hidden="true"
      >
        <img
          key={actor.first}
          src={actor.first}
          className="absolute inset-0 w-full h-full object-contain object-bottom pointer-events-none"
          style={{ opacity: 1 - showAlternate, filter: 'drop-shadow(0 9px 16px rgba(0,0,0,0.32))' }}
          alt=""
          draggable={false}
        />
        <img
          key={actor.second}
          src={actor.second}
          className="absolute inset-0 w-full h-full object-contain object-bottom pointer-events-none"
          style={{ opacity: showAlternate, filter: 'drop-shadow(0 9px 16px rgba(0,0,0,0.32))' }}
          alt=""
          draggable={false}
        />
      </div>
      {/* The idea-bulb remains a small companion in the greeting and finale. */}
      {(scene.id === 0 || scene.id === 4) && (
        <div
          aria-hidden="true"
          className="absolute top-[5%] right-[6%] h-11 w-11 rounded-full flex items-center justify-center pointer-events-none"
          style={{
            background: 'radial-gradient(circle, rgba(255,204,0,0.2), transparent 72%)',
            transform: `translateY(${reducedMotion ? 0 : Math.sin(elapsed * 1.8) * 2.8}px) scale(${1 + (reducedMotion ? 0 : 0.035 * Math.sin(elapsed * 3))})`,
          }}
        >
          <Lightbulb className="w-8 h-8 text-[#FFCC00] drop-shadow-[0_0_8px_rgba(255,204,0,0.65)]" fill="#FFCC00" stroke="#1A1A1A" strokeWidth={1.3} />
        </div>
      )}
    </div>
  );
};

const BattiSirExplainerStage = ({ reducedMotion, onNavigate }) => {
  const TOTAL_DURATION = 30;
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(1.5);
  const [showCaptions, setShowCaptions] = useState(true);
  const [soundCue, setSoundCue] = useState(true);
  const [musicFailed, setMusicFailed] = useState(false);
  const musicRef = useRef(null);
  const musicFallbackRef = useRef(false);
  const musicAttemptRef = useRef(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [selectedSkillPin, setSelectedSkillPin] = useState('SEO');
  useEffect(() => {
    // Preload the ten compact keyframes before chapter jumps and playback.
    EXPLAINER_ACTOR_POSES.forEach(({ first, second }) => {
      [first, second].forEach((src) => {
        const image = new Image();
        image.src = src;
      });
    });
  }, []);

  const syncMusic = useCallback((time, playing, enabled = soundCue, rate = playbackRate) => {
    const audio = musicRef.current;
    if (!audio) return;
    const attempt = ++musicAttemptRef.current;
    audio.volume = 0.76;
    audio.muted = false;
    audio.playbackRate = rate;
    if (Number.isFinite(time)) {
      try { audio.currentTime = Math.min(time, 30); } catch {}
    }
    if (playing && enabled) {
      setMusicFailed(false);
      audio.play().catch(async (error) => {
        if (attempt !== musicAttemptRef.current || error.name === 'AbortError') return;
        // A delivery or decoding error can be retried using the very same
        // original MP3 embedded directly in the bundle.
        if (error.name !== 'NotAllowedError' && !musicFallbackRef.current) {
          musicFallbackRef.current = true;
          try {
            audio.src = WALKTHROUGH_MUSIC_FALLBACK;
            audio.load();
            audio.currentTime = Math.min(time || 0, 30);
            await audio.play();
            if (attempt === musicAttemptRef.current) setMusicFailed(false);
            return;
          } catch (fallbackError) {
            if (attempt !== musicAttemptRef.current || fallbackError.name === 'AbortError') return;
          }
        }
        if (attempt === musicAttemptRef.current) setMusicFailed(true);
      });
    } else {
      audio.pause();
    }
  }, [soundCue, playbackRate]);

  useEffect(() => {
    if (!isPlaying) {
      musicAttemptRef.current += 1;
      musicRef.current?.pause();
      return;
    }
    let previous = performance.now();
    const interval = setInterval(() => {
      const now = performance.now();
      const delta = (now - previous) / 1000 * playbackRate;
      previous = now;
      setCurrentTime((prev) => Math.min(TOTAL_DURATION, prev + delta));
    }, 80);
    return () => clearInterval(interval);
  }, [isPlaying, playbackRate]);

  useEffect(() => {
    if (currentTime >= TOTAL_DURATION && isPlaying) {
      setIsPlaying(false);
      musicRef.current?.pause();
    } else if (isPlaying && soundCue && musicRef.current && !musicRef.current.paused
      && Math.abs(musicRef.current.currentTime - currentTime) > 0.4) {
      try { musicRef.current.currentTime = currentTime; } catch {}
    }
  }, [currentTime, isPlaying, soundCue]);

  useEffect(() => {
    const startFromHero = () => {
      setCurrentTime(0);
      setSoundCue(true);
      syncMusic(0, true, true);
      setIsPlaying(true);
    };
    window.addEventListener('thinkwithm:watch-walkthrough', startFromHero);
    return () => window.removeEventListener('thinkwithm:watch-walkthrough', startFromHero);
  }, [syncMusic]);

  const activeScene = useMemo(() => {
    return (
      EXPLAINER_SCENES.find((s) => currentTime >= s.start && currentTime < s.end) ||
      EXPLAINER_SCENES[EXPLAINER_SCENES.length - 1]
    );
  }, [currentTime]);

  const handlePlayToggle = () => {
    const next = !isPlaying;
    const time = currentTime >= TOTAL_DURATION ? 0 : currentTime;
    if (time !== currentTime) setCurrentTime(time);
    syncMusic(time, next);
    setIsPlaying(next);
  };

  const handleSceneJump = (scene) => {
    const time = scene.start + 0.2;
    setCurrentTime(time);
    syncMusic(time, true);
    setIsPlaying(true);
  };

  return (
    <div className="rounded-3xl bg-[#000000] text-white border-2 border-[#000000] shadow-2xl overflow-hidden">
      <audio ref={musicRef} src="/assets/thinkwithm-walkthrough-music.mp3" preload="auto" onPlaying={() => setMusicFailed(false)} />
      {/* Top Studio Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-[#141414] border-b border-neutral-800">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-2.5 w-2.5 rounded-full bg-[#FFCC00]" />
          <span className="text-xs font-bold uppercase tracking-wider text-neutral-200">
            Interactive Service Walkthrough • Batti Sir
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono font-bold text-[#000000] bg-[#FFCC00] px-3 py-0.5 rounded-full">
            {activeScene.badge}
          </span>
        </div>
      </div>

      {/* Main Animated Viewport */}
      <div className="relative px-6 py-8 md:px-10 md:py-10 bg-gradient-to-br from-[#0D0D0D] via-[#1A1A1A] to-[#000000] min-h-[390px] flex flex-col justify-between">
        {/* Subtle Brand Geometric Dot Matrix */}
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(#FFCC00 1.2px, transparent 1.2px)',
            backgroundSize: '26px 26px',
          }}
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left: Batti Sir performs the active scene's gesture, automatically. */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center">
            <div className="relative flex items-center justify-center w-full min-h-[300px]">
              <BattiWalkthroughActor
                scene={activeScene}
                time={currentTime}
                reducedMotion={reducedMotion}
              />
            </div>
          </div>

          {/* Right: Interactive Scene Content */}
          <div className="lg:col-span-7 space-y-5">
            <h3
              className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-white leading-tight"
              style={{ fontFamily: "'Poppins', sans-serif" }}
            >
              {activeScene.headline}
            </h3>

            {/* SCENE 1: Welcome & Brand Pillar Overview */}
            {activeScene.id === 0 && (
              <div className="space-y-4">
                <p className="text-sm sm:text-base text-neutral-300 leading-relaxed">
                  Whether you are scaling an established business or building your digital marketing
                  skills, Batti Sir breaks complex strategy into practical steps.
                </p>
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { num: '01', label: 'Growth Consulting' },
                    { num: '02', label: 'Marketing Services' },
                    { num: '03', label: 'Practical Training & Workshops' },
                  ].map((item) => (
                    <div
                      key={item.num}
                      className="p-3 rounded-xl bg-white/5 border border-white/10 text-center"
                    >
                      <div className="text-xs font-extrabold text-[#FFCC00]">{item.num}</div>
                      <div className="text-xs font-bold text-white mt-0.5">{item.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* SCENE 2: Interactive Skill Hotspot Explorer */}
            {activeScene.id === 1 && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {Object.keys(INTERACTIVE_SKILL_PINS).map((skill) => {
                    const active = selectedSkillPin === skill;
                    return (
                      <button
                        key={skill}
                        type="button"
                        onClick={() => {
                          setSelectedSkillPin(skill);
                          setIsPlaying(false); // Pause so user can read comfortably
                        }}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition ${
                          active
                            ? 'bg-[#FFCC00] text-[#000000]'
                            : 'bg-white/10 text-white hover:bg-white/20'
                        }`}
                      >
                        {skill}
                      </button>
                    );
                  })}
                </div>
                <div className="p-4 rounded-2xl bg-white/10 border border-[#FFCC00]/40 text-sm text-neutral-100">
                  <span className="text-xs font-extrabold uppercase text-[#FFCC00] block mb-1">
                    {selectedSkillPin} Module Focus:
                  </span>
                  {INTERACTIVE_SKILL_PINS[selectedSkillPin]}
                </div>
              </div>
            )}

            {/* SCENE 3: Chaos to Growth Visual */}
            {activeScene.id === 2 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
                  <div className="text-xs font-bold uppercase text-neutral-400">Before</div>
                  <div className="text-sm font-bold text-white mt-1">
                    Scattered ads, unclear tracking & wasted budget
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-[#FFCC00] text-[#000000]">
                  <div className="text-xs font-extrabold uppercase">After Strategy Audit</div>
                  <div className="text-sm font-extrabold mt-1">
                    Clear funnel, GA4 attribution & qualified inbound leads
                  </div>
                </div>
              </div>
            )}

            {/* Digital marketing execution */}
            {activeScene.id === 5 && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: 'SEO & Content', icon: Search },
                    { label: 'Google Ads & PPC', icon: Target },
                    { label: 'Social Media', icon: MessageSquare },
                    { label: 'Lead Generation & CRO', icon: TrendingUp },
                  ].map(({ label, icon: Icon }) => (
                    <div key={label} className="p-3 rounded-xl bg-white/10 border border-white/15 flex items-center gap-2">
                      <Icon className="w-4 h-4 text-[#FFCC00] shrink-0" />
                      <span className="text-xs sm:text-sm font-bold">{label}</span>
                    </div>
                  ))}
                </div>
                <p className="text-sm text-neutral-300 leading-relaxed">
                  Strategy-led execution to turn the right traffic into qualified leads, conversions and sustainable growth.
                </p>
              </div>
            )}

            {/* Corporate training */}
            {activeScene.id === 3 && (
              <div className="p-4 rounded-2xl bg-white/10 border border-white/15 space-y-2">
                <div className="text-xs font-extrabold uppercase text-[#FFCC00]">
                  For Organisations & Marketing Teams
                </div>
                <p className="text-sm text-neutral-200 leading-relaxed">
                  Customised SEO, Performance Marketing & AI productivity workshops to build
                  stronger in-house marketing capabilities.
                </p>
              </div>
            )}

            {/* SCENE 5: Finale Action Paths (Clean Action CTAs without Brand Repetition) */}
            {activeScene.id === 4 && (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('consulting')}
                  className="px-5 py-3 rounded-xl bg-[#FFCC00] text-[#000000] font-extrabold text-sm hover:brightness-95 transition"
                >
                  Book Strategy Consultation
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('services')}
                  className="px-5 py-3 rounded-xl bg-white text-[#000000] font-extrabold text-sm hover:bg-neutral-100 transition"
                >
                  Explore Marketing Services
                </button>
                <button type="button" onClick={() => onNavigate('course')} className="px-4 py-3 text-[#FFCC00] font-extrabold text-sm hover:underline">Explore Training</button>
              </div>
            )}

            {/* Closed Captions Box */}
            {showCaptions && (
              <div
                className="px-4 py-2.5 rounded-xl bg-black/80 border border-neutral-800 text-sm text-[#FFCC00] font-medium"
                aria-live="polite"
              >
                {activeScene.caption}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Interactive Timeline Scrubber & Studio Controls */}
      <div className="px-5 py-4 bg-[#121212] border-t border-neutral-800 space-y-3">
        <div className="flex items-center gap-3">
          <span className="text-xs font-mono text-neutral-400 w-11">
            00:{Math.floor(currentTime).toString().padStart(2, '0')}
          </span>
          <input
            type="range"
            min={0}
            max={TOTAL_DURATION}
            step={0.1}
            value={currentTime}
            onChange={(e) => { const time = parseFloat(e.target.value); setCurrentTime(time); syncMusic(time, isPlaying); }}
            aria-label="Interactive explainer timeline"
            className="w-full h-2 bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-[#FFCC00]"
          />
          <span className="text-xs font-mono text-neutral-400 w-11 text-right">00:30</span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePlayToggle}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FFCC00] text-[#000000] font-extrabold text-xs sm:text-sm hover:brightness-95 transition"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{isPlaying ? 'Pause' : 'Play Walkthrough'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCurrentTime(0);
                syncMusic(0, true);
                setIsPlaying(true);
              }}
              className="p-2 rounded-xl bg-neutral-800 text-neutral-200 hover:text-[#FFCC00] transition"
              title="Restart walkthrough"
              aria-label="Restart walkthrough"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => { const next = playbackRate === 1 ? 1.25 : 1; setPlaybackRate(next); if (musicRef.current) musicRef.current.playbackRate = next; }}
              className="px-2.5 py-2 rounded-xl bg-neutral-800 text-xs font-mono font-bold text-neutral-200 hover:text-[#FFCC00] transition"
              title="Toggle playback speed"
            >
              {playbackRate}x
            </button>

            <button
              type="button"
              onClick={() => setShowCaptions((c) => !c)}
              className={`p-2 rounded-xl border transition ${
                showCaptions
                  ? 'bg-neutral-800 border-[#FFCC00]/60 text-[#FFCC00]'
                  : 'bg-neutral-900 border-neutral-800 text-neutral-400'
              }`}
              title="Toggle closed captions"
              aria-label="Toggle closed captions"
            >
              <Subtitles className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                const next = musicFailed ? true : !soundCue;
                setSoundCue(next);
                setMusicFailed(false);
                syncMusic(currentTime >= TOTAL_DURATION ? 0 : currentTime, isPlaying, next);
              }}
              className={`p-2 rounded-xl border transition ${
                soundCue && !musicFailed
                  ? 'bg-neutral-800 border-[#FFCC00]/60 text-[#FFCC00]'
                  : 'bg-neutral-900 border-neutral-800 text-neutral-400'
              }`}
              title={musicFailed ? 'Retry background music' : soundCue ? 'Mute background music' : 'Unmute background music'}
              aria-label={musicFailed ? 'Retry background music' : soundCue ? 'Mute background music' : 'Unmute background music'}
              aria-pressed={soundCue && !musicFailed}
            >
              {soundCue && !musicFailed ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>

          {/* Chapter Jump Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            {EXPLAINER_SCENES.map((scene) => {
              const isCurrent = activeScene.id === scene.id;
              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => handleSceneJump(scene)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                    isCurrent
                      ? 'bg-[#FFCC00] text-[#000000]'
                      : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
                  }`}
                >
                  {scene.chapter}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// 5. ANIMATED CREDIBILITY COUNTER
// ----------------------------------------------------------------------------
const AnimatedCounter = ({ target, suffix = '', reducedMotion }) => {
  const [count, setCount] = useState(reducedMotion ? target : 0);
  const [hasAnimated, setHasAnimated] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (reducedMotion) {
      setCount(target);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasAnimated) {
          setHasAnimated(true);
          let start = 0;
          const duration = 1100;
          const stepTime = 24;
          const increment = Math.max(1, Math.ceil(target / (duration / stepTime)));
          const timer = setInterval(() => {
            start += increment;
            if (start >= target) {
              setCount(target);
              clearInterval(timer);
            } else {
              setCount(start);
            }
          }, stepTime);
        }
      },
      { threshold: 0.3 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [target, hasAnimated, reducedMotion]);

  return (
    <span ref={ref} className="tabular-nums">
      {count.toLocaleString()}
      {suffix}
    </span>
  );
};

// ----------------------------------------------------------------------------
// 6. INTERACTIVE GROWTH BOTTLENECK DIAGNOSTIC (CONSULTING PAGE)
// ----------------------------------------------------------------------------
const GrowthBottleneckDiagnostic = ({ onBookWithContext }) => {
  const [selectedStage, setSelectedStage] = useState('leads');

  const DIAGNOSTICS = {
    leads: {
      label: 'Not Enough Qualified Leads',
      symptom:
        'Your website gets sporadic visits or social engagement, but serious buyer enquiries remain inconsistent.',
      battiDiagnosis:
        '“Your visibility is fragmented. We need high-intent search capture paired with a crystal-clear landing page offer.”',
      roadmap: [
        'Audit high-intent Google Search keywords & competitor positioning',
        'Build a dedicated conversion landing page with friction-free enquiry flow',
        'Set up GA4 conversion tracking so every rupee is accountable',
      ],
    },
    roas: {
      label: 'High Ad Spend, Low ROI',
      symptom:
        'Running Meta or Google Ads, but cost per acquisition keeps rising while lead quality drops.',
      battiDiagnosis:
        '“Traffic is rarely the real bottleneck—post-click messaging and targeting hygiene usually leak 40%+ of budget!”',
      roadmap: [
        'Eliminate broad, non-converting search terms and audience overlap',
        'Rewrite ad hooks around specific customer pain points',
        'Introduce lead qualification steps and CRM follow-up speed benchmarks',
      ],
    },
    organic: {
      label: 'Invisible on Google Search',
      symptom:
        'Competitors dominate search results while your website relies purely on referrals or paid ads.',
      battiDiagnosis:
        '“Organic authority compounds like interest. Let’s fix your technical foundation and own your category questions.”',
      roadmap: [
        'Resolve technical indexing, Core Web Vitals and on-page structure',
        'Create commercial service hubs supported by educational topic clusters',
        'Strengthen local SEO and brand trust signals',
      ],
    },
    clarity: {
      label: 'Marketing Chaos & No Strategy',
      symptom:
        'Posting randomly across channels without a unified plan, clear KPIs or team accountability.',
      battiDiagnosis:
        '“Socho mat, Batti jalao! Let’s replace random acts of marketing with a focused 90-day growth scorecard.”',
      roadmap: [
        'Conduct a 360-degree marketing and funnel audit',
        'Prioritise the top 2 acquisition channels suited to your margins',
        'Establish a weekly KPI dashboard and team execution rhythm',
      ],
    },
  };

  const current = DIAGNOSTICS[selectedStage];

  return (
    <div className="rounded-3xl bg-white border-2 border-[#000000] shadow-lg p-6 md:p-8">
      <div className="pb-6 border-b border-neutral-200">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-[#FFCC00] text-[#000000]">
          Interactive Growth Diagnostic
        </span>
        <h3
          className="text-xl md:text-2xl font-extrabold text-[#000000] mt-2"
          style={{ fontFamily: "'Poppins', sans-serif" }}
        >
          What is your biggest marketing bottleneck right now?
        </h3>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 my-6">
        {Object.entries(DIAGNOSTICS).map(([key, item]) => {
          const active = selectedStage === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelectedStage(key)}
              className={`p-4 rounded-2xl text-left border-2 transition-all ${
                active
                  ? 'border-[#000000] bg-[#000000] text-white shadow-md'
                  : 'border-neutral-200 bg-[#F7F7F7] text-[#000000] hover:border-[#000000]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`text-xs font-bold uppercase ${
                    active ? 'text-[#FFCC00]' : 'text-neutral-500'
                  }`}
                >
                  Bottleneck
                </span>
                {active && <CheckCircle2 className="w-4 h-4 text-[#FFCC00]" />}
              </div>
              <div className="font-bold text-sm mt-1.5">{item.label}</div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center bg-[#F7F7F7] rounded-2xl p-5 md:p-6">
        <div className="lg:col-span-4 flex flex-col items-center text-center bg-white rounded-2xl p-5 border border-neutral-200">
          <BattiSirCharacter view="three-quarter" framing="half" pose="idea" bulbOn={true} size={135} />
          <div className="text-xs font-extrabold uppercase tracking-wider text-neutral-500 mt-2">
            Batti Sir’s Diagnosis
          </div>
          <p className="text-sm font-semibold text-[#000000] mt-1.5 italic">
            {current.battiDiagnosis}
          </p>
        </div>

        <div className="lg:col-span-8 space-y-4">
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
              Common Symptom
            </div>
            <p className="text-sm md:text-base text-neutral-800 mt-1">{current.symptom}</p>
          </div>

          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
              Recommended 3-Step Strategic Focus
            </div>
            <ul className="mt-2 space-y-2">
              {current.roadmap.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm text-[#000000] font-medium">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#FFCC00] text-[#000000] text-xs font-extrabold shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => onBookWithContext(current.label)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#000000] text-white font-bold text-sm hover:bg-neutral-800 transition"
            >
              <span>Schedule Strategy Review</span>
              <ArrowRight className="w-4 h-4 text-[#FFCC00]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// 7. MULTI-JOURNEY LEAD CONVERSION HUB (CLEAN ACTION CTAs)
// ----------------------------------------------------------------------------
const MultiJourneyEnquiryForm = ({ initialJourney = 'consulting', prefillNote = '' }) => {
  const [journey, setJourney] = useState(initialJourney);
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    organisationOrRole: '',
    goal: prefillNote || '',
    honeypot: '',
  });
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setJourney(initialJourney);
  }, [initialJourney]);

  useEffect(() => {
    if (prefillNote) {
      setFormData((prev) => ({ ...prev, goal: prefillNote }));
    }
  }, [prefillNote]);

  const JOURNEY_CONFIG = {
    student: {
      label: 'Digital Marketing Training',
      badge: 'Students & Professionals',
      rolePlaceholder: 'Current Status (e.g., Graduate, Working Professional, Freelancer)',
      goalPlaceholder: 'Which skills are you most eager to master? (SEO, Ads, AI, Full Course...)',
      cta: 'Request Syllabus & Counselling',
    },
    consulting: {
      label: 'Business Consulting',
      badge: 'Founders & Business Owners',
      rolePlaceholder: 'Company / Website URL (e.g., www.yourbusiness.com)',
      goalPlaceholder: 'Briefly describe your current marketing or growth challenge...',
      cta: 'Request Strategy Consultation',
    },
    corporate: {
      label: 'Corporate Training',
      badge: 'Companies & Institutions',
      rolePlaceholder: 'Organisation Name & Approximate Team Size',
      goalPlaceholder: 'Workshop topics of interest (SEO, Performance Ads, AI in Marketing...)',
      cta: 'Request Workshop Proposal',
    },
    services: {
      label: 'Marketing Services',
      badge: 'Strategy-Led Execution',
      rolePlaceholder: 'Business Name & Industry',
      goalPlaceholder: 'Which growth channels do you need support with? (SEO, PPC, Social, CRO...)',
      cta: 'Request Execution Plan',
    },
  };

  const currentCfg = JOURNEY_CONFIG[journey] || JOURNEY_CONFIG.student;

  const validate = () => {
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
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (formData.honeypot) return;
    if (!validate()) return;
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div className="rounded-3xl bg-[#000000] text-white p-8 md:p-10 border-2 border-[#000000] text-center space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-[#FFCC00] text-[#000000] flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-9 h-9" />
        </div>
        <h3
          className="text-2xl md:text-3xl font-extrabold"
          style={{ fontFamily: "'Poppins', sans-serif" }}
        >
          Thank You, {formData.fullName}! Your Enquiry Is Received.
        </h3>
        <p className="text-neutral-300 max-w-xl mx-auto text-sm md:text-base leading-relaxed">
          We have recorded your <strong className="text-[#FFCC00]">{currentCfg.label}</strong>{' '}
          enquiry. Our team will review your objectives and respond promptly with clear next steps.
        </p>
        <div className="p-4 rounded-2xl bg-white/5 border border-white/10 max-w-md mx-auto text-left text-xs text-neutral-300 space-y-1">
          <div>
            <strong className="text-white">Selected Track:</strong> {currentCfg.label}
          </div>
          <div>
            <strong className="text-white">Email:</strong> {formData.email}
          </div>
          <div>
            <strong className="text-white">Phone:</strong> {formData.phone}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setSubmitted(false);
            setFormData({
              fullName: '',
              email: '',
              phone: '',
              organisationOrRole: '',
              goal: '',
              honeypot: '',
            });
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FFCC00] text-[#000000] font-extrabold text-sm hover:brightness-95 transition"
        >
          Submit Another Enquiry
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-3xl bg-white border-2 border-[#000000] shadow-xl overflow-hidden">
      <div className="grid grid-cols-2 lg:grid-cols-4 border-b-2 border-[#000000] bg-[#F7F7F7]">
        {['consulting', 'services', 'student', 'corporate'].map((key) => {
          const cfg = JOURNEY_CONFIG[key];
          const isActive = journey === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                setJourney(key);
                setErrors({});
              }}
              className={`px-4 py-4 text-left transition border-b-4 ${
                isActive
                  ? 'bg-white border-[#FFCC00] text-[#000000]'
                  : 'border-transparent text-neutral-600 hover:text-[#000000] hover:bg-white/70'
              }`}
            >
              <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                {cfg.badge}
              </div>
              <div className="text-sm font-extrabold mt-0.5">{cfg.label}</div>
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSubmit} noValidate className="p-6 md:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-block px-3 py-1 rounded-full bg-[#FFCC00] text-[#000000] text-xs font-extrabold">
            {currentCfg.badge}
          </span>
          <span className="text-xs text-neutral-500 font-medium">
            Practical guidance • Zero spam
          </span>
        </div>

        <input
          type="text"
          name="company_website_field"
          value={formData.honeypot}
          onChange={(e) => setFormData({ ...formData, honeypot: e.target.value })}
          tabIndex={-1}
          autoComplete="off"
          className="hidden"
          aria-hidden="true"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
              Full Name *
            </label>
            <input
              type="text"
              value={formData.fullName}
              onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
              placeholder="e.g., Aarav Patel"
              className="w-full px-4 py-3 rounded-xl border border-neutral-300 text-sm text-[#000000] focus:outline-none focus:border-[#000000] focus:ring-2 focus:ring-[#FFCC00]"
            />
            {errors.fullName && (
              <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" /> {errors.fullName}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
              Email Address *
            </label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="you@example.com"
              className="w-full px-4 py-3 rounded-xl border border-neutral-300 text-sm text-[#000000] focus:outline-none focus:border-[#000000] focus:ring-2 focus:ring-[#FFCC00]"
            />
            {errors.email && (
              <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" /> {errors.email}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
              Phone / WhatsApp Number *
            </label>
            <input
              type="tel"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              placeholder="+91 [Your Number]"
              className="w-full px-4 py-3 rounded-xl border border-neutral-300 text-sm text-[#000000] focus:outline-none focus:border-[#000000] focus:ring-2 focus:ring-[#FFCC00]"
            />
            {errors.phone && (
              <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" /> {errors.phone}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
              Role / Organisation
            </label>
            <input
              type="text"
              value={formData.organisationOrRole}
              onChange={(e) => setFormData({ ...formData, organisationOrRole: e.target.value })}
              placeholder={currentCfg.rolePlaceholder}
              className="w-full px-4 py-3 rounded-xl border border-neutral-300 text-sm text-[#000000] focus:outline-none focus:border-[#000000] focus:ring-2 focus:ring-[#FFCC00]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
            Your Objectives or Questions *
          </label>
          <textarea
            rows={3}
            value={formData.goal}
            onChange={(e) => setFormData({ ...formData, goal: e.target.value })}
            placeholder={currentCfg.goalPlaceholder}
            className="w-full px-4 py-3 rounded-xl border border-neutral-300 text-sm text-[#000000] focus:outline-none focus:border-[#000000] focus:ring-2 focus:ring-[#FFCC00]"
          />
          {errors.goal && (
            <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" /> {errors.goal}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-2">
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#FFCC00] text-[#000000] font-extrabold text-sm hover:brightness-95 transition shadow-sm"
          >
            <Send className="w-4 h-4" />
            <span>{currentCfg.cta}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setFormData((prev) => ({
                ...prev,
                goal: prev.goal || 'Hello, I would like to connect via WhatsApp.',
              }))
            }
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-neutral-300 text-xs font-bold text-[#000000] hover:bg-[#F7F7F7] transition"
          >
            <MessageSquare className="w-4 h-4 text-[#000000]" />
            <span>WhatsApp Enquiry ([Add Official Number])</span>
          </button>
        </div>
      </form>
    </div>
  );
};

// ----------------------------------------------------------------------------
// 8. HEADLESS CMS, TECHNICAL SEO & DEPLOYMENT BLUEPRINT MODAL
// ----------------------------------------------------------------------------
const ArchitectureBlueprintModal = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState('stack');
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Production Architecture and Headless CMS Blueprint"
    >
      <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[88vh] overflow-hidden flex flex-col border-2 border-[#000000] shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 bg-[#000000] text-white">
          <div className="flex items-center gap-2.5">
            <span className="p-1.5 rounded-lg bg-[#FFCC00] text-[#000000]">
              <Code2 className="w-4 h-4" />
            </span>
            <div>
              <h3 className="font-extrabold text-base">
                Production Architecture, Headless CMS & Technical SEO Blueprint
              </h3>
              <p className="text-xs text-neutral-400">
                Engineered for 95+ Lighthouse performance & effortless non-developer publishing
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-neutral-800 text-neutral-300 hover:text-white"
            aria-label="Close blueprint"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap gap-2 px-6 py-3 bg-[#F7F7F7] border-b border-neutral-200">
          {[
            { id: 'stack', label: '1. Tech Stack & Speed' },
            { id: 'cms', label: '2. Headless CMS Schema (Sanity)' },
            { id: 'seo', label: '3. Technical SEO & Schema.org' },
            { id: 'deploy', label: '4. Hosting & DNS Setup' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                activeTab === tab.id
                  ? 'bg-[#000000] text-[#FFCC00]'
                  : 'bg-white text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-sm text-neutral-800 leading-relaxed">
          {activeTab === 'stack' && (
            <>
              <div className="p-4 rounded-2xl bg-[#FFCC00]/20 border border-[#FFCC00]">
                <h4 className="font-extrabold text-[#000000]">
                  Recommended Production Stack: Next.js (App Router) + TypeScript + Tailwind CSS + Sanity CMS
                </h4>
                <p className="mt-1 text-neutral-800 text-xs">
                  Delivering static + incremental static regeneration (ISR) pages at the edge for
                  sub-second load speed on Indian 4G/5G mobile networks, with seamless future
                  expansion into an LMS or student portal.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl border border-neutral-200">
                  <div className="font-bold text-[#000000] flex items-center gap-2">
                    <Zap className="w-4 h-4" /> Core Web Vitals & Media Optimisation
                  </div>
                  <ul className="mt-2 space-y-1.5 text-xs text-neutral-700 list-disc pl-4">
                    <li>Zero heavy animation runtimes—GPU CSS transforms & IntersectionObserver</li>
                    <li>Brand typography loaded with <code>font-display: swap</code> (Poppins, Montserrat, Open Sans)</li>
                    <li>Batti Sir explainer delivered as compressed WebM/MP4 with poster & lazy loading</li>
                    <li>Privacy-conscious deferred loading for GA4, GTM, Meta Pixel & LinkedIn Insight Tag</li>
                  </ul>
                </div>
                <div className="p-4 rounded-2xl border border-neutral-200">
                  <div className="font-bold text-[#000000] flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4" /> Security & Form Protection
                  </div>
                  <ul className="mt-2 space-y-1.5 text-xs text-neutral-700 list-disc pl-4">
                    <li>Server-side schema validation + honeypot + rate limiting</li>
                    <li>All API tokens stored strictly in server environment variables</li>
                    <li>Strict CSP, HSTS and XSS headers enforced at CDN edge</li>
                  </ul>
                </div>
              </div>
            </>
          )}

          {activeTab === 'cms' && (
            <>
              <p className="text-xs text-neutral-700">
                Publish and update articles, course modules, case studies, Batti Sir tips and
                verified testimonials independently without developer involvement:
              </p>
              <pre className="p-4 rounded-2xl bg-[#000000] text-[#FFCC00] text-xs overflow-x-auto font-mono">
{`// sanity/schemaTypes/index.ts
export const schemaTypes = [
  'blogPost',        // Knowledge Hub articles, SEO metadata, takeaways
  'caseStudy',       // Verified client outcomes & before/after metrics
  'courseModule',    // 10-week syllabus modules, tools & deliverables
  'serviceOffering', // Consulting, Corporate & Execution pages
  'battiGyaanTip',   // Bite-sized mascot tips & category tags
  'testimonial',     // Verified student & client reviews
  'freeResource',    // Lead-magnet checklists & downloadable PDFs
  'siteSettings'     // Contact details, WhatsApp number & social profiles
];`}
              </pre>
            </>
          )}

          {activeTab === 'seo' && (
            <pre className="p-4 rounded-2xl bg-[#000000] text-neutral-200 text-xs overflow-x-auto font-mono">
{`{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "EducationalOrganization",
      "name": "ThinkWithM",
      "url": "https://thinkwithm.com",
      "slogan": "Marketing. Mindset. Mastery.",
      "founder": {
        "@type": "Person",
        "name": "Mukesh Singh Chouhan",
        "jobTitle": "Founder & Digital Marketing Strategist",
        "address": { "@type": "PostalAddress", "addressLocality": "Ahmedabad", "addressRegion": "Gujarat", "addressCountry": "IN" }
      }
    }
  ]
}`}
            </pre>
          )}

          {activeTab === 'deploy' && (
            <div className="p-4 rounded-2xl border border-neutral-200 text-xs text-neutral-700 space-y-2">
              <h4 className="font-extrabold text-[#000000] text-sm">
                Connecting thinkwithm.com to Production Hosting (Vercel / Cloudflare Pages)
              </h4>
              <ol className="space-y-1.5 list-decimal pl-4">
                <li>Deploy Git repository to Vercel (Mumbai <code>bom1</code> region) or Cloudflare Pages.</li>
                <li>Configure environment variables: <code>NEXT_PUBLIC_SANITY_PROJECT_ID</code>, <code>SANITY_API_READ_TOKEN</code>, and <code>RESEND_API_KEY</code>.</li>
                <li>Update DNS records for <strong>thinkwithm.com</strong>: <code>A</code> record to <code>76.76.21.21</code> and <code>www</code> <code>CNAME</code> to <code>cname.vercel-dns.com</code>.</li>
              </ol>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// 9. SINGLE FLOATING "BATTI SIR'S GYAAN" ASSISTANT WIDGET (NON-INTRUSIVE)
// ----------------------------------------------------------------------------
const FloatingBattiHelper = ({ onNavigate, reducedMotion }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [tipIndex, setTipIndex] = useState(0);

  const currentTip = BATTI_GYAAN_TIPS[tipIndex];

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end">
      {isOpen && (
        <div className="mb-3 w-80 sm:w-96 rounded-3xl bg-[#000000] text-white border-2 border-[#FFCC00] shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 bg-[#141414] border-b border-neutral-800">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FFCC00]" />
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#FFCC00]">
                Batti Sir’s Gyaan
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-neutral-400 hover:text-white p-1"
              aria-label="Close Gyaan drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-4">
            <div className="flex items-start gap-3">
              <BattiSirCharacter
                view="three-quarter"
                framing="half"
                pose="idea"
                bulbOn={true}
                size={84}
                reducedMotion={reducedMotion}
              />
              <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-[#FFCC00] text-[#000000]">
                  {currentTip.tag}
                </span>
                <p className="text-xs text-neutral-200 mt-2 leading-relaxed">
                  “{currentTip.quote}”
                </p>
                <div className="text-[11px] font-bold text-[#FFCC00] mt-1.5">
                  — {currentTip.action}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => setTipIndex((prev) => (prev + 1) % BATTI_GYAAN_TIPS.length)}
                className="text-xs font-bold text-neutral-300 hover:text-[#FFCC00] inline-flex items-center gap-1"
              >
                <Lightbulb className="w-3.5 h-3.5 text-[#FFCC00]" />
                <span>Next Tip</span>
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onNavigate('course');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold"
                >
                  Courses
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onNavigate('consulting');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#FFCC00] text-[#000000] text-[11px] font-extrabold"
                >
                  Consulting
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex items-center gap-2.5 pl-3 pr-4 py-2 rounded-full bg-[#000000] text-white border-2 border-[#FFCC00] shadow-xl hover:scale-105 transition-transform"
        aria-label="Open Batti Sir's Gyaan"
      >
        <div className="w-8 h-8 rounded-full bg-[#FFCC00] text-[#000000] flex items-center justify-center">
          <Lightbulb className="w-4 h-4 fill-[#000000]" />
        </div>
        <div className="text-left">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#FFCC00] leading-none">
            Batti Sir
          </div>
          <div className="text-xs font-extrabold leading-tight mt-0.5">
            {isOpen ? 'Close' : 'Daily Gyaan'}
          </div>
        </div>
      </button>
    </div>
  );
};

// ----------------------------------------------------------------------------
// 10. MAIN APPLICATION COMPONENT
// ----------------------------------------------------------------------------
export default function App() {
  const [activePage, setActivePage] = useState('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [servicesDropdownOpen, setServicesDropdownOpen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [blueprintOpen, setBlueprintOpen] = useState(false);

  // Interactive States
  const [dualDirection, setDualDirection] = useState('grow');
  const [activeCourseModule, setActiveCourseModule] = useState(0);
  const [activeFrameworkId, setActiveFrameworkId] = useState('local-service');
  const [openFaqIndex, setOpenFaqIndex] = useState(0);
  const [enquiryContext, setEnquiryContext] = useState({ journey: 'consulting', note: '' });
  const [corporateConfig, setCorporateConfig] = useState({
    teamSize: '10–25 Members',
    focus: 'AI-Powered Marketing & SEO',
    format: '2-Day Intensive Workshop',
  });

  // Load Brand Fonts (Poppins, Montserrat, Open Sans, Roboto)
  useEffect(() => {
    const linkId = 'thinkwithm-brand-fonts';
    if (!document.getElementById(linkId)) {
      const link = document.createElement('link');
      link.id = linkId;
      link.rel = 'stylesheet';
      link.href =
        'https://fonts.googleapis.com/css2?family=Montserrat:wght@500;700&family=Open+Sans:wght@400;600&family=Poppins:wght@500;600;800&family=Roboto:wght@400;500&display=swap';
      document.head.appendChild(link);
    }
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) setReducedMotion(true);
    const listener = (e) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', listener);
    return () => mq.removeEventListener?.('change', listener);
  }, []);

  const navigateTo = useCallback((page, options = {}) => {
    if (options.journey || options.note) {
      setEnquiryContext({
        journey: options.journey || 'consulting',
        note: options.note || '',
      });
    }
    setActivePage(page);
    setMobileMenuOpen(false);
    setServicesDropdownOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const activeFramework =
    SAMPLE_FRAMEWORKS.find((f) => f.id === activeFrameworkId) || SAMPLE_FRAMEWORKS[0];

  const PAGE_LABELS = {
    home: 'Home',
    about: 'About & Founder',
    course: 'Digital Marketing Training',
    consulting: 'Business Growth & Consulting',
    corporate: 'Corporate Training',
    services: 'Digital Marketing Services',
    insights: "Knowledge Hub & Batti Sir's Gyaan",
    contact: 'Contact & Enquiries',
    privacy: 'Privacy & Cookie Policy',
    terms: 'Terms & Conditions',
  };

  return (
    <div
      className="min-h-screen bg-white text-[#000000] selection:bg-[#FFCC00] selection:text-[#000000]"
      style={{ fontFamily: "'Open Sans', 'Roboto', system-ui, sans-serif" }}
    >
      {/* ====================================================================
          STICKY HEADER NAVIGATION (OFFICIAL LOGO TOP-LEFT, CLEAN NAV ITEMS)
         ==================================================================== */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-200">
        {/* Top Utility Bar */}
        <div className="bg-[#000000] text-white text-xs px-4 py-1.5">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-[#FFCC00]" />
              <span className="font-medium text-neutral-200">
                Ahmedabad, India • <strong className="text-[#FFCC00]">Marketing. Mindset. Mastery.</strong>
              </span>
            </div>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setBlueprintOpen(true)}
                className="text-neutral-300 hover:text-[#FFCC00] inline-flex items-center gap-1 font-medium transition"
              >
                <Database className="w-3.5 h-3.5 text-[#FFCC00]" />
                <span>CMS & Tech Architecture</span>
              </button>
              <button
                type="button"
                onClick={() => setReducedMotion((r) => !r)}
                className="text-neutral-300 hover:text-white inline-flex items-center gap-1 font-medium transition"
              >
                {reducedMotion ? <EyeOff className="w-3.5 h-3.5 text-[#FFCC00]" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{reducedMotion ? 'Motion: Reduced' : 'Motion: On'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Main Header Row */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between">
          {/* Header Menu: ONLY the ThinkWithM Icon Emblem (thinkwithm icon logo.pdf) */}
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="inline-flex items-center justify-center rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#FFCC00]"
            aria-label="ThinkWithM Home"
            title="ThinkWithM"
          >
            <ThinkWithMLogo variant="compactIcon" size="md" />
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Primary Navigation">
            <button
              type="button"
              onClick={() => navigateTo('home')}
              className={`px-3.5 py-2 rounded-xl text-sm font-bold transition ${
                activePage === 'home'
                  ? 'bg-[#000000] text-[#FFCC00]'
                  : 'text-neutral-800 hover:bg-[#F7F7F7]'
              }`}
            >
              Home
            </button>

            <button
              type="button"
              onClick={() => navigateTo('about')}
              className={`px-3.5 py-2 rounded-xl text-sm font-bold transition ${
                activePage === 'about'
                  ? 'bg-[#000000] text-[#FFCC00]'
                  : 'text-neutral-800 hover:bg-[#F7F7F7]'
              }`}
            >
              About & Founder
            </button>

            {/* Offerings Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setServicesDropdownOpen(true)}
              onMouseLeave={() => setServicesDropdownOpen(false)}
            >
              <button
                type="button"
                onClick={() => setServicesDropdownOpen((o) => !o)}
                className={`px-3.5 py-2 rounded-xl text-sm font-bold inline-flex items-center gap-1.5 transition ${
                  ['course', 'consulting', 'corporate', 'services'].includes(activePage)
                    ? 'bg-[#000000] text-[#FFCC00]'
                    : 'text-neutral-800 hover:bg-[#F7F7F7]'
                }`}
                aria-expanded={servicesDropdownOpen}
              >
                <span>Offerings</span>
                <ChevronDown className="w-4 h-4" />
              </button>

              {servicesDropdownOpen && (
                <div className="absolute left-0 mt-1 w-80 rounded-2xl bg-white border-2 border-[#000000] shadow-2xl p-2 space-y-1 z-50">
                  <button
                    type="button"
                    onClick={() => navigateTo('consulting')}
                    className="w-full text-left p-3 rounded-xl hover:bg-[#F7F7F7] transition flex items-start gap-3"
                  >
                    <span className="p-2 rounded-lg bg-[#000000] text-[#FFCC00] shrink-0">
                      <Compass className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-sm font-extrabold text-[#000000]">
                        Business Growth & Consulting
                      </div>
                      <div className="text-xs text-neutral-600">
                        Turn business chaos into structured growth
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateTo('services')}
                    className="w-full text-left p-3 rounded-xl hover:bg-[#F7F7F7] transition flex items-start gap-3"
                  >
                    <span className="p-2 rounded-lg bg-[#F7F7F7] text-[#000000] border border-neutral-300 shrink-0">
                      <TrendingUp className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-sm font-extrabold text-[#000000]">
                        Digital Marketing Services
                      </div>
                      <div className="text-xs text-neutral-600">
                        Strategy-led SEO, PPC, Social & Analytics
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateTo('course')}
                    className="w-full text-left p-3 rounded-xl hover:bg-[#F7F7F7] transition flex items-start gap-3"
                  >
                    <span className="p-2 rounded-lg bg-[#FFCC00] text-[#000000] shrink-0">
                      <GraduationCap className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-sm font-extrabold text-[#000000]">
                        Digital Marketing Training
                      </div>
                      <div className="text-xs text-neutral-600">
                        Live projects & mentorship for career mastery
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateTo('corporate')}
                    className="w-full text-left p-3 rounded-xl hover:bg-[#F7F7F7] transition flex items-start gap-3"
                  >
                    <span className="p-2 rounded-lg bg-[#F7F7F7] text-[#000000] border border-neutral-300 shrink-0">
                      <Users className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-sm font-extrabold text-[#000000]">
                        Corporate Training
                      </div>
                      <div className="text-xs text-neutral-600">
                        Customised workshops for teams & institutions
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => navigateTo('insights')}
              className={`px-3.5 py-2 rounded-xl text-sm font-bold transition ${
                activePage === 'insights'
                  ? 'bg-[#000000] text-[#FFCC00]'
                  : 'text-neutral-800 hover:bg-[#F7F7F7]'
              }`}
            >
              Knowledge Hub
            </button>

            <button
              type="button"
              onClick={() => navigateTo('contact')}
              className={`px-3.5 py-2 rounded-xl text-sm font-bold transition ${
                activePage === 'contact'
                  ? 'bg-[#000000] text-[#FFCC00]'
                  : 'text-neutral-800 hover:bg-[#F7F7F7]'
              }`}
            >
              Contact
            </button>
          </nav>

          {/* Clean Action-Focused CTA (No Repetitive Logo/Mascot/Brand Name) */}
          <div className="hidden lg:flex items-center">
            <button
              type="button"
              onClick={() => navigateTo('contact', { journey: 'consulting' })}
              className="px-5 py-2.5 rounded-xl bg-[#FFCC00] text-[#000000] font-extrabold text-sm hover:brightness-95 transition shadow-sm"
            >
              Book Consultation
            </button>
          </div>

          {/* Mobile Drawer Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((m) => !m)}
            className="lg:hidden p-2.5 rounded-xl border border-neutral-300 text-[#000000]"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-white border-t border-neutral-200 px-4 py-5 space-y-2 shadow-xl">
            {[
              { id: 'home', label: 'Home' },
              { id: 'about', label: 'About & Founder' },
              { id: 'consulting', label: '01. Business Growth & Consulting' },
              { id: 'services', label: '02. Digital Marketing Services' },
              { id: 'course', label: '03. Digital Marketing Training' },
              { id: 'corporate', label: '04. Corporate Training' },
              { id: 'insights', label: 'Knowledge Hub & Gyaan' },
              { id: 'contact', label: 'Contact & Enquiries' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`w-full text-left px-4 py-3 rounded-xl text-sm font-bold ${
                  activePage === item.id
                    ? 'bg-[#000000] text-[#FFCC00]'
                    : 'text-[#000000] hover:bg-[#F7F7F7]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Breadcrumbs for Inner Pages */}
      {activePage !== 'home' && (
        <div className="bg-[#F7F7F7] border-b border-neutral-200 px-4 sm:px-6 lg:px-8 py-3">
          <div className="max-w-7xl mx-auto flex items-center gap-2 text-xs font-semibold text-neutral-600">
            <button
              type="button"
              onClick={() => navigateTo('home')}
              className="hover:text-[#000000] underline"
            >
              Home
            </button>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-[#000000] font-bold">{PAGE_LABELS[activePage]}</span>
          </div>
        </div>
      )}

      {/* ====================================================================
          PAGE 1: HOMEPAGE (CLEAN HIERARCHY, ZERO REPETITIVE CTA CLUTTER)
         ==================================================================== */}
      {activePage === 'home' && (
        <main>
          {/* 1. HERO SECTION */}
          <section className="relative overflow-hidden bg-white border-b border-neutral-200 pt-10 pb-16 md:pt-16 md:pb-22">
            {/* Subtle Architectural Grid */}
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.4]"
              style={{
                backgroundImage:
                  'linear-gradient(to right, #efefef 1px, transparent 1px), linear-gradient(to bottom, #efefef 1px, transparent 1px)',
                backgroundSize: '48px 48px',
              }}
            />

            <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
                {/* Left Column: Crisp Editorial Headlines & Clean Action CTAs */}
                <div className="lg:col-span-7 space-y-6">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#000000] text-white text-xs font-bold tracking-wide">
                    <span className="w-2 h-2 rounded-full bg-[#FFCC00]" />
                    <span>Marketing. Mindset. Mastery.</span>
                  </div>

                  <h1
                    className="text-4xl sm:text-5xl lg:text-[56px] font-extrabold tracking-tight text-[#000000] leading-[1.08]"
                    style={{ fontFamily: "'Poppins', sans-serif" }}
                  >
                    Simplify Digital Marketing.{' '}
                    <span className="relative inline-block">
                      <span className="relative z-10">Master Growth.</span>
                      <span
                        className="absolute left-0 bottom-1.5 w-full h-3.5 bg-[#FFCC00] -z-0 rounded-sm"
                        aria-hidden="true"
                      />
                    </span>
                  </h1>

                  <p className="text-base sm:text-lg text-neutral-700 max-w-2xl leading-relaxed">
                    Scale your business beyond scattered tactics with strategic growth consulting
                    and digital marketing services, or build a high-growth career through practical
                    education—led by <strong>Mukesh Singh Chouhan</strong> (14+ years of industry
                    leadership).
                  </p>

                  {/* Clean, Non-Repetitive Action CTAs */}
                  <div className="flex flex-wrap items-center gap-3.5 pt-2">
                    <button
                      type="button"
                      onClick={() => navigateTo('consulting')}
                      className="inline-flex items-center gap-2 px-6 py-4 rounded-2xl bg-[#FFCC00] text-[#000000] font-extrabold text-sm sm:text-base hover:brightness-95 transition shadow-sm"
                    >
                      <span>Book Strategy Audit</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => navigateTo('services')}
                      className="inline-flex items-center gap-2 px-6 py-4 rounded-2xl bg-[#000000] text-white font-extrabold text-sm sm:text-base hover:bg-neutral-800 transition shadow-sm"
                    >
                      <span>Explore Marketing Services</span>
                    </button>
                    <button type="button" onClick={() => navigateTo('course')} className="text-sm font-extrabold text-[#000000] hover:underline px-1 py-2">Explore Training</button>
                  </div>

                  {/* Credibility Micro-Strip */}
                  <div className="pt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm font-bold text-neutral-800">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-[#000000] fill-[#FFCC00]" />
                      14+ Years Experience
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-[#000000] fill-[#FFCC00]" />
                      200+ Businesses Helped
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-[#000000] fill-[#FFCC00]" />
                      1,000+ Students & Professionals Mentored
                    </span>
                  </div>
                </div>

                {/* Right Column: Official Full-Body Batti Sir Interactive Stage Card */}
                <div className="lg:col-span-5">
                  <div className="relative rounded-3xl bg-[#F7F7F7] border-2 border-[#000000] p-6 sm:p-7 shadow-xl">
                    <BattiHeroActor reducedMotion={reducedMotion} />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 2. BRAND PHILOSOPHY & VALUE PROPOSITION */}
          <section className="py-16 md:py-20 bg-[#F7F7F7] border-b border-neutral-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                <div className="lg:col-span-5">
                  <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-neutral-500">
                    Our Philosophy
                  </span>
                  <h2
                    className="text-3xl sm:text-4xl font-extrabold text-[#000000] mt-2 leading-tight"
                    style={{ fontFamily: "'Montserrat', sans-serif" }}
                  >
                    Strategic Clarity Over Industry Noise.
                  </h2>
                </div>
                <div className="lg:col-span-7 space-y-4 text-neutral-700 text-base leading-relaxed">
                  <p>
                    Digital marketing has become needlessly complicated—filled with buzzwords,
                    vanity metrics and short-lived hacks. We exist to replace confusion with
                    structured, repeatable clarity.
                  </p>
                  <p>
                    Combining the analytical rigour of a <strong>growth consultancy</strong> with
                    the hands-on mentorship of a <strong>modern digital education platform</strong>,
                    every engagement is designed around practical capability and measurable business
                    outcomes.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 3. BATTI SIR 30-SECOND INTERACTIVE EXPLAINER STAGE */}
          <section id="batti-explainer" className="scroll-mt-24 py-16 md:py-24 bg-white">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
              <div className="text-center max-w-3xl mx-auto space-y-3">
                <span className="inline-block px-3.5 py-1 rounded-full bg-[#FFCC00] text-[#000000] text-xs font-extrabold uppercase tracking-wider">
                  Interactive Walkthrough
                </span>
                <h2
                  className="text-3xl sm:text-4xl font-extrabold text-[#000000]"
                  style={{ fontFamily: "'Montserrat', sans-serif" }}
                >
                  Our Services Explained in 30 Seconds
                </h2>
                <p className="text-neutral-600 text-sm sm:text-base">
                  Press play, scrub the timeline, or click any scene chapter to explore our
                  business growth consulting, digital marketing services and training.
                </p>
              </div>

              <BattiSirExplainerStage reducedMotion={reducedMotion} onNavigate={navigateTo} />
            </div>
          </section>

          {/* 4. TWO MAIN BUSINESS DIRECTIONS: LEARN VS GROW SWITCHER */}
          <section className="py-16 md:py-20 bg-[#F7F7F7] border-y border-neutral-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-neutral-500">
                    Two Paths to Growth
                  </span>
                  <h2
                    className="text-3xl sm:text-4xl font-extrabold text-[#000000] mt-2"
                    style={{ fontFamily: "'Montserrat', sans-serif" }}
                  >
                    Choose Your Direction: Grow or Learn
                  </h2>
                </div>

                <div className="inline-flex p-1.5 rounded-2xl bg-white border-2 border-[#000000] shadow-sm">
                  <button
                    type="button"
                    onClick={() => setDualDirection('grow')}
                    className={`px-5 py-2.5 rounded-xl text-sm font-extrabold transition ${
                      dualDirection === 'grow'
                        ? 'bg-[#000000] text-[#FFCC00]'
                        : 'text-neutral-700 hover:text-[#000000]'
                    }`}
                  >
                    A. Business Growth & Consulting
                  </button>
                  <button
                    type="button"
                    onClick={() => setDualDirection('learn')}
                    className={`px-5 py-2.5 rounded-xl text-sm font-extrabold transition ${
                      dualDirection === 'learn'
                        ? 'bg-[#000000] text-[#FFCC00]'
                        : 'text-neutral-700 hover:text-[#000000]'
                    }`}
                  >
                    B. Digital Marketing Education
                  </button>
                </div>
              </div>

              {dualDirection === 'learn' ? (
                <div className="rounded-3xl bg-white border-2 border-[#000000] p-6 md:p-10 shadow-lg grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-8 space-y-4">
                    <span className="px-3 py-1 rounded-full bg-[#FFCC00] text-[#000000] text-xs font-extrabold">
                      Direction B • Practical Education
                    </span>
                    <h3 className="text-2xl sm:text-3xl font-extrabold text-[#000000]">
                      Build Real Digital Marketing Capability—Not Just a Certificate
                    </h3>
                    <p className="text-neutral-700 leading-relaxed">
                      Designed for students, job seekers, working professionals and corporate
                      teams. Every module pairs strategic frameworks with live execution across SEO,
                      Google Ads, Social Media, Analytics and AI workflows.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                      {[
                        'Live Website & Campaign Assignments',
                        'Direct Mentorship by Mukesh Singh Chouhan',
                        'AI-Powered Marketing Workflows',
                        'Portfolio & Career Guidance',
                      ].map((item) => (
                        <div key={item} className="flex items-center gap-2 text-sm font-semibold">
                          <CheckCircle2 className="w-4 h-4 text-[#000000] fill-[#FFCC00] shrink-0" />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                    <div className="pt-3 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => navigateTo('course')}
                        className="px-5 py-3 rounded-xl bg-[#000000] text-white font-bold text-sm hover:bg-neutral-800 transition inline-flex items-center gap-2"
                      >
                        <span>View Individual Course</span>
                        <ArrowRight className="w-4 h-4 text-[#FFCC00]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateTo('corporate')}
                        className="px-5 py-3 rounded-xl border-2 border-[#000000] text-[#000000] font-bold text-sm hover:bg-[#F7F7F7] transition"
                      >
                        Explore Corporate Training
                      </button>
                    </div>
                  </div>
                  <div className="lg:col-span-4 bg-[#000000] text-white rounded-2xl p-6 space-y-3 border border-neutral-800">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-[#FFCC00]">
                      Outcome Focus
                    </div>
                    <div className="text-3xl font-extrabold text-white">1,000+</div>
                    <p className="text-sm text-neutral-300 leading-relaxed">
                      Students and working professionals mentored with hands-on execution skills.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-3xl bg-white border-2 border-[#000000] p-6 md:p-10 shadow-lg grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-8 space-y-4">
                    <span className="px-3 py-1 rounded-full bg-[#FFCC00] text-[#000000] text-xs font-extrabold">
                      Direction A • Strategic Growth
                    </span>
                    <h3 className="text-2xl sm:text-3xl font-extrabold text-[#000000]">
                      Turn Business Chaos into Structured, Measurable Growth
                    </h3>
                    <p className="text-neutral-700 leading-relaxed">
                      Built for start-ups, SMEs, local businesses and e-commerce brands tired of
                      wasted ad spend. We diagnose funnel bottlenecks, sharpen positioning and guide
                      high-ROI execution.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                      {[
                        '360° Digital Marketing & Funnel Audits',
                        'Lead Generation & Customer Acquisition',
                        'Conversion Rate Optimisation (CRO)',
                        'Strategy-Led SEO, PPC & Analytics',
                      ].map((item) => (
                        <div key={item} className="flex items-center gap-2 text-sm font-semibold">
                          <CheckCircle2 className="w-4 h-4 text-[#000000] fill-[#FFCC00] shrink-0" />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                    <div className="pt-3 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => navigateTo('consulting')}
                        className="px-5 py-3 rounded-xl bg-[#000000] text-white font-bold text-sm hover:bg-neutral-800 transition inline-flex items-center gap-2"
                      >
                        <span>Explore Business Consulting</span>
                        <ArrowRight className="w-4 h-4 text-[#FFCC00]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateTo('services')}
                        className="px-5 py-3 rounded-xl border-2 border-[#000000] text-[#000000] font-bold text-sm hover:bg-[#F7F7F7] transition"
                      >
                        View Execution Services
                      </button>
                    </div>
                  </div>
                  <div className="lg:col-span-4 bg-[#000000] text-white rounded-2xl p-6 space-y-3 border border-neutral-800">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-[#FFCC00]">
                      Track Record
                    </div>
                    <div className="text-3xl font-extrabold text-white">200+</div>
                    <p className="text-sm text-neutral-300 leading-relaxed">
                      Businesses guided with clear growth roadmaps—never bloated vanity packages.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* 5. THREE PRIMARY SERVICE PILLARS */}
          <section className="py-12 md:py-16 bg-white">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-7">
              <div className="max-w-3xl">
                <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-neutral-500">
                  Core Offerings
                </span>
                <h2
                  className="text-3xl sm:text-4xl font-extrabold text-[#000000] mt-2"
                  style={{ fontFamily: "'Montserrat', sans-serif" }}
                >
                  Four Pillars Built for Long-Term Growth
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 xl:gap-5">
                {CORE_PILLARS.map((pillar) => {
                  const Icon = pillar.icon;
                  const isFeatured = pillar.id === 'consulting';
                  return (
                    <div
                      key={pillar.id}
                      className={`group rounded-3xl p-5 xl:p-6 flex flex-col justify-between border-2 transition-all duration-300 hover:-translate-y-1.5 ${
                        isFeatured
                          ? 'bg-[#000000] text-white border-[#000000] shadow-2xl'
                          : 'bg-white text-[#000000] border-neutral-200 hover:border-[#000000] shadow-sm hover:shadow-xl'
                      }`}
                    >
                      <div className="space-y-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-[11px] font-extrabold uppercase tracking-wide px-2.5 py-1 rounded-full ${
                              isFeatured
                                ? 'bg-[#FFCC00] text-[#000000]'
                                : 'bg-[#F7F7F7] text-[#000000]'
                            }`}
                          >
                            {pillar.badge}
                          </span>
                          <div
                            className={`w-9 h-9 shrink-0 rounded-xl flex items-center justify-center transition-transform group-hover:rotate-6 ${
                              isFeatured
                                ? 'bg-white/10 text-[#FFCC00]'
                                : 'bg-[#000000] text-[#FFCC00]'
                            }`}
                          >
                            <Icon className="w-5 h-5" />
                          </div>
                        </div>

                        <div>
                          <h3 className="text-xl leading-tight font-extrabold lg:min-h-[50px]">{pillar.title}</h3>
                          <p
                            className={`text-sm font-semibold mt-1.5 leading-snug lg:min-h-[42px] ${
                              isFeatured ? 'text-[#FFCC00]' : 'text-neutral-700'
                            }`}
                          >
                            {pillar.subtitle}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-current/10 space-y-2">
                          <div
                            className={`text-xs font-bold uppercase tracking-wider ${
                              isFeatured ? 'text-neutral-400' : 'text-neutral-500'
                            }`}
                          >
                            Key focus areas
                          </div>
                          <ul className="space-y-2">
                            {pillar.highlights.map((h) => (
                              <li key={h} className="flex items-start gap-2 text-sm font-medium leading-snug">
                                <Check className="w-4 h-4 text-[#FFCC00] shrink-0 mt-0.5" />
                                <span>{h}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="pt-5">
                        <button
                          type="button"
                          onClick={() => navigateTo(pillar.route)}
                          className={`w-full py-3 px-3 rounded-xl font-extrabold text-sm leading-snug inline-flex items-center justify-center gap-1.5 transition ${
                            isFeatured
                              ? 'bg-[#FFCC00] text-[#000000] hover:brightness-95'
                              : 'bg-[#000000] text-white hover:bg-neutral-800'
                          }`}
                        >
                          <span>{pillar.ctaLabel}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 6. SUPPORTING DIGITAL MARKETING SERVICES OVERVIEW */}
          <section className="py-16 md:py-20 bg-[#F7F7F7] border-y border-neutral-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-neutral-500">
                    Digital Marketing Execution
                  </span>
                  <h2
                    className="text-3xl font-extrabold text-[#000000] mt-2"
                    style={{ fontFamily: "'Montserrat', sans-serif" }}
                  >
                    Strategy-Led Digital Marketing Services
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('services')}
                  className="inline-flex items-center gap-2 text-sm font-extrabold text-[#000000] hover:underline"
                >
                  <span>Explore Execution Services</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {SUPPORTING_SERVICES.map((srv) => {
                  const Icon = srv.icon;
                  return (
                    <div
                      key={srv.title}
                      className="rounded-2xl bg-white p-6 border border-neutral-200 hover:border-[#000000] transition group"
                    >
                      <div className="w-10 h-10 rounded-xl bg-[#F7F7F7] group-hover:bg-[#FFCC00] text-[#000000] flex items-center justify-center transition">
                        <Icon className="w-5 h-5" />
                      </div>
                      <h3 className="text-lg font-extrabold text-[#000000] mt-4">{srv.title}</h3>
                      <p className="text-sm text-neutral-600 mt-1.5 leading-relaxed">{srv.desc}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 7 & 8 & 9. CREDIBILITY COUNTERS + FOUNDER + WHY CHOOSE US */}
          <section className="py-16 md:py-24 bg-white">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
              {/* Credibility Counters */}
              <div className="rounded-3xl bg-[#000000] text-white p-8 md:p-12 grid grid-cols-1 md:grid-cols-3 gap-8">
                {BRAND_STATS.map((stat) => (
                  <div key={stat.id} className="space-y-2 border-l-4 border-[#FFCC00] pl-5">
                    <div
                      className="text-4xl sm:text-5xl font-extrabold text-[#FFCC00]"
                      style={{ fontFamily: "'Poppins', sans-serif" }}
                    >
                      <AnimatedCounter
                        target={stat.value}
                        suffix={stat.suffix}
                        reducedMotion={reducedMotion}
                      />
                    </div>
                    <div className="text-lg font-bold text-white">{stat.label}</div>
                    <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed">
                      {stat.detail}
                    </p>
                  </div>
                ))}
              </div>

              {/* Founder Introduction */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                <div className="lg:col-span-5">
                  <div className="rounded-3xl bg-[#F7F7F7] border-2 border-[#000000] p-7 space-y-5">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-2xl bg-[#000000] text-[#FFCC00] flex items-center justify-center font-extrabold text-2xl shrink-0">
                        MC
                      </div>
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                          Founder & Lead Mentor
                        </span>
                        <h3 className="text-xl font-extrabold text-[#000000]">
                          Mukesh Singh Chouhan
                        </h3>
                        <p className="text-xs text-neutral-600 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3.5 h-3.5" /> Ahmedabad, Gujarat, India
                        </p>
                      </div>
                    </div>

                    <p className="text-sm text-neutral-700 leading-relaxed">
                      Digital Marketing Manager & Growth Strategist with <strong>14 years</strong>{' '}
                      of hands-on experience managing multi-channel campaigns, leading marketing
                      teams and mentoring over 1,000 students and professionals.
                    </p>

                    <div className="flex flex-wrap gap-2">
                      {['SEO', 'Google Ads & PPC', 'Social Media', 'Content Strategy', 'GA4 Analytics', 'Team Leadership'].map(
                        (skill) => (
                          <span
                            key={skill}
                            className="px-3 py-1 rounded-lg bg-white border border-neutral-300 text-xs font-bold text-[#000000]"
                          >
                            {skill}
                          </span>
                        )
                      )}
                    </div>

                    <div className="pt-2 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => navigateTo('about')}
                        className="px-4 py-2.5 rounded-xl bg-[#000000] text-white text-xs font-bold hover:bg-neutral-800 transition"
                      >
                        Read Founder Background
                      </button>
                      <a
                        href="https://www.linkedin.com/in/mchouhan8120/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-neutral-300 text-xs font-bold text-[#000000] hover:bg-white transition"
                      >
                        <Linkedin className="w-3.5 h-3.5" />
                        <span>LinkedIn Profile</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>

                {/* Why Choose Us Differentiators */}
                <div className="lg:col-span-7 space-y-6">
                  <div>
                    <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-neutral-500">
                      The Difference
                    </span>
                    <h2
                      className="text-3xl sm:text-4xl font-extrabold text-[#000000] mt-2"
                      style={{ fontFamily: "'Montserrat', sans-serif" }}
                    >
                      Practical Clarity Over Industry Noise
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[
                      {
                        title: 'Practitioner-Led, Not Textbook-Led',
                        desc: 'Every lesson and audit comes from 14 years of real campaign management—not recycled slides.',
                      },
                      {
                        title: 'Problem-Solving Over Package Selling',
                        desc: 'We diagnose your actual growth bottleneck first instead of pushing pre-packaged retainers.',
                      },
                      {
                        title: 'AI + Fundamentals Together',
                        desc: 'Master timeless marketing psychology alongside modern AI workflows and GA4 measurement.',
                      },
                      {
                        title: 'Simplified Mental Models',
                        desc: 'Complex algorithms and funnels broken down into memorable, actionable frameworks.',
                      },
                    ].map((point) => (
                      <div
                        key={point.title}
                        className="p-5 rounded-2xl bg-[#F7F7F7] border border-neutral-200 space-y-1.5"
                      >
                        <div className="w-2.5 h-2.5 rounded-full bg-[#FFCC00] ring-4 ring-[#000000]" />
                        <h4 className="font-extrabold text-base text-[#000000] pt-2">{point.title}</h4>
                        <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
                          {point.desc}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 10. INTERACTIVE CASE FRAMEWORKS & BEFORE/AFTER VISUALISER */}
          <section className="py-16 md:py-20 bg-[#F7F7F7] border-y border-neutral-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-neutral-500">
                    Strategic Frameworks
                  </span>
                  <h2
                    className="text-3xl font-extrabold text-[#000000] mt-2"
                    style={{ fontFamily: "'Montserrat', sans-serif" }}
                  >
                    How We Transform Marketing Systems
                  </h2>
                </div>
                <span className="text-xs font-medium text-neutral-500">
                  *Illustrative transformation frameworks (verified client case studies publishable via CMS)
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {SAMPLE_FRAMEWORKS.map((fw) => (
                  <button
                    key={fw.id}
                    type="button"
                    onClick={() => setActiveFrameworkId(fw.id)}
                    className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition ${
                      activeFrameworkId === fw.id
                        ? 'bg-[#000000] text-[#FFCC00]'
                        : 'bg-white text-[#000000] border border-neutral-300 hover:border-[#000000]'
                    }`}
                  >
                    {fw.category}
                  </button>
                ))}
              </div>

              <div className="rounded-3xl bg-white border-2 border-[#000000] p-6 md:p-8 shadow-md grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-7 space-y-4">
                  <span className="px-3 py-1 rounded-full bg-[#FFCC00] text-[#000000] text-xs font-extrabold">
                    {activeFramework.context}
                  </span>
                  <h3 className="text-2xl font-extrabold text-[#000000]">{activeFramework.title}</h3>
                  <p className="text-sm text-neutral-700 leading-relaxed">
                    <strong>The Challenge:</strong> {activeFramework.challenge}
                  </p>
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                      Strategic Intervention
                    </div>
                    {activeFramework.intervention.map((step, i) => (
                      <div key={i} className="flex items-start gap-2.5 text-sm text-[#000000]">
                        <CheckCircle2 className="w-4 h-4 text-[#000000] fill-[#FFCC00] shrink-0 mt-0.5" />
                        <span>{step}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Flat Brand-Compliant Before/After Bar Comparison */}
                <div className="lg:col-span-5 rounded-2xl bg-[#000000] text-white p-6 space-y-5">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-[#FFCC00]">
                    {activeFramework.visualMetric.label}
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between text-xs text-neutral-400">
                      <span>Before: {activeFramework.visualMetric.beforeLabel}</span>
                      <span>{activeFramework.visualMetric.beforeScore}%</span>
                    </div>
                    <div className="h-3 rounded-full bg-neutral-800 overflow-hidden">
                      <div
                        className="h-full bg-neutral-500 rounded-full transition-all duration-500"
                        style={{ width: `${activeFramework.visualMetric.beforeScore}%` }}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold text-[#FFCC00]">
                      <span>After: {activeFramework.visualMetric.afterLabel}</span>
                      <span>{activeFramework.visualMetric.afterScore}%</span>
                    </div>
                    <div className="h-3 rounded-full bg-neutral-800 overflow-hidden">
                      <div
                        className="h-full bg-[#FFCC00] rounded-full transition-all duration-500"
                        style={{ width: `${activeFramework.visualMetric.afterScore}%` }}
                      />
                    </div>
                  </div>

                  <p className="text-xs text-neutral-400 pt-1">
                    Want to apply this structure to your business?{' '}
                    <button
                      type="button"
                      onClick={() => navigateTo('consulting')}
                      className="text-[#FFCC00] font-bold underline"
                    >
                      Book a diagnostic session
                    </button>
                    .
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 11 & 12. KNOWLEDGE HUB + VERIFIED TESTIMONIAL SLOTS */}
          <section className="py-16 md:py-24 bg-white">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
              <div className="space-y-8">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div>
                    <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-neutral-500">
                      Knowledge Hub
                    </span>
                    <h2
                      className="text-3xl font-extrabold text-[#000000] mt-2"
                      style={{ fontFamily: "'Montserrat', sans-serif" }}
                    >
                      Practical Insights, Zero Fluff
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateTo('insights')}
                    className="inline-flex items-center gap-2 text-sm font-extrabold text-[#000000] hover:underline"
                  >
                    <span>Visit Knowledge Hub</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {KNOWLEDGE_ARTICLES.map((art) => (
                    <article
                      key={art.id}
                      className="rounded-2xl border border-neutral-200 p-6 flex flex-col justify-between hover:border-[#000000] transition"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="px-2.5 py-1 rounded-md bg-[#FFCC00] text-[#000000]">
                            {art.category}
                          </span>
                          <span className="text-neutral-500">{art.readTime}</span>
                        </div>
                        <h3 className="text-lg font-extrabold text-[#000000] leading-snug">
                          {art.title}
                        </h3>
                        <p className="text-sm text-neutral-600 leading-relaxed">{art.excerpt}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigateTo('insights')}
                        className="mt-5 inline-flex items-center gap-1.5 text-xs font-extrabold text-[#000000] hover:underline"
                      >
                        <span>Read Key Takeaways</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </article>
                  ))}
                </div>
              </div>

              {/* CMS-Managed Verified Testimonials Slots */}
              <div className="rounded-3xl bg-[#F7F7F7] border border-neutral-200 p-6 md:p-10 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
                      Student & Client Feedback
                    </span>
                    <h3 className="text-2xl font-extrabold text-[#000000] mt-1">
                      Verified Voices from Our Learners & Consulting Partners
                    </h3>
                  </div>
                  <span className="text-xs font-semibold px-3 py-1 rounded-full bg-white border border-neutral-300 text-neutral-700">
                    CMS-Managed Verified Slots
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {[
                    {
                      role: 'Digital Marketing Cohort Alumnus',
                      placeholderName: '[Verified Student Testimonial — Publish via CMS]',
                      note: 'Ready to display verified student feedback, LinkedIn link and career transition outcome once uploaded in Sanity CMS.',
                    },
                    {
                      role: 'Business Consulting Partner',
                      placeholderName: '[Verified Founder Testimonial — Publish via CMS]',
                      note: 'Ready to display verified business owner review and consulting engagement summary without fabricated claims.',
                    },
                    {
                      role: 'Corporate Workshop Participant',
                      placeholderName: '[Verified Corporate Lead — Publish via CMS]',
                      note: 'Ready to display verified L&D or marketing team feedback from corporate training sessions.',
                    },
                  ].map((slot, i) => (
                    <div
                      key={i}
                      className="rounded-2xl bg-white p-5 border border-dashed border-neutral-400 space-y-2.5"
                    >
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#000000] bg-[#FFCC00] px-2.5 py-0.5 rounded">
                        {slot.role}
                      </span>
                      <div className="font-bold text-sm text-[#000000]">{slot.placeholderName}</div>
                      <p className="text-xs text-neutral-600 leading-relaxed">{slot.note}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* 13. FAQ ACCORDION */}
          <section className="py-16 md:py-20 bg-[#F7F7F7] border-t border-neutral-200">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
              <div className="text-center space-y-2">
                <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-neutral-500">
                  Clarity First
                </span>
                <h2
                  className="text-3xl font-extrabold text-[#000000]"
                  style={{ fontFamily: "'Montserrat', sans-serif" }}
                >
                  Frequently Asked Questions
                </h2>
              </div>

              <div className="space-y-3">
                {FAQ_ITEMS.map((item, idx) => {
                  const isOpen = openFaqIndex === idx;
                  return (
                    <div
                      key={idx}
                      className="rounded-2xl bg-white border border-neutral-200 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaqIndex(isOpen ? -1 : idx)}
                        className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 font-extrabold text-sm sm:text-base text-[#000000]"
                        aria-expanded={isOpen}
                      >
                        <span>{item.q}</span>
                        <ChevronDown
                          className={`w-5 h-5 shrink-0 transition-transform ${
                            isOpen ? 'rotate-180 text-[#000000]' : 'text-neutral-400'
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="px-6 pb-5 text-sm text-neutral-700 leading-relaxed border-t border-neutral-100 pt-3">
                          {item.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 14. MULTI-JOURNEY ENQUIRY SECTION */}
          <section className="py-16 md:py-24 bg-white">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
              <div className="text-center max-w-2xl mx-auto space-y-2">
                <span className="inline-block px-3.5 py-1 rounded-full bg-[#FFCC00] text-[#000000] text-xs font-extrabold uppercase">
                  Take the Next Step
                </span>
                <h2
                  className="text-3xl sm:text-4xl font-extrabold text-[#000000]"
                  style={{ fontFamily: "'Montserrat', sans-serif" }}
                >
                  Socho Mat, Batti Jalao!
                </h2>
                <p className="text-sm sm:text-base text-neutral-600">
                  Select your track below—whether you want to master digital marketing skills or
                  scale your business—and send us your enquiry.
                </p>
              </div>

              <MultiJourneyEnquiryForm
                initialJourney={enquiryContext.journey}
                prefillNote={enquiryContext.note}
              />
            </div>
          </section>
        </main>
      )}

      {/* ====================================================================
          PAGE 2: ABOUT & FOUNDER MUKESH SINGH CHOUHAN
         ==================================================================== */}
      {activePage === 'about' && (
        <main className="py-14 md:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-7 space-y-5">
                <span className="px-3 py-1 rounded-full bg-[#FFCC00] text-[#000000] text-xs font-extrabold uppercase">
                  About Us
                </span>
                <h1
                  className="text-3xl sm:text-5xl font-extrabold text-[#000000] leading-tight"
                  style={{ fontFamily: "'Poppins', sans-serif" }}
                >
                  Marketing. Mindset. Mastery.
                </h1>
                <p className="text-base text-neutral-700 leading-relaxed">
                  Founded in Ahmedabad, Gujarat with a clear mission: to strip away unnecessary
                  jargon from digital marketing and empower both individuals and businesses with
                  practical, sustainable growth frameworks.
                </p>
                <p className="text-base text-neutral-700 leading-relaxed">
                  Rather than operating as a volume-driven coaching factory or a package-pushing
                  agency, we bring 14 years of real industry management directly into every
                  classroom, corporate workshop and boardroom consultation.
                </p>
              </div>

              <div className="lg:col-span-5 rounded-3xl bg-[#000000] text-white p-8 space-y-5 flex flex-col items-center text-center">
                <BattiSirCharacter
                  view="three-quarter"
                  framing="half"
                  pose="idea"
                  bulbOn={true}
                  size={175}
                  reducedMotion={reducedMotion}
                />
                <h2 className="text-xl font-extrabold text-[#FFCC00]">
                  Meet Batti Singh (“Batti Sir”)
                </h2>
                <p className="text-sm text-neutral-300 leading-relaxed">
                  In everyday conversation, when an idea clicks, we say{' '}
                  <strong className="text-white">“Batti jal gayi!”</strong> Batti Sir embodies
                  Mukesh Singh Chouhan’s approachable, witty teaching style—making complex
                  analytics, SEO and ad strategies click effortlessly.
                </p>
              </div>
            </div>

            {/* Founder Profile */}
            <div className="rounded-3xl bg-[#F7F7F7] border-2 border-[#000000] p-8 md:p-10 space-y-8">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-neutral-300 pb-6">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                    Founder Profile
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-[#000000] mt-1">
                    Mukesh Singh Chouhan
                  </h2>
                  <p className="text-sm text-neutral-700 mt-1">
                    Digital Marketing Manager • Growth Consultant • Educator (Ahmedabad, Gujarat, India)
                  </p>
                </div>
                <a
                  href="https://www.linkedin.com/in/mchouhan8120/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#000000] text-white text-xs font-bold hover:bg-neutral-800 transition self-start"
                >
                  <Linkedin className="w-4 h-4 text-[#FFCC00]" />
                  <span>Connect on LinkedIn</span>
                </a>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white p-6 rounded-2xl border border-neutral-200">
                  <div className="text-3xl font-extrabold text-[#000000]">14 Years</div>
                  <div className="text-sm font-bold text-neutral-800 mt-1">
                    Multi-Channel Digital Leadership
                  </div>
                  <p className="text-xs text-neutral-600 mt-2 leading-relaxed">
                    Deep hands-on expertise spanning SEO, PPC, Social Media Marketing, Content
                    Strategy, Analytics and managing digital marketing teams.
                  </p>
                </div>
                <div className="bg-white p-6 rounded-2xl border border-neutral-200">
                  <div className="text-3xl font-extrabold text-[#000000]">200+</div>
                  <div className="text-sm font-bold text-neutral-800 mt-1">
                    Businesses Supported
                  </div>
                  <p className="text-xs text-neutral-600 mt-2 leading-relaxed">
                    Helped start-ups, SMEs and established companies clarify positioning, generate
                    qualified leads and scale sustainably.
                  </p>
                </div>
                <div className="bg-white p-6 rounded-2xl border border-neutral-200">
                  <div className="text-3xl font-extrabold text-[#000000]">1,000+</div>
                  <div className="text-sm font-bold text-neutral-800 mt-1">
                    Students & Professionals Trained
                  </div>
                  <p className="text-xs text-neutral-600 mt-2 leading-relaxed">
                    Mentored aspiring marketers, working professionals and entrepreneurs through
                    practical live-project training.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* ====================================================================
          PAGE 3: DIGITAL MARKETING COURSE
         ==================================================================== */}
      {activePage === 'course' && (
        <main className="py-14 md:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-8 space-y-4">
                <span className="px-3 py-1 rounded-full bg-[#FFCC00] text-[#000000] text-xs font-extrabold uppercase">
                  Pillar 03 • Practical Training Programme
                </span>
                <h1
                  className="text-3xl sm:text-5xl font-extrabold text-[#000000] leading-tight"
                  style={{ fontFamily: "'Poppins', sans-serif" }}
                >
                  Comprehensive Digital Marketing Training
                </h1>
                <p className="text-base sm:text-lg text-neutral-700 leading-relaxed">
                  Learn, practise and master modern digital marketing through live assignments,
                  real analytics, AI-powered workflows and direct career mentorship. Built for
                  students, fresh graduates, professionals, freelancers and business owners.
                </p>
              </div>
              <div className="lg:col-span-4 bg-[#000000] text-white rounded-3xl p-6 flex items-center gap-4">
                <BattiSirCharacter
                  view="three-quarter"
                  framing="half"
                  pose="present"
                  bulbOn={true}
                  size={125}
                  reducedMotion={reducedMotion}
                />
                <div>
                  <div className="text-xs font-bold uppercase text-[#FFCC00]">Practical First</div>
                  <p className="text-xs text-neutral-200 mt-1 leading-relaxed">
                    “No passive slide reading. Every concept is followed by hands-on execution on
                    real tools.”
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-3xl bg-[#F7F7F7] border-2 border-[#000000] p-6 md:p-8 space-y-6">
              <h2 className="text-2xl font-extrabold text-[#000000]">
                Interactive 10-Week Practical Curriculum Explorer
              </h2>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 space-y-2">
                  {COURSE_MODULES.map((mod, idx) => (
                    <button
                      key={mod.code}
                      type="button"
                      onClick={() => setActiveCourseModule(idx)}
                      className={`w-full text-left p-4 rounded-2xl border transition flex items-center justify-between ${
                        activeCourseModule === idx
                          ? 'bg-[#000000] text-white border-[#000000] shadow-md'
                          : 'bg-white text-[#000000] border-neutral-200 hover:border-[#000000]'
                      }`}
                    >
                      <div>
                        <span
                          className={`text-xs font-mono font-bold ${
                            activeCourseModule === idx ? 'text-[#FFCC00]' : 'text-neutral-500'
                          }`}
                        >
                          {mod.code} • {mod.duration}
                        </span>
                        <div className="font-extrabold text-sm mt-0.5">{mod.title}</div>
                      </div>
                      <ChevronRight className="w-4 h-4 shrink-0" />
                    </button>
                  ))}
                </div>

                <div className="lg:col-span-7 rounded-2xl bg-white p-6 md:p-8 border border-neutral-200 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <div className="inline-block px-3 py-1 rounded-full bg-[#FFCC00] text-[#000000] text-xs font-extrabold">
                      {COURSE_MODULES[activeCourseModule].code} •{' '}
                      {COURSE_MODULES[activeCourseModule].duration}
                    </div>
                    <h3 className="text-2xl font-extrabold text-[#000000]">
                      {COURSE_MODULES[activeCourseModule].title}
                    </h3>
                    <ul className="space-y-2.5 pt-2">
                      {COURSE_MODULES[activeCourseModule].topics.map((t, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-sm text-neutral-800">
                          <CheckCircle2 className="w-4 h-4 text-[#000000] fill-[#FFCC00] shrink-0 mt-0.5" />
                          <span>{t}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-4 rounded-xl bg-[#000000] text-white">
                    <div className="text-xs font-bold uppercase text-[#FFCC00]">
                      Hands-On Deliverable
                    </div>
                    <div className="text-sm font-semibold mt-1">
                      {COURSE_MODULES[activeCourseModule].practicalOutput}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <MultiJourneyEnquiryForm initialJourney="student" />
          </div>
        </main>
      )}

      {/* ====================================================================
          PAGE 4: BUSINESS CONSULTING
         ==================================================================== */}
      {activePage === 'consulting' && (
        <main className="py-14 md:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
            <div className="max-w-3xl space-y-4">
              <span className="px-3 py-1 rounded-full bg-[#FFCC00] text-[#000000] text-xs font-extrabold uppercase">
                Pillar 01 • Strategic Growth Advisory
              </span>
              <h1
                className="text-3xl sm:text-5xl font-extrabold text-[#000000] leading-tight"
                style={{ fontFamily: "'Poppins', sans-serif" }}
              >
                Turn Business Chaos into Business Growth.
              </h1>
              <p className="text-base sm:text-lg text-neutral-700 leading-relaxed">
                Designed for start-ups, small business owners, local enterprises and e-commerce
                brands. We solve root customer acquisition, positioning and conversion bottlenecks
                rather than selling generic marketing retainers.
              </p>
            </div>

            <GrowthBottleneckDiagnostic
              onBookWithContext={(challengeLabel) =>
                navigateTo('contact', {
                  journey: 'consulting',
                  note: `Consulting Diagnostic: ${challengeLabel}`,
                })
              }
            />

            <MultiJourneyEnquiryForm initialJourney="consulting" />
          </div>
        </main>
      )}

      {/* ====================================================================
          PAGE 5: CORPORATE TRAINING
         ==================================================================== */}
      {activePage === 'corporate' && (
        <main className="py-14 md:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
            <div className="max-w-3xl space-y-4">
              <span className="px-3 py-1 rounded-full bg-[#FFCC00] text-[#000000] text-xs font-extrabold uppercase">
                Pillar 04 • Team Capability Building
              </span>
              <h1
                className="text-3xl sm:text-5xl font-extrabold text-[#000000] leading-tight"
                style={{ fontFamily: "'Poppins', sans-serif" }}
              >
                Corporate Digital Marketing Training
              </h1>
              <p className="text-base sm:text-lg text-neutral-700 leading-relaxed">
                Upskill your in-house marketing department, leadership team or educational
                institution with practical, customised workshops tailored to your industry.
              </p>
            </div>

            <div className="rounded-3xl bg-[#000000] text-white p-6 md:p-10 space-y-6">
              <h2 className="text-2xl font-extrabold text-[#FFCC00]">
                Configure Your Custom Corporate Workshop
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div>
                  <label className="block text-xs font-bold uppercase text-neutral-400 mb-2">
                    1. Team Size
                  </label>
                  <select
                    value={corporateConfig.teamSize}
                    onChange={(e) =>
                      setCorporateConfig({ ...corporateConfig, teamSize: e.target.value })
                    }
                    className="w-full p-3.5 rounded-xl bg-neutral-900 border border-neutral-700 text-sm text-white"
                  >
                    <option>5–10 Members</option>
                    <option>10–25 Members</option>
                    <option>25–50+ Members / Institution</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-neutral-400 mb-2">
                    2. Primary Skill Track
                  </label>
                  <select
                    value={corporateConfig.focus}
                    onChange={(e) =>
                      setCorporateConfig({ ...corporateConfig, focus: e.target.value })
                    }
                    className="w-full p-3.5 rounded-xl bg-neutral-900 border border-neutral-700 text-sm text-white"
                  >
                    <option>AI-Powered Marketing & SEO</option>
                    <option>Performance Marketing (Google & Meta Ads)</option>
                    <option>B2B LinkedIn & Social Media Strategy</option>
                    <option>Full-Funnel Digital Strategy & GA4</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-neutral-400 mb-2">
                    3. Delivery Format
                  </label>
                  <select
                    value={corporateConfig.format}
                    onChange={(e) =>
                      setCorporateConfig({ ...corporateConfig, format: e.target.value })
                    }
                    className="w-full p-3.5 rounded-xl bg-neutral-900 border border-neutral-700 text-sm text-white"
                  >
                    <option>2-Day Intensive Workshop</option>
                    <option>4-Week Practical Team Sprint</option>
                    <option>Executive Strategy Briefing</option>
                  </select>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="text-sm text-neutral-200">
                  Selected Blueprint: <strong className="text-[#FFCC00]">{corporateConfig.focus}</strong>{' '}
                  for <strong>{corporateConfig.teamSize}</strong> ({corporateConfig.format})
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setEnquiryContext({
                      journey: 'corporate',
                      note: `Corporate Workshop: ${corporateConfig.focus} | ${corporateConfig.teamSize} | ${corporateConfig.format}`,
                    })
                  }
                  className="px-5 py-2.5 rounded-xl bg-[#FFCC00] text-[#000000] font-extrabold text-xs uppercase tracking-wider shrink-0"
                >
                  Apply to Form Below
                </button>
              </div>
            </div>

            <MultiJourneyEnquiryForm
              initialJourney="corporate"
              prefillNote={enquiryContext.note}
            />
          </div>
        </main>
      )}

      {/* ====================================================================
          PAGE 6: DIGITAL MARKETING SERVICES
         ==================================================================== */}
      {activePage === 'services' && (
        <main className="py-14 md:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
            <div className="max-w-3xl space-y-4">
              <span className="px-3 py-1 rounded-full bg-[#FFCC00] text-[#000000] text-xs font-extrabold uppercase">
                Pillar 02 • Strategy-Led Execution
              </span>
              <h1
                className="text-3xl sm:text-5xl font-extrabold text-[#000000] leading-tight"
                style={{ fontFamily: "'Poppins', sans-serif" }}
              >
                Strategy-Led Digital Marketing Execution
              </h1>
              <p className="text-base sm:text-lg text-neutral-700 leading-relaxed">
                For businesses that want senior strategic oversight paired with disciplined
                execution across SEO, Paid Media, Social Media, Content and Analytics.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {SUPPORTING_SERVICES.map((srv) => {
                const Icon = srv.icon;
                return (
                  <div
                    key={srv.title}
                    className="rounded-3xl bg-[#F7F7F7] border border-neutral-200 p-7 space-y-4"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-[#000000] text-[#FFCC00] flex items-center justify-center">
                      <Icon className="w-6 h-6" />
                    </div>
                    <h2 className="text-xl font-extrabold text-[#000000]">{srv.title}</h2>
                    <p className="text-sm text-neutral-600 leading-relaxed">{srv.desc}</p>
                  </div>
                );
              })}
            </div>

            <MultiJourneyEnquiryForm initialJourney="services" />
          </div>
        </main>
      )}

      {/* ====================================================================
          PAGE 7: KNOWLEDGE HUB & BATTI SIR'S GYAAN
         ==================================================================== */}
      {activePage === 'insights' && (
        <main className="py-14 md:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
            <div className="max-w-3xl space-y-4">
              <span className="px-3 py-1 rounded-full bg-[#FFCC00] text-[#000000] text-xs font-extrabold uppercase">
                Knowledge Hub & Batti Sir’s Gyaan
              </span>
              <h1
                className="text-3xl sm:text-5xl font-extrabold text-[#000000]"
                style={{ fontFamily: "'Poppins', sans-serif" }}
              >
                Practical Marketing Wisdom & Guides
              </h1>
              <p className="text-base text-neutral-700">
                Actionable articles, Batti Sir’s bite-sized mental models and audit frameworks—all
                manageable directly via your Headless CMS.
              </p>
            </div>

            {/* Batti Sir's Gyaan Wall */}
            <div className="space-y-5">
              <h2 className="text-2xl font-extrabold text-[#000000] flex items-center gap-2">
                <Lightbulb className="w-6 h-6 text-[#000000] fill-[#FFCC00]" />
                <span>Batti Sir’s Gyaan Cards</span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {BATTI_GYAAN_TIPS.map((tip) => (
                  <div
                    key={tip.id}
                    className="rounded-2xl bg-[#000000] text-white p-6 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-3">
                      <span className="px-2.5 py-1 rounded bg-[#FFCC00] text-[#000000] text-xs font-extrabold">
                        {tip.tag}
                      </span>
                      <p className="text-sm text-neutral-200 leading-relaxed">“{tip.quote}”</p>
                    </div>
                    <div className="text-xs font-bold text-[#FFCC00] pt-2 border-t border-white/10">
                      {tip.action}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Featured Articles */}
            <div className="space-y-5">
              <h2 className="text-2xl font-extrabold text-[#000000]">Featured Guides</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {KNOWLEDGE_ARTICLES.map((art) => (
                  <div
                    key={art.id}
                    className="rounded-3xl bg-[#F7F7F7] border border-neutral-200 p-6 space-y-4"
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="px-2.5 py-1 rounded bg-[#000000] text-[#FFCC00]">
                        {art.category}
                      </span>
                      <span className="text-neutral-500">{art.readTime}</span>
                    </div>
                    <h3 className="text-xl font-extrabold text-[#000000]">{art.title}</h3>
                    <p className="text-sm text-neutral-700 leading-relaxed">{art.excerpt}</p>
                    <div className="pt-2 border-t border-neutral-200 space-y-1.5">
                      <div className="text-xs font-bold uppercase text-neutral-500">
                        Key Takeaways
                      </div>
                      {art.takeaways.map((t, idx) => (
                        <div key={idx} className="flex items-start gap-2 text-xs font-semibold text-[#000000]">
                          <Check className="w-3.5 h-3.5 text-[#000000] shrink-0 mt-0.5" />
                          <span>{t}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </main>
      )}

      {/* ====================================================================
          PAGE 8: CONTACT & ENQUIRY HUB
         ==================================================================== */}
      {activePage === 'contact' && (
        <main className="py-14 md:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              <div className="lg:col-span-5 space-y-6">
                <span className="px-3 py-1 rounded-full bg-[#FFCC00] text-[#000000] text-xs font-extrabold uppercase">
                  Contact & Enquiries
                </span>
                <h1
                  className="text-3xl sm:text-4xl font-extrabold text-[#000000]"
                  style={{ fontFamily: "'Poppins', sans-serif" }}
                >
                  Let’s Start a Practical Conversation
                </h1>
                <p className="text-sm sm:text-base text-neutral-700 leading-relaxed">
                  Have a question about our Business Growth & Consulting, Digital Marketing Services or
                  Corporate Workshops? Choose your journey on the right and send your details.
                </p>

                <div className="rounded-2xl bg-[#F7F7F7] border border-neutral-200 p-5 space-y-3 text-sm">
                  <div className="flex items-center gap-3">
                    <MapPin className="w-4 h-4 text-[#000000] shrink-0" />
                    <span>Ahmedabad, Gujarat, India</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Mail className="w-4 h-4 text-[#000000] shrink-0" />
                    <span>[Official Email Address — e.g., hello@thinkwithm.com]</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Phone className="w-4 h-4 text-[#000000] shrink-0" />
                    <span>[Official Phone / WhatsApp Number]</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Linkedin className="w-4 h-4 text-[#000000] shrink-0" />
                    <a
                      href="https://www.linkedin.com/in/mchouhan8120/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold underline"
                    >
                      linkedin.com/in/mchouhan8120
                    </a>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7">
                <MultiJourneyEnquiryForm
                  initialJourney={enquiryContext.journey}
                  prefillNote={enquiryContext.note}
                />
              </div>
            </div>
          </div>
        </main>
      )}

      {/* ====================================================================
          PAGES 9 & 10: PRIVACY & TERMS
         ==================================================================== */}
      {(activePage === 'privacy' || activePage === 'terms') && (
        <main className="py-14 md:py-20">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <h1 className="text-3xl font-extrabold text-[#000000]">
              {activePage === 'privacy' ? 'Privacy & Cookie Policy' : 'Terms & Conditions'}
            </h1>
            <p className="text-sm text-neutral-700 leading-relaxed">
              ThinkWithM (thinkwithm.com), operated from Ahmedabad, Gujarat, India, respects your
              privacy and personal data. Information submitted via our enquiry forms is used
              solely to respond to your training, consulting or service request and is never sold
              to third parties.
            </p>
            <p className="text-sm text-neutral-700 leading-relaxed">
              Analytics and marketing tags (such as Google Analytics 4 or LinkedIn Insight Tag) are
              configured responsibly in accordance with applicable data protection standards.
            </p>
          </div>
        </main>
      )}

      {/* ====================================================================
          FOOTER (OFFICIAL DARK-BACKGROUND LOGO VARIANT + CLEAN NAVIGATION)
         ==================================================================== */}
      <footer className="bg-[#000000] text-white border-t border-neutral-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-4 space-y-4">
              <ThinkWithMLogo variant="darkBg" size="md" />
              <p className="text-sm text-neutral-400 leading-relaxed max-w-sm">
                Marketing. Mindset. Mastery. Simplifying digital marketing, empowering individuals
                with practical knowledge and helping businesses achieve sustainable growth.
              </p>
            </div>

            <div className="lg:col-span-3 space-y-3">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#FFCC00]">
                Offerings
              </div>
              <ul className="space-y-2 text-sm text-neutral-300">
                <li>
                  <button type="button" onClick={() => navigateTo('consulting')} className="hover:text-[#FFCC00]">
                    Business Growth & Consulting
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigateTo('services')} className="hover:text-[#FFCC00]">
                    Digital Marketing Services
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigateTo('course')} className="hover:text-[#FFCC00]">
                    Digital Marketing Training
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigateTo('corporate')} className="hover:text-[#FFCC00]">
                    Corporate Training
                  </button>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-2 space-y-3">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#FFCC00]">
                Explore
              </div>
              <ul className="space-y-2 text-sm text-neutral-300">
                <li>
                  <button type="button" onClick={() => navigateTo('about')} className="hover:text-[#FFCC00]">
                    About & Founder
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigateTo('insights')} className="hover:text-[#FFCC00]">
                    Knowledge Hub
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigateTo('contact')} className="hover:text-[#FFCC00]">
                    Contact Us
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setBlueprintOpen(true)}
                    className="hover:text-[#FFCC00] text-left"
                  >
                    CMS & SEO Blueprint
                  </button>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-3 space-y-3">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#FFCC00]">
                Location & Social
              </div>
              <p className="text-xs text-neutral-400">
                Ahmedabad, Gujarat, India • thinkwithm.com
              </p>
              <div className="pt-1 flex flex-wrap gap-2">
                <a
                  href="https://www.linkedin.com/in/mchouhan8120/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-[#FFCC00] hover:text-[#000000] text-xs font-bold transition"
                >
                  <Linkedin className="w-3.5 h-3.5" />
                  <span>Founder LinkedIn</span>
                </a>
              </div>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-neutral-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-400">
            <div>
              © {new Date().getFullYear()} ThinkWithM. Founded by Mukesh Singh Chouhan. All rights
              reserved.
            </div>
            <div className="flex items-center gap-5">
              <button type="button" onClick={() => navigateTo('privacy')} className="hover:text-white">
                Privacy & Cookies
              </button>
              <button type="button" onClick={() => navigateTo('terms')} className="hover:text-white">
                Terms & Conditions
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Single Floating Batti Sir's Gyaan Helper */}
      <FloatingBattiHelper onNavigate={navigateTo} reducedMotion={reducedMotion} />

      {/* Technical Architecture & Headless CMS Blueprint Modal */}
      <ArchitectureBlueprintModal
        isOpen={blueprintOpen}
        onClose={() => setBlueprintOpen(false)}
      />
    </div>
  );
}