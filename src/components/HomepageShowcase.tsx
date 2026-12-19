import { ReactNode, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  GraduationCap,
  Lightbulb,
  Sprout,
  Wrench,
} from 'lucide-react';
import { HighlightsStats } from '../types/opportunity';

export function useShouldLimitMotion(): boolean {
  const [limit, setLimit] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const prefersReduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const conn = (
      navigator as Navigator & {
        connection?: { saveData?: boolean; effectiveType?: string };
      }
    ).connection;
    const slowConn =
      Boolean(conn?.saveData) ||
      conn?.effectiveType === 'slow-2g' ||
      conn?.effectiveType === '2g';
    return prefersReduced || slowConn;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      const conn = (
        navigator as Navigator & {
          connection?: { saveData?: boolean; effectiveType?: string };
        }
      ).connection;
      const slowConn =
        Boolean(conn?.saveData) ||
        conn?.effectiveType === 'slow-2g' ||
        conn?.effectiveType === '2g';
      setLimit(mq.matches || slowConn);
    };
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  return limit;
}

const SHOWCASE_CARDS = [
  {
    id: 'education',
    label: 'Scholarships',
    title: 'Education & Study Funding',
    meta: 'Degrees, fellowships & training',
    href: '/explore?category=education',
    iconBg: 'bg-[#0B1F44] text-white',
    floatClass: 'ofu-float-a',
    Icon: GraduationCap,
  },
  {
    id: 'agriculture',
    label: 'Agriculture',
    title: 'Farming & Agribusiness',
    meta: 'Grants, loans & equipment',
    href: '/explore?category=agriculture',
    iconBg: 'bg-[#EEF2FA] text-[#4B6CB7] border border-[#4B6CB7]/25',
    floatClass: 'ofu-float-b',
    Icon: Sprout,
  },
  {
    id: 'hackathons',
    label: 'Competitions',
    title: 'Hackathons & Innovation',
    meta: 'Online & global challenges',
    href: '/explore?category=hackathons',
    iconBg: 'bg-[#FCA311] text-[#0B1F44]',
    floatClass: 'ofu-float-c',
    Icon: Lightbulb,
  },
  {
    id: 'trades',
    label: 'Trades & Skills',
    title: 'Artisans & Contracts',
    meta: 'Tenders, apprenticeships & work',
    href: '/explore?category=trades-and-services',
    iconBg: 'bg-[#F1F5F9] text-[#0B1F44] border border-[#E2E8F0]',
    floatClass: 'ofu-float-d',
    Icon: Wrench,
  },
];

export function HeroFloatingCards({
  onNavigate,
  entered = true,
}: {
  onNavigate: (path: string) => void;
  entered?: boolean;
}) {
  return (
    <div
      aria-label="Popular opportunity pathways"
      className="ofu-hero-showcase grid grid-cols-2 gap-3.5 sm:gap-4"
    >
      {SHOWCASE_CARDS.map((card, index) => {
        const Icon = card.Icon;
        const offsetClass =
          index === 1
            ? 'lg:translate-y-5'
            : index === 2
              ? 'lg:-translate-y-1'
              : index === 3
                ? 'lg:translate-y-4'
                : '';

        return (
          <div key={card.id} className={offsetClass}>
            <div
              style={
                entered ? { animationDelay: `${180 + index * 80}ms` } : undefined
              }
              className={`h-full ${
                entered ? 'ofu-hero-card-land' : 'ofu-hero-pending'
              }`}
            >
              <button
                type="button"
                onClick={() => onNavigate(card.href)}
                className={`${card.floatClass} ofu-home-card-tap group flex h-full w-full flex-col justify-between rounded-[var(--radius-card)] border border-white/15 bg-white p-4 sm:p-5 text-left shadow-[0_20px_40px_-20px_rgba(0,0,0,0.45)] cursor-pointer`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] ${card.iconBg}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <ArrowUpRight
                    className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#0B1F44]"
                    aria-hidden="true"
                  />
                </div>

                <div className="mt-4 space-y-1">
                  <p className="text-xs font-semibold text-[#4B6CB7]">
                    {card.label}
                  </p>
                  <p className="font-display text-sm sm:text-[15px] font-bold leading-snug text-[#0B1F44]">
                    {card.title}
                  </p>
                  <p className="text-xs leading-snug text-ink-muted">
                    {card.meta}
                  </p>
                </div>
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function AnimatedStatValue({
  target,
  suffix = '',
  limitMotion,
  active,
}: {
  target: number;
  suffix?: string;
  limitMotion: boolean;
  active: boolean;
}) {
  const [value, setValue] = useState(limitMotion ? target : 0);

  useEffect(() => {
    if (limitMotion || target <= 0) {
      setValue(target);
      return;
    }
    if (!active) return;

    let rafId = 0;
    const duration = 650;
    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(eased * target));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [active, limitMotion, target]);

  return (
    <span className="tabular-nums">
      {value.toLocaleString('en-US')}
      {suffix}
    </span>
  );
}

export function LiveCountersStrip({
  stats,
  loading,
  limitMotion,
}: {
  stats?: HighlightsStats;
  loading: boolean;
  limitMotion: boolean;
}) {
  const stripRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(limitMotion);

  useEffect(() => {
    if (limitMotion) {
      setVisible(true);
      return;
    }
    const el = stripRef.current;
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
      { threshold: 0.25 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [limitMotion]);

  const listingsCount = stats?.listingsCount ?? 0;
  const categoriesCount = stats?.categoriesCount ?? 13;
  const countriesCount = stats?.countriesCount ?? 0;
  const hasWorldwide = stats?.hasWorldwide ?? false;

  return (
    <section
      aria-label="Live directory snapshot"
      className="border-b border-hairline bg-white"
    >
      <div
        ref={stripRef}
        className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8"
      >
        <div className="grid grid-cols-1 divide-y divide-hairline sm:grid-cols-3 sm:divide-y-0 sm:divide-x">
          <div className="py-4 sm:py-1 sm:pr-8">
            <p className="font-display text-3xl font-extrabold text-[#0B1F44] sm:text-4xl">
              {loading && !stats ? (
                <span className="ofu-skeleton inline-block h-9 w-16 align-middle" />
              ) : (
                <AnimatedStatValue
                  target={listingsCount}
                  limitMotion={limitMotion}
                  active={visible}
                />
              )}
            </p>
            <p className="mt-1 text-sm font-semibold text-ink">
              Published opportunities
            </p>
            <p className="text-xs text-ink-muted">Live from the directory</p>
          </div>

          <div className="py-4 sm:py-1 sm:px-8">
            <p className="font-display text-3xl font-extrabold text-[#0B1F44] sm:text-4xl">
              {loading && !stats ? (
                <span className="ofu-skeleton inline-block h-9 w-14 align-middle" />
              ) : (
                <AnimatedStatValue
                  target={categoriesCount}
                  limitMotion={limitMotion}
                  active={visible}
                />
              )}
            </p>
            <p className="mt-1 text-sm font-semibold text-ink">
              Active categories
            </p>
            <p className="text-xs text-ink-muted">
              From scholarships and work to trades
            </p>
          </div>

          <div className="py-4 sm:py-1 sm:pl-8">
            <p className="font-display text-3xl font-extrabold text-[#0B1F44] sm:text-4xl">
              {loading && !stats ? (
                <span className="ofu-skeleton inline-block h-9 w-16 align-middle" />
              ) : (
                <AnimatedStatValue
                  target={countriesCount}
                  suffix={hasWorldwide ? '+' : ''}
                  limitMotion={limitMotion}
                  active={visible}
                />
              )}
            </p>
            <p className="mt-1 text-sm font-semibold text-ink">
              Eligible countries
            </p>
            <p className="text-xs text-ink-muted">
              {hasWorldwide ? 'Plus worldwide online programmes' : 'Across published listings'}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function ScrollRevealItem({
  children,
  direction = 'up',
  delayMs = 0,
  limitMotion,
  className = '',
}: {
  children: ReactNode;
  direction?: 'left' | 'right' | 'up';
  delayMs?: number;
  limitMotion: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [revealed, setRevealed] = useState(limitMotion);

  useEffect(() => {
    if (limitMotion) {
      setRevealed(true);
      return;
    }

    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.14, rootMargin: '0px 0px -24px 0px' }
    );
    observer.observe(el);

    const fallbackTimer = window.setTimeout(() => setRevealed(true), 2200);

    return () => {
      observer.disconnect();
      window.clearTimeout(fallbackTimer);
    };
  }, [limitMotion]);

  const dirClass =
    direction === 'left'
      ? 'ofu-reveal-left'
      : direction === 'right'
        ? 'ofu-reveal-right'
        : 'ofu-reveal-up';

  return (
    <div
      ref={ref}
      style={delayMs > 0 && !limitMotion ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={`ofu-reveal ${dirClass} ${revealed ? 'is-visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
}
