import {
  ArrowUpRight,
  GraduationCap,
  Lightbulb,
  Sprout,
  Wrench,
} from 'lucide-react';

const SHOWCASE_CARDS = [
  {
    id: 'education',
    categorySlug: 'education',
    label: 'Scholarships',
    title: 'Education & Study Funding',
    meta: 'Degrees, fellowships & training',
    href: '/explore?category=education',
    iconBg: 'bg-[#0B1F44] text-white',
    Icon: GraduationCap,
  },
  {
    id: 'agriculture',
    categorySlug: 'agriculture',
    label: 'Agriculture',
    title: 'Farming & Agribusiness',
    meta: 'Grants, loans & equipment',
    href: '/explore?category=agriculture',
    iconBg: 'bg-[#EEF2FA] text-[#4B6CB7] border border-[#4B6CB7]/25',
    Icon: Sprout,
  },
  {
    id: 'hackathons',
    categorySlug: 'hackathons',
    label: 'Competitions',
    title: 'Hackathons & Innovation',
    meta: 'Online & global challenges',
    href: '/explore?category=hackathons',
    iconBg: 'bg-[#FCA311] text-[#0B1F44]',
    Icon: Lightbulb,
  },
  {
    id: 'trades',
    categorySlug: 'trades-and-services',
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
  allowedCategorySlugs = null,
}: {
  onNavigate: (path: string) => void;
  allowedCategorySlugs?: string[] | null;
}) {
  const visibleCards =
    allowedCategorySlugs !== null
      ? SHOWCASE_CARDS.filter((card) =>
          allowedCategorySlugs.includes(card.categorySlug)
        )
      : SHOWCASE_CARDS;

  if (visibleCards.length === 0) {
    return null;
  }

  return (
    <div
      aria-label="Popular opportunity pathways"
      className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4 sm:gap-4"
    >
      {visibleCards.map((card) => {
        const Icon = card.Icon;

        return (
          <button
            key={card.id}
            type="button"
            onClick={() => onNavigate(card.href)}
            className="group flex min-h-14 h-full w-full items-start gap-3.5 rounded-[var(--radius-card)] border border-white/15 bg-white/95 p-4 text-left shadow-[0_14px_30px_-18px_rgba(0,0,0,0.4)] hover:bg-white hover:border-[#4B6CB7] cursor-pointer"
          >
            <span
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] ${card.iconBg}`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[#4B6CB7]">
                  {card.label}
                </p>
                <ArrowUpRight
                  className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-[#0B1F44]"
                  aria-hidden="true"
                />
              </div>
              <p className="font-display text-base font-bold leading-snug text-[#0B1F44]">
                {card.title}
              </p>
              <p className="text-sm leading-snug text-ink-muted">
                {card.meta}
              </p>
            </div>
          </button>
        );
      })}
      </div>
  );
}
