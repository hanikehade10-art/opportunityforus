import {
  ArrowUpRight,
  GraduationCap,
  Lightbulb,
  Sprout,
  Wrench,
} from 'lucide-react';
import { HighlightsStats } from '../types/opportunity';

const SHOWCASE_CARDS = [
  {
    id: 'education',
    label: 'Scholarships',
    title: 'Education & Study Funding',
    meta: 'Degrees, fellowships & training',
    href: '/explore?category=education',
    iconBg: 'bg-[#0B1F44] text-white',
    Icon: GraduationCap,
  },
  {
    id: 'agriculture',
    label: 'Agriculture',
    title: 'Farming & Agribusiness',
    meta: 'Grants, loans & equipment',
    href: '/explore?category=agriculture',
    iconBg: 'bg-[#EEF2FA] text-[#4B6CB7] border border-[#4B6CB7]/25',
    Icon: Sprout,
  },
  {
    id: 'hackathons',
    label: 'Competitions',
    title: 'Hackathons & Innovation',
    meta: 'Online & global challenges',
    href: '/explore?category=hackathons',
    iconBg: 'bg-[#FCA311] text-[#0B1F44]',
    Icon: Lightbulb,
  },
  {
    id: 'trades',
    label: 'Trades & Skills',
    title: 'Artisans & Contracts',
    meta: 'Tenders, apprenticeships & work',
    href: '/explore?category=trades-and-services',
    iconBg: 'bg-[#F1F5F9] text-[#0B1F44] border border-[#E2E8F0]',
    Icon: Wrench,
  },
];

export function HeroPathways({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  return (
    <div
      aria-label="Popular opportunity pathways"
      className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4 sm:gap-4"
    >
      {SHOWCASE_CARDS.map((card) => {
        const Icon = card.Icon;

        return (
          <button
            key={card.id}
            type="button"
            onClick={() => onNavigate(card.href)}
            className="group flex h-full w-full items-start gap-3.5 rounded-[var(--radius-card)] border border-white/15 bg-white/95 p-4 text-left shadow-[0_14px_30px_-18px_rgba(0,0,0,0.4)] hover:bg-white hover:border-[#4B6CB7] cursor-pointer"
          >
            <span
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] ${card.iconBg}`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>

            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#4B6CB7]">
                  {card.label}
                </p>
                <ArrowUpRight
                  className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-[#0B1F44]"
                  aria-hidden="true"
                />
              </div>
              <p className="font-display text-sm font-bold leading-snug text-[#0B1F44]">
                {card.title}
              </p>
              <p className="text-xs leading-snug text-ink-muted">
                {card.meta}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}

export function LiveCountersStrip({
  stats,
  loading,
}: {
  stats?: HighlightsStats;
  loading: boolean;
}) {
  const listingsCount = stats?.listingsCount ?? 0;
  const categoriesCount = stats?.categoriesCount ?? 13;
  const countriesCount = stats?.countriesCount ?? 0;
  const hasWorldwide = stats?.hasWorldwide ?? false;

  return (
    <section
      aria-label="Live directory snapshot"
      className="border-b border-hairline bg-white"
    >
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="grid grid-cols-1 divide-y divide-hairline sm:grid-cols-3 sm:divide-y-0 sm:divide-x">
          <div className="py-4 sm:py-1 sm:pr-8">
            <p className="font-display text-3xl font-extrabold text-[#0B1F44] sm:text-4xl">
              {loading && !stats ? (
                <span className="ofu-skeleton inline-block h-9 w-16 align-middle" />
              ) : (
                <span className="tabular-nums">
                  {listingsCount.toLocaleString('en-US')}
                </span>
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
                <span className="tabular-nums">
                  {categoriesCount.toLocaleString('en-US')}
                </span>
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
                <span className="tabular-nums">
                  {countriesCount.toLocaleString('en-US')}
                  {hasWorldwide ? '+' : ''}
                </span>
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
