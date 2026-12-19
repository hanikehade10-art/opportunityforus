import { ReactNode, useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { OFU_FAQS } from '../data/faqContent';

export interface HomepageMotionCaps {
  reducedMotion: boolean;
  slowConnection: boolean;
  lowEndCpu: boolean;
  disableMotion: boolean;
  disableBlur: boolean;
}

const DEFAULT_CAPS: HomepageMotionCaps = {
  reducedMotion: false,
  slowConnection: false,
  lowEndCpu: false,
  disableMotion: false,
  disableBlur: false,
};

function detectMotionCaps(): HomepageMotionCaps {
  if (typeof window === 'undefined') return DEFAULT_CAPS;
  const reducedMotion =
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const conn = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  const slowConnection =
    Boolean(conn?.saveData) ||
    conn?.effectiveType === 'slow-2g' ||
    conn?.effectiveType === '2g';
  const cores = navigator.hardwareConcurrency;
  const lowEndCpu = typeof cores === 'number' && cores > 0 && cores <= 4;

  return {
    reducedMotion,
    slowConnection,
    lowEndCpu,
    disableMotion: reducedMotion || slowConnection,
    disableBlur: reducedMotion || slowConnection || lowEndCpu,
  };
}

export function useHomepageMotionCaps(): HomepageMotionCaps {
  const [caps, setCaps] = useState<HomepageMotionCaps>(detectMotionCaps);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setCaps(detectMotionCaps());
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  return caps;
}

/* =========================================================================
   1. Intro preloader: deep green screen, expanding gold line, vertical wipe
      Shown once per visit, ~1s total, tap/key skippable, never blocks DOM.
   ========================================================================= */
const INTRO_STORAGE_KEY = 'ofu_home_intro_seen_v1';

export function HomepageIntroPreloader({
  caps,
}: {
  caps: HomepageMotionCaps;
}) {
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    if (caps.disableMotion || caps.lowEndCpu) return false;
    try {
      return window.sessionStorage.getItem(INTRO_STORAGE_KEY) !== '1';
    } catch {
      return false;
    }
  });
  const [opening, setOpening] = useState(false);
  const dismissTimerRef = useRef<number | null>(null);

  const dismiss = () => {
    try {
      window.sessionStorage.setItem(INTRO_STORAGE_KEY, '1');
    } catch {
      // ignore storage errors
    }
    setOpening(true);
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
    }
    dismissTimerRef.current = window.setTimeout(() => setVisible(false), 540);
  };

  useEffect(() => {
    if (!visible) return;
    try {
      window.sessionStorage.setItem(INTRO_STORAGE_KEY, '1');
    } catch {
      // ignore storage errors
    }

    const openTimer = window.setTimeout(() => setOpening(true), 440);
    const hideTimer = window.setTimeout(() => setVisible(false), 980);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        dismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(openTimer);
      window.clearTimeout(hideTimer);
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
      }
      window.removeEventListener('keydown', onKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!visible) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center ${
        opening ? 'ofu-preloader-open pointer-events-none' : ''
      }`}
    >
      {/* Top wipe curtain */}
      <div
        aria-hidden="true"
        className="ofu-preloader-half-top fixed inset-x-0 top-0 h-1/2 bg-[#064e3b]"
      />
      {/* Bottom wipe curtain */}
      <div
        aria-hidden="true"
        className="ofu-preloader-half-bottom fixed inset-x-0 bottom-0 h-1/2 bg-[#064e3b]"
      />

      {/* Full-screen accessible skip button */}
      <button
        type="button"
        onClick={dismiss}
        aria-label="Skip intro"
        className={`relative z-10 flex h-full w-full flex-col items-center justify-center gap-4 px-6 cursor-pointer transition-opacity duration-200 ${
          opening ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <span className="font-display text-lg font-semibold tracking-tight text-[#FAF8F3]">
          OpportunityForUs
        </span>
        <span className="h-[2px] w-full max-w-md overflow-hidden rounded-full bg-[#FAF8F3]/20">
          <span className="ofu-preloader-line block h-full w-full bg-[#F5A623]" />
        </span>
        <span className="text-xs font-medium text-[#FAF8F3]/90">
          Tap anywhere to skip
        </span>
      </button>
    </div>
  );
}

/* =========================================================================
   3. Scroll-linked text reveal: muted grey (#9CA3AF) -> deep green (#064e3b)
      word by one as visitor scrolls.
   ========================================================================= */
const STATEMENT_WORDS =
  'OpportunityForUs is for everyone, whatever your background, skills or status.'.split(
    ' '
  );

export function ScrollTextReveal({
  caps,
}: {
  caps: HomepageMotionCaps;
}) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [progress, setProgress] = useState(caps.disableMotion ? 1 : 0);

  useEffect(() => {
    if (caps.disableMotion) {
      setProgress(1);
      return;
    }

    let rafId = 0;
    const update = () => {
      rafId = 0;
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      // Start revealing when section enters bottom 82% of viewport, finish around 34% from top
      const start = vh * 0.85;
      const end = vh * 0.3;
      const raw = (start - rect.top) / (start - end);
      setProgress(Math.max(0, Math.min(1, raw)));
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [caps.disableMotion]);

  const total = STATEMENT_WORDS.length;

  return (
    <section
      ref={sectionRef}
      aria-label="OpportunityForUs inclusion statement"
      className="border-b border-hairline bg-canvas"
    >
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <p className="font-display text-2xl font-semibold leading-snug tracking-tight sm:text-4xl lg:text-[2.6rem] lg:leading-[1.22]">
          {STATEMENT_WORDS.map((word, idx) => {
            const threshold = idx / total;
            const wordProgress = Math.max(
              0,
              Math.min(1, (progress - threshold) / (1 / total + 0.08))
            );
            const active = wordProgress > 0.35;
            return (
              <span
                key={`${word}-${idx}`}
                style={{
                  color: active ? '#064e3b' : '#9CA3AF',
                  transition: caps.disableMotion ? 'none' : 'color 220ms ease-out',
                }}
                className="inline-block mr-[0.28em]"
              >
                {word}
              </span>
            );
          })}
        </p>
      </div>
    </section>
  );
}

/* =========================================================================
   4. Staggered entrance: fade + slide up + blur->sharp (~80ms apart, once)
   ========================================================================= */
export function StaggerCard({
  children,
  index = 0,
  caps,
  className = '',
}: {
  children: ReactNode;
  index?: number;
  caps: HomepageMotionCaps;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(caps.disableMotion);

  useEffect(() => {
    if (caps.disableMotion) {
      setVisible(true);
      return;
    }

    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -20px 0px' }
    );
    observer.observe(el);

    const safety = window.setTimeout(() => setVisible(true), 2400);
    return () => {
      observer.disconnect();
      window.clearTimeout(safety);
    };
  }, [caps.disableMotion]);

  const delayMs = caps.disableMotion ? 0 : (index % 4) * 80;

  return (
    <div
      ref={ref}
      style={delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={`ofu-stagger-enter ${visible ? 'is-visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

/* =========================================================================
   5. Scroll progress timeline: "How it works" (5 steps)
      Deep green vertical fill line + soft gold glow on reached circles.
   ========================================================================= */
const TIMELINE_STEPS = [
  {
    number: 1,
    title: 'Create an account',
    description:
      'Sign up free with your email, Google, or GitHub. You never need a university degree, school name, or CV to join.',
  },
  {
    number: 2,
    title: 'Discover opportunities',
    description:
      'Browse across 13 categories—from skilled trades, farming, and creative work to hackathons, scholarships, and grants.',
  },
  {
    number: 3,
    title: 'Check eligibility and deadlines',
    description:
      'Read plain-language requirements, eligible countries, funding details, and real dates calculated automatically.',
  },
  {
    number: 4,
    title: 'Apply on the official site',
    description:
      'Follow the direct link to apply straight with the publishing organisation. OpportunityForUs never collects third-party applications.',
  },
  {
    number: 5,
    title: 'Save and track',
    description:
      'Bookmark promising opportunities, check upcoming deadlines in your dashboard, and report anything inaccurate.',
  },
];

export function ScrollProgressTimeline({
  caps,
}: {
  caps: HomepageMotionCaps;
}) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const [progress, setProgress] = useState(caps.disableMotion ? 1 : 0);

  useEffect(() => {
    if (caps.disableMotion) {
      setProgress(1);
      return;
    }

    let rafId = 0;
    const update = () => {
      rafId = 0;
      const el = listRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const triggerY = vh * 0.68;
      const raw = (triggerY - rect.top) / Math.max(1, rect.height * 0.9);
      setProgress(Math.max(0, Math.min(1, raw)));
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [caps.disableMotion]);

  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="border-b border-hairline bg-canvas"
    >
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 space-y-10">
        <div className="max-w-2xl space-y-2">
          <h2
            id="how-it-works-heading"
            className="text-2xl font-semibold text-primary sm:text-3xl"
          >
            How it works
          </h2>
          <p className="text-sm leading-relaxed text-ink-muted sm:text-base">
            Five simple steps designed to stay fast and clear on everyday phones.
          </p>
        </div>

        <div ref={listRef} className="relative space-y-6 pl-14 sm:pl-16">
          {/* Background track line */}
          <div
            aria-hidden="true"
            className="absolute bottom-4 left-[19px] top-4 w-[3px] rounded-full bg-hairline sm:left-[21px]"
          />
          {/* Animated deep green fill line */}
          <div
            aria-hidden="true"
            style={{
              transform: `scaleY(${progress})`,
              transformOrigin: 'top',
            }}
            className="absolute bottom-4 left-[19px] top-4 w-[3px] rounded-full bg-[#064e3b]"
          />

          {TIMELINE_STEPS.map((step, idx) => {
            const threshold = idx / (TIMELINE_STEPS.length - 1);
            const lit = caps.disableMotion || progress >= threshold - 0.04;

            return (
              <div key={step.number} className="relative">
                {/* Step circle */}
                <span
                  aria-hidden="true"
                  className={`ofu-timeline-dot absolute -left-14 top-3 inline-flex h-10 w-10 items-center justify-center rounded-full border-2 text-sm font-bold tabular-nums sm:-left-16 sm:h-11 sm:w-11 ${
                    lit
                      ? 'is-lit'
                      : 'border-hairline bg-surface-white text-ink-muted'
                  }`}
                >
                  {step.number}
                </span>

                <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-5 space-y-1.5">
                  <h3 className="font-sans text-base font-semibold text-primary sm:text-lg">
                    {step.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-ink-muted">
                    {step.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* =========================================================================
   FAQ Section (homepage only, staggered entrance)
   ========================================================================= */
const HOME_FAQS = OFU_FAQS.slice(0, 4);

export function HomepageFaqSection({
  caps,
}: {
  caps: HomepageMotionCaps;
}) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="border-b border-hairline bg-canvas"
    >
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 space-y-8">
        <div className="max-w-2xl space-y-2">
          <h2
            id="faq-heading"
            className="text-2xl font-semibold text-primary sm:text-3xl"
          >
            Common questions
          </h2>
          <p className="text-sm leading-relaxed text-ink-muted sm:text-base">
            Clear, plain-language answers before you get started.
          </p>
        </div>

        <div className="space-y-3">
          {HOME_FAQS.map((item, idx) => {
            const isOpen = openIdx === idx;
            const panelId = `home-faq-panel-${item.id}`;
            const btnId = `home-faq-btn-${item.id}`;
            return (
              <StaggerCard key={item.id} index={idx} caps={caps}>
                <div className="rounded-[var(--radius-card)] border border-hairline bg-card overflow-hidden">
                  <button
                    id={btnId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenIdx(isOpen ? null : idx)}
                    className="ofu-home-btn-tap flex min-h-14 w-full items-center justify-between gap-4 px-5 py-4 text-left font-sans text-base font-semibold text-primary cursor-pointer"
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-primary transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={btnId}
                      className="border-t border-hairline px-5 pb-4 pt-3 text-sm leading-relaxed text-ink"
                    >
                      {item.answer}
                    </div>
                  )}
                </div>
              </StaggerCard>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* =========================================================================
   6. Scroll scale effect: deep green "Join OpportunityForUs" card that
      starts smaller with larger rounded corners and grows to full width
      as it reaches the middle of the screen, then stays full.
   ========================================================================= */
export function ScrollScaleJoinCard({
  caps,
  isVerified,
  onNavigate,
  onPostOpportunity,
}: {
  caps: HomepageMotionCaps;
  isVerified: boolean;
  onNavigate: (path: string) => void;
  onPostOpportunity: () => void;
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [progress, setProgress] = useState(caps.disableMotion ? 1 : 0);

  useEffect(() => {
    if (caps.disableMotion) {
      setProgress(1);
      return;
    }

    let rafId = 0;
    const update = () => {
      rafId = 0;
      const el = wrapRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      // Scale from 0 as card enters bottom, lock to 1 once its center hits middle of screen
      const cardCenter = rect.top + rect.height / 2;
      const start = vh * 1.05;
      const end = vh * 0.52;
      const raw = (start - cardCenter) / (start - end);
      setProgress(Math.max(0, Math.min(1, raw)));
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [caps.disableMotion]);

  const scale = 0.91 + 0.09 * progress;
  const radiusRem = 1.75 - 0.75 * progress;

  return (
    <section aria-labelledby="cta-heading" className="bg-canvas overflow-x-clip">
      <div
        ref={wrapRef}
        className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8"
      >
        <div
          style={
            caps.disableMotion
              ? undefined
              : {
                  transform: `scale(${scale.toFixed(3)})`,
                  borderRadius: `${radiusRem.toFixed(2)}rem`,
                  transformOrigin: 'center center',
                }
          }
          className="surface-primary rounded-[var(--radius-card)] bg-[#064e3b] p-7 text-[#FAF8F3] sm:p-12 shadow-lg"
        >
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl space-y-3">
              <h2
                id="cta-heading"
                className="font-display text-3xl font-semibold text-[#FAF8F3] sm:text-4xl"
              >
                Join OpportunityForUs
              </h2>
              <p className="text-sm leading-relaxed text-[#FAF8F3]/90 sm:text-base">
                Opportunities Without Limits. Create a free account to save
                listings, track real deadlines, and discover programmes open to
                everyone—or share a genuine opportunity with the community.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center shrink-0">
              <a
                href={isVerified ? '/dashboard' : '/signup'}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(isVerified ? '/dashboard' : '/signup');
                }}
                className="ofu-home-btn-tap inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] bg-[#F5A623] px-6 py-2.5 text-sm font-semibold text-[#064e3b] hover:bg-[#e09416] whitespace-nowrap"
              >
                {isVerified ? 'Go to Dashboard' : 'Get Started Free'}
              </a>
              <a
                href="/explore"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/explore');
                }}
                className="ofu-home-btn-tap inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] border border-[#FAF8F3]/40 bg-transparent px-5 py-2.5 text-sm font-semibold text-[#FAF8F3] hover:bg-[#FAF8F3]/10 whitespace-nowrap"
              >
                Explore Opportunities
              </a>
              <button
                type="button"
                onClick={onPostOpportunity}
                className="ofu-home-btn-tap inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] border border-[#FAF8F3]/25 bg-[#043927] px-5 py-2.5 text-sm font-semibold text-[#FAF8F3] hover:bg-[#FAF8F3]/15 whitespace-nowrap cursor-pointer"
              >
                Post an Opportunity
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
