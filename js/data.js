/**
 * ThinkWithM — Verified Brand Data & Route Config
 * Language: British English throughout
 */
window.THINKWITHM_DATA = {
  PAGE_LABELS: {
    home: 'Home',
    about: 'About & Founder',
    course: 'Digital Marketing Training',
    consulting: 'Business Growth & Consulting',
    corporate: 'Corporate Training',
    services: 'Digital Marketing Services',
    shopify: 'Shopify Website Development',
    wordpress: 'WordPress Website Development',
    'ai-website': 'AI Website Development',
    'ai-seo': 'AI SEO',
    'seo-audit': 'Free SEO Audit',
    insights: "Knowledge Hub & Batti Sir's Gyaan",
    contact: 'Contact & Enquiries',
    privacy: 'Privacy & Cookie Policy',
    terms: 'Terms & Conditions',
  },

  PAGE_FILES: {
    home: 'index.html',
    about: 'about.html',
    course: 'course.html',
    consulting: 'consulting.html',
    corporate: 'corporate.html',
    services: 'services.html',
    shopify: 'shopify-website-development.html',
    wordpress: 'wordpress-website-development.html',
    'ai-website': 'ai-website-development.html',
    'ai-seo': 'ai-seo.html',
    'seo-audit': 'free-seo-audit.html',
    insights: 'insights.html',
    contact: 'contact.html',
    privacy: 'privacy.html',
    terms: 'terms.html',
  },

  HERO_INVITATION: 'Don’t just think – flip the switch',
  HERO_SUCCESS: 'You did it! Idea unlocked! Let’s grow!',
  HERO_POSES: {
    waveA: 'assets/batti-hero-wave-a.webp',
    waveB: 'assets/batti-hero-wave-b.webp',
    waist: 'assets/batti-hero-waist.webp',
    point: 'assets/batti-hero-invite.webp',
    celebrate: 'assets/batti-hero-celebrate.webp',
  },

  BRAND_STATS: [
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
  ],

  COURSE_MODULES: [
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
  ],

  BATTI_GYAAN_TIPS: [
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
  ],

  SAMPLE_FRAMEWORKS: [
    {
      id: 'local-service',
      category: 'Business Consulting',
      title: 'Turning Scattered Ad Spend into Predictable Inbound Leads',
      context: 'Consulting Structure',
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
      category: 'SEO & Content',
      title: 'Building Compounding Organic Visibility Without Paid Dependency',
      context: 'SEO Architecture',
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
      category: 'Corporate Training',
      title: 'Upskilling an In-House Marketing Team for AI & Performance Execution',
      context: 'Corporate Workshop Structure',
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
  ],

  EXPLAINER_SCENES: [
    {
      id: 0,
      start: 0,
      end: 5,
      chapter: '01. Intro',
      headline: 'Namaste! Light On, Confusion Gone!',
      caption:
        '“Namaste doston! Main hoon Batti Sir — here to turn noisy marketing confusion into practical clarity!”',
      badge: 'Scene 1 of 6 • Welcome',
    },
    {
      id: 2,
      start: 5,
      end: 11,
      chapter: '02. Consulting',
      headline: 'Pillar 01: Business Growth & Consulting',
      caption:
        '“Turn business chaos into business growth! We audit your funnel, fix leaky ad spend and build an ROI roadmap.”',
      badge: 'Scene 2 of 6 • Business Growth & Consulting',
    },
    {
      id: 5,
      start: 11,
      end: 17,
      chapter: '03. Services',
      headline: 'Pillar 02: Digital Marketing Services',
      caption:
        '“Let’s turn strategy into results with SEO, PPC, social media, content and measurable lead generation!”',
      badge: 'Scene 3 of 6 • Digital Marketing Services',
    },
    {
      id: 1,
      start: 17,
      end: 23,
      chapter: '04. Training',
      headline: 'Pillar 03: Digital Marketing Training',
      caption:
        '“Learn, practise and master SEO, Google Ads, Social Media, GA4 & AI on real live projects. Click a skill pill to inspect!”',
      badge: 'Scene 4 of 6 • Digital Marketing Training',
    },
    {
      id: 3,
      start: 23,
      end: 27,
      chapter: '05. Corporate',
      headline: 'Pillar 04: Corporate Training',
      caption:
        '“Upskill in-house teams with hands-on AI & performance marketing workshops.”',
      badge: 'Scene 5 of 6 • Corporate Training',
    },
    {
      id: 4,
      start: 27,
      end: 30,
      chapter: '06. Finale',
      headline: 'Socho Mat, Batti Jalao!',
      caption:
        '“Marketing. Mindset. Mastery. Ready to scale your business or build your skills? Choose your path right below!”',
      badge: 'Scene 6 of 6 • Let’s Get Started',
    },
  ],

  INTERACTIVE_SKILL_PINS: {
    SEO: 'Technical audits, buyer-intent keyword clusters & compounding organic search rankings.',
    'Google Ads':
      'High-intent Search & Performance Max campaigns engineered around qualified leads.',
    'Social & Content':
      'Authority-building content frameworks for LinkedIn, Instagram & YouTube.',
    'AI & GA4':
      'Practical AI research prompts paired with clean Google Analytics 4 conversion tracking.',
  },

  EXPLAINER_ACTOR_POSES: [
    {
      first: 'assets/batti-walkthrough-01-a.webp',
      second: 'assets/batti-walkthrough-01-b.webp',
      label: 'Batti Sir greeting with joined palms in a traditional Namaste',
      motion: 'bow',
    },
    {
      first: 'assets/batti-walkthrough-02-a.webp',
      second: 'assets/batti-walkthrough-02-b.webp',
      label: 'Batti Sir teaching digital marketing with an open notebook and pointing gesture',
      motion: 'teach',
    },
    {
      first: 'assets/batti-walkthrough-03-a.webp',
      second: 'assets/batti-walkthrough-03-b.webp',
      label: 'Batti Sir presenting a tablet with a rising business growth chart',
      motion: 'consult',
    },
    {
      first: 'assets/batti-walkthrough-04-a.webp',
      second: 'assets/batti-walkthrough-04-b.webp',
      label: 'Batti Sir presenting a corporate workshop with confident open-hand gestures',
      motion: 'present',
    },
    {
      first: 'assets/batti-walkthrough-05-a.webp',
      second: 'assets/batti-walkthrough-05-b.webp',
      label: 'Batti Sir celebrates an idea with a raised finger and enthusiastic thumbs-up',
      motion: 'celebrate',
    },
    {
      first: 'assets/batti-walkthrough-services-a.webp',
      second: 'assets/batti-walkthrough-services-b.webp',
      label: 'Batti Sir shares digital marketing performance insights on a laptop and gestures toward the data',
      motion: 'present',
    },
  ],

  JOURNEY_CONFIG: {
    student: {
      label: 'Digital Marketing Training',
      badge: 'Students & Professionals',
      rolePlaceholder: 'e.g., Graduate, Working Pro, Freelancer',
      goalPlaceholder:
        'Which skills are you most eager to master? (SEO, Ads, AI, Full Course...)',
      cta: 'Request Syllabus & Counselling',
    },
    consulting: {
      label: 'Business Consulting',
      badge: 'Founders & Business Owners',
      rolePlaceholder: 'Company or Website URL',
      goalPlaceholder: 'Briefly describe your current marketing or growth challenge...',
      cta: 'Request Strategy Consultation',
    },
    corporate: {
      label: 'Corporate Training',
      badge: 'Companies & Institutions',
      rolePlaceholder: 'Organisation Name & Approximate Team Size',
      goalPlaceholder:
        'Workshop topics of interest (SEO, Performance Ads, AI in Marketing...)',
      cta: 'Request Workshop Proposal',
    },
    services: {
      label: 'Marketing Services',
      badge: 'Strategy-Led Execution',
      rolePlaceholder: 'Business Name & Industry',
      goalPlaceholder:
        'Which growth channels do you need support with? (SEO, PPC, Social, CRO...)',
      cta: 'Request Execution Plan',
    },
  },

  DIAGNOSTICS: {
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
  },
};
