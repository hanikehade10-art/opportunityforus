export type OpportunityFormat = 'online' | 'physical' | 'hybrid';

export type OpportunityStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'published'
  | 'rejected'
  | 'expired'
  | 'archived';

export interface CategoryRecord {
  id: string;
  name: string;
  slug: string;
  description: string;
  sort_order: number;
}

export interface TagRecord {
  id: string;
  name: string;
  slug: string;
  tag_type: 'audience' | 'subcategory' | 'topic';
}

export interface OrganisationSummary {
  id: string;
  name: string;
  description?: string;
  website: string | null;
  contact_email?: string | null;
  country: string | null;
  is_sample: boolean;
}

export interface OpportunityLabels {
  isExpired: boolean;
  isClosingSoon: boolean;
  isRecentlyAdded: boolean;
  isOpensSoon: boolean;
  isOpenNow: boolean;
  isRolling: boolean;
  daysUntilClose: number | null;
  daysUntilOpen: number | null;
}

export interface OpportunitySummary {
  id: string;
  slug: string;
  title: string;
  summary: string;
  format: OpportunityFormat;
  location_text: string;
  eligible_countries: string[];
  is_worldwide: boolean;
  funding_type: string;
  amount_min: number | null;
  amount_max: number | null;
  currency: string | null;
  opens_at: string | null;
  deadline_at: string | null;
  deadline_timezone: string | null;
  is_rolling: boolean;
  published_at: string | null;
  image_url: string | null;
  image_alt: string | null;
  image_width: number | null;
  image_height: number | null;
  status?: OpportunityStatus;
  is_verified: boolean;
  is_sample: boolean;
  category: CategoryRecord | null;
  organisation: OrganisationSummary | null;
  tags: TagRecord[];
  labels: OpportunityLabels;
}

export interface OpportunityDetail extends OpportunitySummary {
  description: string;
  source_url: string;
  apply_url: string;
  eligibility_text: string;
  benefits_text: string;
  required_documents: string;
  who_can_apply: string;
  duration_text: string | null;
  application_instructions: string | null;
  last_checked_at: string | null;
  updated_at: string;
  verified_at: string | null;
  verification_evidence: string | null;
}

export interface ExploreResponse {
  items: OpportunitySummary[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  categories: CategoryRecord[];
  tags: TagRecord[];
  countries: string[];
  fundingTypes: string[];
  restrictedToSelectedCategories?: boolean;
  selectedCategories?: string[];
}

export interface HighlightsResponse {
  available: OpportunitySummary[];
  categories: CategoryRecord[];
  restrictedToSelectedCategories?: boolean;
  selectedCategories?: string[];
}

export interface SavedOpportunityItem {
  saved_at: string;
  opportunity: OpportunitySummary;
}

export interface DashboardResponse {
  savedCount: number;
  closingSoon: OpportunitySummary[];
  recommended: OpportunitySummary[];
  hasProfilePreferences: boolean;
  newThisWeek: OpportunitySummary[];
  upcomingDeadlines: SavedOpportunityItem[];
  recentlyViewed: OpportunitySummary[];
  latest: OpportunitySummary[];
  categories: CategoryRecord[];
  totalPublishedCount: number;
  selectedCategories?: string[];
  hiddenSavedCount?: number;
}

const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function getCalendarDayIndex(date: Date, timeZone?: string | null): number | null {
  if (Number.isNaN(date.getTime())) return null;
  let formatted: string;
  try {
    formatted = new Intl.DateTimeFormat('en-CA', {
      timeZone: timeZone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    formatted = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  }
  const parts = formatted.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const [y, m, d] = parts;
  return Math.floor(Date.UTC(y, m - 1, d) / ONE_DAY_MS);
}

export function computeOpportunityLabels(
  input: {
    status?: OpportunityStatus;
    opens_at?: string | null;
    deadline_at: string | null;
    deadline_timezone?: string | null;
    is_rolling: boolean;
    published_at: string | null;
  },
  now = new Date()
): OpportunityLabels {
  const nowMs = now.getTime();
  let isExpired = input.status === 'expired';
  let isClosingSoon = false;
  let isRecentlyAdded = false;
  let isOpensSoon = false;
  let isOpenNow = false;
  const isRolling = Boolean(input.is_rolling);
  let daysUntilClose: number | null = null;
  let daysUntilOpen: number | null = null;

  const todayDay = getCalendarDayIndex(now, input.deadline_timezone);

  const opensMs =
    input.opens_at && !Number.isNaN(Date.parse(input.opens_at))
      ? Date.parse(input.opens_at)
      : null;

  let deadlineMs: number | null = null;
  if (!isExpired && !isRolling && input.deadline_at) {
    const parsedDeadline = Date.parse(input.deadline_at);
    if (!Number.isNaN(parsedDeadline)) {
      deadlineMs = parsedDeadline;
      const diff = deadlineMs - nowMs;
      if (diff <= 0) {
        isExpired = true;
      } else {
        const deadlineDay = getCalendarDayIndex(
          new Date(deadlineMs),
          input.deadline_timezone
        );
        daysUntilClose =
          todayDay !== null && deadlineDay !== null
            ? Math.max(0, deadlineDay - todayDay)
            : Math.max(0, Math.ceil(diff / ONE_DAY_MS));
        if (diff <= FOURTEEN_DAYS_MS || daysUntilClose <= 14) {
          isClosingSoon = true;
        }
      }
    }
  }

  if (!isExpired && opensMs !== null && opensMs > nowMs) {
    isOpensSoon = true;
    const opensDay = getCalendarDayIndex(
      new Date(opensMs),
      input.deadline_timezone
    );
    daysUntilOpen =
      todayDay !== null && opensDay !== null
        ? Math.max(0, opensDay - todayDay)
        : Math.max(1, Math.ceil((opensMs - nowMs) / ONE_DAY_MS));
  } else if (!isExpired) {
    isOpenNow = true;
  }

  if (input.published_at) {
    const pubMs = Date.parse(input.published_at);
    if (
      !Number.isNaN(pubMs) &&
      nowMs - pubMs >= 0 &&
      nowMs - pubMs <= SEVEN_DAYS_MS
    ) {
      isRecentlyAdded = true;
    }
  }

  return {
    isExpired,
    isClosingSoon,
    isRecentlyAdded,
    isOpensSoon,
    isOpenNow,
    isRolling,
    daysUntilClose,
    daysUntilOpen,
  };
}

export function formatFundingText(item: {
  funding_type: string;
  amount_min: number | null;
  amount_max: number | null;
  currency: string | null;
}): string {
  const typeLabel =
    item.funding_type.charAt(0).toUpperCase() + item.funding_type.slice(1);

  if (item.amount_min != null && item.amount_max != null && item.currency) {
    if (item.amount_min === item.amount_max) {
      return `${typeLabel} · ${item.currency} ${item.amount_min.toLocaleString('en-US')}`;
    }
    return `${typeLabel} · ${item.currency} ${item.amount_min.toLocaleString('en-US')}–${item.amount_max.toLocaleString('en-US')}`;
  }
  if (item.amount_max != null && item.currency) {
    return `${typeLabel} · Up to ${item.currency} ${item.amount_max.toLocaleString('en-US')}`;
  }
  if (item.amount_min != null && item.currency) {
    return `${typeLabel} · From ${item.currency} ${item.amount_min.toLocaleString('en-US')}`;
  }
  return typeLabel;
}

function formatInZone(
  dateValue: string | null,
  timeZone?: string | null
): string | null {
  if (!dateValue) return null;
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: timeZone || 'UTC',
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(date);
  }
}

export function formatOpensDateOnly(item: {
  opens_at: string | null;
  deadline_timezone: string | null;
}): string | null {
  return formatInZone(item.opens_at, item.deadline_timezone);
}

export function formatDeadlineDateOnly(item: {
  deadline_at: string | null;
  deadline_timezone: string | null;
  is_rolling: boolean;
}): string | null {
  if (item.is_rolling || !item.deadline_at) return null;
  return formatInZone(item.deadline_at, item.deadline_timezone);
}

export function formatOpensText(item: {
  opens_at: string | null;
  deadline_timezone: string | null;
}): string | null {
  const formatted = formatInZone(item.opens_at, item.deadline_timezone);
  if (!formatted) return null;
  return item.deadline_timezone
    ? `${formatted} (${item.deadline_timezone})`
    : formatted;
}

export function formatDeadlineText(item: {
  deadline_at: string | null;
  deadline_timezone: string | null;
  is_rolling: boolean;
}): string {
  if (item.is_rolling) {
    return 'Rolling deadline (open until filled)';
  }
  const formatted = formatInZone(item.deadline_at, item.deadline_timezone);
  if (!formatted) {
    return 'Not specified';
  }
  return item.deadline_timezone
    ? `${formatted} (${item.deadline_timezone})`
    : formatted;
}

export function formatOpeningAndDeadlineSummary(item: {
  opens_at: string | null;
  deadline_at: string | null;
  deadline_timezone: string | null;
  is_rolling: boolean;
}): string {
  const opensFormatted = formatInZone(item.opens_at, item.deadline_timezone);
  if (!opensFormatted) {
    return formatDeadlineText(item);
  }
  if (item.is_rolling) {
    return `Opens ${opensFormatted} · Rolling deadline`;
  }
  const closesFormatted = formatInZone(item.deadline_at, item.deadline_timezone);
  if (closesFormatted) {
    return `Opens ${opensFormatted} · Closes ${closesFormatted}`;
  }
  return `Opens ${opensFormatted}`;
}

export function formatShortDate(dateValue: string | null): string {
  if (!dateValue) return 'Not available';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return 'Not available';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatLocationOrCountries(item: {
  location_text: string;
  eligible_countries: string[];
  is_worldwide: boolean;
}): string {
  if (item.is_worldwide) {
    return item.location_text || 'Worldwide';
  }
  if (item.location_text) {
    return item.location_text;
  }
  if (item.eligible_countries.length > 0) {
    return item.eligible_countries.join(', ');
  }
  return 'Location not specified';
}

export function formatFormatLabel(format: OpportunityFormat): string {
  switch (format) {
    case 'online':
      return 'Online';
    case 'physical':
      return 'In person';
    case 'hybrid':
      return 'Hybrid (online & in person)';
  }
}

export interface DefaultOpportunityImage {
  url: string;
  alt: string;
  width: number;
  height: number;
}

const DEFAULT_LISTING_IMAGES: Record<string, DefaultOpportunityImage> = {
  'caine-prize-for-african-writing-2027': {
    url: '/assets/aistudio/1798212939606_cf9f7c6d.jpg',
    alt: 'Table of African short fiction anthologies, books, and manuscripts for the Caine Prize for African Writing',
    width: 2688,
    height: 1512,
  },
  'israel-ezeadiruo-foundation-isef': {
    url: '/assets/aistudio/1798213108538_48f9ce46.jpg',
    alt: 'Israel Ezeadiruo Foundation (ISEF) scholarship award ceremony in Makurdi with students holding scholarship cheques',
    width: 1728,
    height: 2304,
  },
};

export function getDefaultOpportunityImage(
  slug?: string | null
): DefaultOpportunityImage | null {
  if (!slug) return null;
  return DEFAULT_LISTING_IMAGES[slug] ?? null;
}
