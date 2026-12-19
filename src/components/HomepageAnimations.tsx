import { ReactNode, useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { OFU_FAQS } from '../data/faqContent';
import { Entrance3DScene } from './Entrance3DScene';
import { BrandMark } from './BrandLogo';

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
   1. 3D Brand Entrance Preloader (Midnight Navy + Gold + Slate Blue)
   ========================================================================= */
export const INTRO_STORAGE_KEY = 'ofu_navy_intro_seen_v1';

export function shouldShowHomepageIntro(caps: HomepageMotionCaps): boolean {
  if (typeof window === 'undefined') return false;
  if (caps.disableMotion) return false;
  try {
    return window.sessionStorage.getItem(INTRO_STORAGE_KEY) !== '1';
  } catch {
    return false;
  }
}

export function HomepageIntroPreloader({
  caps,
  onOpening,
  onComplete,
}: {
  caps: HomepageMotionCaps;
  onOpening?: () => void;
  onComplete?: () => void;
}) {
  const [visible, setVisible] = useState<boolean>(() =>
    shouldShowHomepageIntro(caps)
  );
  const [opening, setOpening] = useState(false);
  const [useFallback, setUseFallback] = useState(false);
  const dismissTimerRef = useRef<number | null>(null);
  const openedRef = useRef(false);
  const completedRef = useRef(false);
  const onOpeningRef = useRef(onOpening);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onOpeningRef.current = onOpening;
    onCompleteRef.current = onComplete;
  }, [onOpening, onComplete]);

  const markSeen = () => {
    try {
      window.sessionStorage.setItem(INTRO_STORAGE_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  const triggerOpen = () => {
    if (openedRef.current) return;
    openedRef.current = true;
    markSeen();
    setOpening(true);
    onOpeningRef.current?.();
  };

  const finish = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    setVisible(false);
    onCompleteRef.current?.();
  };

  const dismiss = () => {
    triggerOpen();
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
    }
    dismissTimerRef.current = window.setTimeout(finish, 560);
  };

  useEffect(() => {
    if (!visible) {
      onOpeningRef.current?.();
      onCompleteRef.current?.();
      return;
    }
    markSeen();

    const openTimer = window.setTimeout(triggerOpen, 2100);
    const hideTimer = window.setTimeout(finish, 2700);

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
      className={`fixed inset-0 z-50 flex items-center justify-center overflow-hidden ${
        opening ? 'ofu-preloader-open pointer-events-none' : ''
      }`}
    >
      {/* Top architectural curtain — Midnight Navy */}
      <div
        aria-hidden="true"
        className="ofu-preloader-half-top ofu-preloader-stage-top fixed inset-x-0 top-0 h-1/2 border-b-2 border-[#FCA311]"
      />
      {/* Bottom architectural curtain — Midnight Navy */}
      <div
        aria-hidden="true"
        className="ofu-preloader-half-bottom ofu-preloader-stage-bottom fixed inset-x-0 bottom-0 h-1/2 border-t-2 border-[#FCA311]"
      />

      {/* Gold horizon seam line */}
      <div
        aria-hidden="true"
        className="ofu-preloader-seam pointer-events-none fixed inset-x-0 top-1/2 -translate-y-1/2 h-[2px] bg-[#FCA311]"
      />

      {/* Isolated 3D WebGL stage layer */}
      {!useFallback && (
        <div
          className={`pointer-events-none fixed inset-0 z-[5] transition-opacity duration-500 ${
            opening ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <Entrance3DScene
            opening={opening}
            onFallback={() => setUseFallback(true)}
          />
        </div>
      )}

      {/* Accessible full-screen skip control & brand lockup */}
      <button
        type="button"
        onClick={dismiss}
        aria-label="Skip intro"
        className={`relative z-10 flex h-full w-full flex-col items-center justify-between py-10 px-6 cursor-pointer transition-opacity duration-300 sm:py-12 ${
          opening ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <span
          aria-hidden="true"
          className="ofu-preloader-bracket pointer-events-none fixed left-5 top-5 h-7 w-7 border-l-2 border-t-2 border-[#FCA311]/75 sm:left-8 sm:top-8 sm:h-9 sm:w-9"
        />
        <span
          aria-hidden="true"
          className="ofu-preloader-bracket pointer-events-none fixed right-5 top-5 h-7 w-7 border-r-2 border-t-2 border-[#FCA311]/75 sm:right-8 sm:top-8 sm:h-9 sm:w-9"
        />
        <span
          aria-hidden="true"
          className="ofu-preloader-bracket pointer-events-none fixed bottom-5 left-5 h-7 w-7 border-b-2 border-l-2 border-[#FCA311]/75 sm:bottom-8 sm:left-8 sm:h-9 sm:w-9"
        />
        <span
          aria-hidden="true"
          className="ofu-preloader-bracket pointer-events-none fixed bottom-5 right-5 h-7 w-7 border-b-2 border-r-2 border-[#FCA311]/75 sm:bottom-8 sm:right-8 sm:h-9 sm:w-9"
        />

        <span aria-hidden="true" className="h-2" />

        {useFallback && (
          <span className="ofu-preloader-mark inline-flex">
            <BrandMark variant="light" className="h-20 w-20" />
          </span>
        )}

        <span className="mt-auto flex flex-col items-center gap-3 pb-2">
          <span className="block overflow-hidden py-1">
            <span className="ofu-preloader-word block font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              Opportunity<span className="text-[#FCA311]">ForUs</span>
            </span>
          </span>

          <span
            aria-hidden="true"
            className="h-[2px] w-44 overflow-hidden rounded-full bg-white/25 sm:w-64"
          >
            <span className="ofu-preloader-line block h-full w-full bg-[#FCA311]" />
          </span>

          <span className="block overflow-hidden">
            <span className="ofu-preloader-tagline block text-sm font-semibold tracking-wide text-slate-100 sm:text-base">
              Opportunities Without Limits.
            </span>
          </span>

          <span className="ofu-preloader-skip pt-2 text-xs font-medium text-slate-300">
            Tap anywhere to skip
          </span>
        </span>
      </button>
    </div>
  );
}

/* =========================================================================
   2. Staggered reveal card (subtle fade + slide up, once only)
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
      { threshold: 0.1, rootMargin: '0px 0px -16px 0px' }
    );
    observer.observe(el);

    const safety = window.setTimeout(() => setVisible(true), 2200);
    return () => {
      observer.disconnect();
      window.clearTimeout(safety);
    };
  }, [caps.disableMotion]);

  const delayMs = caps.disableMotion ? 0 : (index % 4) * 65;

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
   3. How It Works — Midnight Navy Contrast Band with Scroll Progress Track
   ========================================================================= */
const TIMELINE_STEPS = [
  {
    number: 1,
    title: 'Create your free account',
    description:
      'Sign up with email, Google, or GitHub. A degree, school name, or CV is never required to join OpportunityForUs.',
  },
  {
    number: 2,
    title: 'Discover relevant opportunities',
    description:
      'Explore across 13 categories—from scholarships, jobs, and remote roles to grants, trades, agriculture, creative work, and competitions.',
  },
  {
    number: 3,
    title: 'Review eligibility & real dates',
    description:
      'See clear plain-language eligibility, location coverage, funding information, and exact opening and closing dates.',
  },
  {
    number: 4,
    title: 'Apply directly on the official site',
    description:
      'Follow verified direct links to apply with the organising institution. We never act as a hidden middleman.',
  },
  {
    number: 5,
    title: 'Save and track deadlines',
    description:
      'Bookmark opportunities in your dashboard, watch upcoming closing dates, and flag anything that looks outdated.',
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
      const triggerY = vh * 0.72;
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
      className="surface-primary ofu-navy-band text-white"
    >
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-28">
            <h2
              id="how-it-works-heading"
              className="text-3xl font-extrabold text-white sm:text-4xl"
            >
              How OpportunityForUs works
            </h2>
            <p className="text-base leading-relaxed text-slate-300">
              A clear, transparent five-step path from discovering an opportunity
              to applying through the official source—built to load fast on any phone.
            </p>
            <div className="pt-2">
              <span
                aria-hidden="true"
                className="block h-1 w-14 rounded-full bg-[#FCA311]"
              />
            </div>
          </div>

          <div ref={listRef} className="lg:col-span-8 relative space-y-5 pl-14 sm:pl-16">
            {/* Background track line */}
            <div
              aria-hidden="true"
              className="absolute bottom-5 left-[19px] top-5 w-[2px] rounded-full bg-white/15 sm:left-[21px]"
            />
            {/* Animated Slate Blue -> Gold progress line */}
            <div
              aria-hidden="true"
              style={{
                transform: `scaleY(${progress})`,
                transformOrigin: 'top',
              }}
              className="absolute bottom-5 left-[19px] top-5 w-[2px] rounded-full bg-[#FCA311] sm:left-[21px]"
            />

            {TIMELINE_STEPS.map((step, idx) => {
              const threshold = idx / (TIMELINE_STEPS.length - 1);
              const lit = caps.disableMotion || progress >= threshold - 0.05;

              return (
                <div key={step.number} className="relative">
                  <span
                    aria-hidden="true"
                    className={`ofu-timeline-dot absolute -left-14 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full border text-sm font-bold tabular-nums sm:-left-16 sm:h-11 sm:w-11 ${
                      lit
                        ? 'is-lit'
                        : 'border-white/25 bg-[#0F2957] text-slate-200'
                    }`}
                  >
                    {step.number}
                  </span>

                  <div className="rounded-[var(--radius-card)] border border-white/12 bg-white/[0.04] p-5 sm:p-6 space-y-1.5">
                    <h3 className="font-display text-lg font-bold text-white">
                      {step.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-slate-300">
                      {step.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

/* =========================================================================
   4. FAQ Section (Ivory clean band)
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
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h2
            id="faq-heading"
            className="text-3xl font-extrabold text-primary sm:text-4xl"
          >
            Frequently asked questions
          </h2>
          <p className="text-base leading-relaxed text-ink-muted">
            Plain-language answers on how OpportunityForUs stays open, free, and transparent.
          </p>
        </div>

        <div className="space-y-3">
          {HOME_FAQS.map((item, idx) => {
            const isOpen = openIdx === idx;
            const panelId = `home-faq-panel-${item.id}`;
            const btnId = `home-faq-btn-${item.id}`;
            return (
              <StaggerCard key={item.id} index={idx} caps={caps}>
                <div className="rounded-[var(--radius-card)] border border-hairline bg-white overflow-hidden shadow-xs">
                  <button
                    id={btnId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenIdx(isOpen ? null : idx)}
                    className="flex min-h-14 w-full items-center justify-between gap-4 px-5 py-4 text-left font-display text-base font-bold text-primary hover:bg-canvas transition-colors cursor-pointer sm:px-6"
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-slate transition-transform duration-200 ${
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
                      className="border-t border-hairline px-5 pb-5 pt-3.5 text-sm leading-relaxed text-ink-muted sm:px-6"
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
   5. Scroll-Linked Conversion Banner (Midnight Navy + Gold CTA)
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
      const cardCenter = rect.top + rect.height / 2;
      const start = vh * 1.05;
      const end = vh * 0.54;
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

  const scale = 0.94 + 0.06 * progress;

  return (
    <section aria-labelledby="cta-heading" className="bg-white overflow-x-clip">
      <div
        ref={wrapRef}
        className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8"
      >
        <div
          style={
            caps.disableMotion
              ? undefined
              : {
                  transform: `scale(${scale.toFixed(3)})`,
                  transformOrigin: 'center center',
                }
          }
          className="surface-primary ofu-navy-grid rounded-2xl border border-primary p-8 text-white sm:p-12 lg:p-14 shadow-[0_24px_50px_-20px_rgba(11,31,68,0.42)]"
        >
          <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl space-y-3">
              <span
                aria-hidden="true"
                className="block h-1 w-12 rounded-full bg-[#FCA311]"
              />
              <h2
                id="cta-heading"
                className="font-display text-3xl font-extrabold text-white sm:text-4xl"
              >
                Ready to discover your next opportunity?
              </h2>
              <p className="text-base leading-relaxed text-slate-200">
                Join OpportunityForUs free to save listings, track closing dates,
                and stay ahead of genuine programmes open to everyone—or list an
                opportunity from your organisation.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center shrink-0">
              <a
                href={isVerified ? '/dashboard' : '/signup'}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(isVerified ? '/dashboard' : '/signup');
                }}
                className="ofu-home-btn-tap inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] bg-[#FCA311] px-6 py-3 text-sm font-bold text-[#0B1F44] hover:bg-[#E5920A] whitespace-nowrap shadow-sm"
              >
                {isVerified ? 'Go to Dashboard' : 'Join OpportunityForUs'}
              </a>
              <a
                href="/explore"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/explore');
                }}
                className="ofu-home-btn-tap inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/20 whitespace-nowrap"
              >
                Explore Opportunities
              </a>
              <button
                type="button"
                onClick={onPostOpportunity}
                className="ofu-home-btn-tap inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] px-4 py-3 text-sm font-semibold text-slate-200 underline underline-offset-4 decoration-[#FCA311]/70 hover:text-white whitespace-nowrap cursor-pointer"
              >
                For Organisations
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
