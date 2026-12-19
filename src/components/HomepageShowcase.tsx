import { ReactNode, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  GraduationCap,
  Lightbulb,
  Sprout,
  Wrench,
} from 'lucide-react';
import { HighlightsStats } from '../types/opportunity';

/**
 * Detects user reduced-motion preference or slow/data-saver mobile connections
 * so animations automatically turn off when conserving battery or data.
 */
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
    id: 'scholarship',
    label: 'Scholarship',
    title: 'Study Support Grant',
    meta: 'Education · Open worldwide',
    href: '/explore?category=education',
    accentBorder: 'border-l-[#064e3b]',
    iconBg: 'bg-[#064e3b] text-surface-white',
    floatClass: 'ofu-float-a',
    Icon: GraduationCap,
  },
  {
    id: 'farm-grant',
    label: 'Farm grant',
    title: 'Equipment & Seed Fund',
    meta: 'Agriculture · Local farmers',
    href: '/explore?category=agriculture',
    accentBorder: 'border-l-[#059669]',
    iconBg: 'bg-[#ecfdf5] text-[#064e3b] border border-[#059669]/35',
    floatClass: 'ofu-float-b',
    Icon: Sprout,
  },
  {
    id: 'hackathon',
    label: 'Hackathon',
    title: 'Low-Data Build Sprint',
    meta: 'Hackathons · Online & in person',
    href: '/explore?category=hackathons',
    accentBorder: 'border-l-[#f5a623]',
    iconBg: 'bg-[#f5a623] text-[#064e3b]',
    floatClass: 'ofu-float-c',
    Icon: Lightbulb,
  },
  {
    id: 'tailoring',
    label: 'Tailoring contract',
    title: 'Uniform Supply Open Call',
    meta: 'Trades & services · Local',
    href: '/explore?category=trades-and-services',
    accentBorder: 'border-l-[#b45309]',
    iconBg: 'bg-[#fef3c7] text-[#78350f] border border-[#b45309]/30',
    floatClass: 'ofu-float-d',
    Icon: Wrench,
  },
];

export function HeroFloatingCards({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  return (
    <div
      aria-label="Example opportunity categories"
      className="ofu-hero-showcase grid grid-cols-2 gap-3 sm:gap-4 lg:gap-4"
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
            <button
              type="button"
              onClick={() => onNavigate(card.href)}
              className={`${card.floatClass} ${card.accentBorder} ofu-home-card-tap group flex h-full w-full flex-col justify-between rounded-[var(--radius-card)] border border-hairline border-l-4 bg-surface-white p-3.5 sm:p-4 text-left shadow-sm cursor-pointer`}
            >
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] ${card.iconBg}`}
                >
                  <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <ArrowUpRight
                  className="h-4 w-4 shrink-0 text-ink-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary"
                  aria-hidden="true"
                />
              </div>

              <div className="mt-3 space-y-0.5">
                <p className="text-xs font-semibold text-primary">
                  {card.label}
                </p>
                <p className="text-sm font-semibold leading-snug text-ink">
                  {card.title}
                </p>
                <p className="text-xs leading-snug text-ink-muted">
                  {card.meta}
                </p>
              </div>
            </button>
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
      // Cubic ease-out for crisp natural settling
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
      className="border-b border-hairline bg-card"
    >
      <div
        ref={stripRef}
        className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
          <div className="rounded-[var(--radius-card)] border border-hairline bg-surface-white px-5 py-4">
            <p className="font-display text-3xl font-semibold text-primary sm:text-4xl">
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
            <p className="mt-1 text-sm font-medium text-ink">
              Published opportunities
            </p>
            <p className="text-xs text-ink-muted">Live from the directory</p>
          </div>

          <div className="rounded-[var(--radius-card)] border border-hairline bg-surface-white px-5 py-4">
            <p className="font-display text-3xl font-semibold text-primary sm:text-4xl">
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
            <p className="mt-1 text-sm font-medium text-ink">
              Active categories
            </p>
            <p className="text-xs text-ink-muted">
              From trades &amp; farming to hackathons
            </p>
          </div>

          <div className="rounded-[var(--radius-card)] border border-hairline bg-surface-white px-5 py-4">
            <p className="font-display text-3xl font-semibold text-primary sm:text-4xl">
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
            <p className="mt-1 text-sm font-medium text-ink">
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

    // Safety fallback so content is never stuck hidden on unusual mobile viewports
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
