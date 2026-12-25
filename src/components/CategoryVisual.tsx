import {
  Banknote,
  BookOpen,
  Briefcase,
  Building2,
  Compass,
  GraduationCap,
  HeartHandshake,
  Lightbulb,
  Palette,
  Rocket,
  Sprout,
  Trophy,
  Wrench,
} from 'lucide-react';
import { CATEGORIES, CategoryItem } from '../data/homepageContent';

const CATEGORY_ICON_MAP = new Map<string, CategoryItem['iconName']>(
  CATEGORIES.map((c) => [c.id, c.iconName])
);

const CATEGORY_BLOCK_THEME: Record<
  string,
  { container: string; icon: string }
> = {
  education: {
    container: 'bg-[#0B1F44] text-white',
    icon: 'text-[#FCA311]',
  },
  funding: {
    container: 'bg-[#FEF3C7] border border-[#FCA311]/45 text-[#0B1F44]',
    icon: 'text-[#B45309]',
  },
  work: {
    container: 'bg-[#EEF2FA] border border-[#4B6CB7]/30 text-[#0B1F44]',
    icon: 'text-[#4B6CB7]',
  },
  learning: {
    container: 'bg-[#E0E7FF] border border-[#4B6CB7]/30 text-[#0B1F44]',
    icon: 'text-[#3730A3]',
  },
  competitions: {
    container: 'bg-[#FFEDD5] border border-[#EA580C]/35 text-[#7C2D12]',
    icon: 'text-[#C2410C]',
  },
  hackathons: {
    container: 'bg-[#0B1F44] text-white',
    icon: 'text-[#FCA311]',
  },
  business: {
    container: 'bg-[#F1F5F9] border border-[#CBD5E1] text-[#0B1F44]',
    icon: 'text-[#0B1F44]',
  },
  entrepreneurship: {
    container: 'bg-[#1E3A8A] text-white',
    icon: 'text-[#FCA311]',
  },
  'trades-and-services': {
    container: 'bg-[#FCA311]/25 border border-[#FCA311]/50 text-[#0B1F44]',
    icon: 'text-[#0B1F44]',
  },
  agriculture: {
    container: 'bg-[#DCFCE7] border border-[#16A34A]/30 text-[#14532D]',
    icon: 'text-[#15803D]',
  },
  'creative-industries': {
    container: 'bg-[#FCE7F3] border border-[#DB2777]/25 text-[#831843]',
    icon: 'text-[#BE185D]',
  },
  'community-and-social-impact': {
    container: 'bg-[#4B6CB7] text-white',
    icon: 'text-white',
  },
  other: {
    container: 'bg-[#EEF2FA] border border-[#4B6CB7]/30 text-[#0B1F44]',
    icon: 'text-[#4B6CB7]',
  },
};

export function getCategoryIconName(
  categorySlug?: string | null
): CategoryItem['iconName'] {
  if (!categorySlug) return 'Compass';
  return CATEGORY_ICON_MAP.get(categorySlug) ?? 'Compass';
}

export function getCategoryFallbackTheme(categorySlug?: string | null): {
  container: string;
  icon: string;
} {
  if (!categorySlug) {
    return CATEGORY_BLOCK_THEME.other;
  }
  return CATEGORY_BLOCK_THEME[categorySlug] ?? CATEGORY_BLOCK_THEME.other;
}

export function CategoryIcon({
  name,
  className = 'h-5 w-5 text-current shrink-0',
}: {
  name: CategoryItem['iconName'];
  className?: string;
}) {
  const props = { className, 'aria-hidden': true as const };
  switch (name) {
    case 'GraduationCap':
      return <GraduationCap {...props} />;
    case 'Banknote':
      return <Banknote {...props} />;
    case 'Briefcase':
      return <Briefcase {...props} />;
    case 'BookOpen':
      return <BookOpen {...props} />;
    case 'Trophy':
      return <Trophy {...props} />;
    case 'Building2':
      return <Building2 {...props} />;
    case 'Rocket':
      return <Rocket {...props} />;
    case 'Wrench':
      return <Wrench {...props} />;
    case 'Sprout':
      return <Sprout {...props} />;
    case 'Palette':
      return <Palette {...props} />;
    case 'HeartHandshake':
      return <HeartHandshake {...props} />;
    case 'Compass':
      return <Compass {...props} />;
    case 'Lightbulb':
      return <Lightbulb {...props} />;
  }
}
