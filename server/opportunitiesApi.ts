import {
  createSupabaseAdminClient,
  createSupabaseAnonClient,
  createSupabaseUserClient,
} from './supabaseAdmin';
import {
  DirectoryViewerContext,
  canViewerSeeCategorySlug,
  filterCategoriesForViewer,
  filterOpportunitySummariesForViewer,
  isViewerCategoryRestricted,
} from './categoryPersonalisation';
import {
  CategoryRecord,
  ExploreResponse,
  HighlightsResponse,
  OpportunityDetail,
  OpportunityStatus,
  OpportunitySummary,
  TagRecord,
  computeOpportunityLabels,
  getDefaultOpportunityImage,
} from '../src/types/opportunity';

export interface RawOpportunityRow {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  source_url: string;
  apply_url: string;
  eligibility_text: string;
  benefits_text: string;
  required_documents: string;
  who_can_apply: string;
  eligible_countries: string[] | null;
  is_worldwide: boolean;
  location_text: string;
  format: 'online' | 'physical' | 'hybrid';
  funding_type: string;
  amount_min: number | null;
  amount_max: number | null;
  currency: string | null;
  opens_at?: string | null;
  deadline_at: string | null;
  deadline_timezone: string | null;
  is_rolling: boolean;
  last_checked_at: string | null;
  published_at: string | null;
  image_url?: string | null;
  image_alt?: string | null;
  image_width?: number | null;
  image_height?: number | null;
  updated_at: string;
  status?: OpportunityStatus;
  is_verified: boolean;
  verified_at: string | null;
  verification_evidence: string | null;
  is_sample: boolean;
  categories: CategoryRecord | CategoryRecord[] | null;
  organisations:
    | {
        id: string;
        name: string;
        description: string;
        website: string | null;
        contact_email: string | null;
        country: string | null;
        is_sample: boolean;
      }
    | {
        id: string;
        name: string;
        description: string;
        website: string | null;
        contact_email: string | null;
        country: string | null;
        is_sample: boolean;
      }[]
    | null;
  opportunity_tags:
    | {
        tags: TagRecord | TagRecord[] | null;
      }[]
    | null;
}

export const SUMMARY_SELECT_BASE = `
  id,
  slug,
  title,
  summary,
  format,
  location_text,
  eligible_countries,
  is_worldwide,
  funding_type,
  amount_min,
  amount_max,
  currency,
  opens_at,
  deadline_at,
  deadline_timezone,
  is_rolling,
  published_at,
  status,
  is_verified,
  is_sample,
  categories ( id, name, slug, description, sort_order ),
  organisations ( id, name, website, country, is_sample ),
  opportunity_tags ( tags ( id, name, slug, tag_type ) )
`;

export const SUMMARY_IMAGE_COLS = `image_url, image_alt, image_width, image_height, `;

export const SUMMARY_SELECT = `${SUMMARY_IMAGE_COLS}${SUMMARY_SELECT_BASE}`;

export function isMissingOptionalSchemaColumnError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  return (
    (err.code === '42703' || err.code === 'PGRST204') &&
    /(opens_at|image_url|image_alt|image_width|image_height)/i.test(
      err.message ?? ''
    )
  );
}

const DETAIL_SELECT_BASE = `
  id,
  slug,
  title,
  summary,
  description,
  source_url,
  apply_url,
  eligibility_text,
  benefits_text,
  required_documents,
  who_can_apply,
  eligible_countries,
  is_worldwide,
  location_text,
  format,
  funding_type,
  amount_min,
  amount_max,
  currency,
  opens_at,
  deadline_at,
  deadline_timezone,
  is_rolling,
  last_checked_at,
  published_at,
  updated_at,
  status,
  is_verified,
  verified_at,
  verification_evidence,
  is_sample,
  categories ( id, name, slug, description, sort_order ),
  organisations ( id, name, description, website, contact_email, country, is_sample ),
  opportunity_tags ( tags ( id, name, slug, tag_type ) )
`;

const DETAIL_SELECT = `${SUMMARY_IMAGE_COLS}${DETAIL_SELECT_BASE}`;

const AUTO_EXPIRY_SWEEP_INTERVAL_MS = 60_000;
let lastExpirySweepAt = 0;
let inFlightExpirySweep: Promise<number> | null = null;

export function buildActiveDeadlineOrFilter(nowIso = new Date().toISOString()): string {
  return `is_rolling.eq.true,deadline_at.is.null,deadline_at.gt.${nowIso}`;
}

export function isRowDeadlineExpired(
  row: {
    status?: string | null;
    is_rolling: boolean;
    deadline_at: string | null;
  },
  nowMs = Date.now()
): boolean {
  if (row.status === 'expired') return true;
  if (row.is_rolling || !row.deadline_at) return false;
  const parsed = Date.parse(row.deadline_at);
  return !Number.isNaN(parsed) && parsed <= nowMs;
}

/**
 * Keeps opportunity status and System moderation_log entries up-to-date
 * even when free hosting has been asleep or pg_cron has not run yet.
 * Throttled so frequent directory requests stay fast.
 */
export async function expireOverdueOpportunitiesIfNeeded(
  force = false
): Promise<number> {
  const now = Date.now();
  if (!force && now - lastExpirySweepAt < AUTO_EXPIRY_SWEEP_INTERVAL_MS) {
    return 0;
  }
  if (inFlightExpirySweep) {
    return inFlightExpirySweep;
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return 0;
  }

  inFlightExpirySweep = (async () => {
    try {
      const rpcRes = await admin.rpc('expire_past_deadline_opportunities');
      if (!rpcRes.error) {
        lastExpirySweepAt = Date.now();
        return typeof rpcRes.data === 'number' ? rpcRes.data : 0;
      }

      // Fallback when migration 012 has not been executed yet in Supabase
      const nowIso = new Date().toISOString();
      const { data: expiredRows, error: updateErr } = await admin
        .from('opportunities')
        .update({ status: 'expired' })
        .eq('status', 'published')
        .eq('is_rolling', false)
        .not('deadline_at', 'is', null)
        .lte('deadline_at', nowIso)
        .select('id, title, slug, deadline_at, organisations ( name )');

      if (updateErr) {
        return 0;
      }

      const rows = (expiredRows ?? []) as Array<{
        id: string;
        title: string;
        slug: string;
        deadline_at: string | null;
        organisations?: { name: string } | { name: string }[] | null;
      }>;

      for (const row of rows) {
        const orgObj = Array.isArray(row.organisations)
          ? row.organisations[0]
          : row.organisations;
        const orgName = orgObj?.name?.trim() || 'Unknown organisation';
        const baseLog = {
          actor_id: null,
          action: 'auto_expired',
          target_type: 'opportunity',
          target_id: row.id,
          reason: `Deadline passed automatically for “${row.title}”`,
        };
        const { error: logErr } = await admin.from('moderation_log').insert({
          ...baseLog,
          metadata: {
            title: row.title,
            slug: row.slug,
            organisation: orgName,
            status: 'expired',
            previous_status: 'published',
            deadline_at: row.deadline_at,
            auto_expired: true,
          },
        });
        if (logErr) {
          await admin.from('moderation_log').insert(baseLog);
        }
      }

      lastExpirySweepAt = Date.now();
      return rows.length;
    } catch {
      return 0;
    } finally {
      inFlightExpirySweep = null;
    }
  })();

  return inFlightExpirySweep;
}

function firstOrNull<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? (val[0] ?? null) : val;
}

function mapTags(
  oppTags: RawOpportunityRow['opportunity_tags']
): TagRecord[] {
  if (!oppTags) return [];
  const tags: TagRecord[] = [];
  for (const row of oppTags) {
    const tag = firstOrNull(row.tags);
    if (tag) tags.push(tag);
  }
  return tags;
}

export function mapSummary(row: RawOpportunityRow): OpportunitySummary {
  const category = firstOrNull(row.categories);
  const org = firstOrNull(row.organisations);
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    format: row.format,
    location_text: row.location_text,
    eligible_countries: row.eligible_countries ?? [],
    is_worldwide: row.is_worldwide,
    funding_type: row.funding_type,
    amount_min: row.amount_min,
    amount_max: row.amount_max,
    currency: row.currency,
    opens_at: row.opens_at ?? null,
    deadline_at: row.deadline_at,
    deadline_timezone: row.deadline_timezone,
    is_rolling: row.is_rolling,
    published_at: row.published_at,
    ...(() => {
      const defaultImage = getDefaultOpportunityImage(row.slug);
      return {
        image_url: row.image_url || defaultImage?.url || null,
        image_alt:
          row.image_alt ||
          (row.image_url ? null : defaultImage?.alt ?? null),
        image_width:
          row.image_width ??
          (row.image_url ? null : defaultImage?.width ?? null),
        image_height:
          row.image_height ??
          (row.image_url ? null : defaultImage?.height ?? null),
      };
    })(),
    status: row.status,
    is_verified: row.is_verified,
    is_sample: row.is_sample,
    category,
    organisation: org
      ? {
          id: org.id,
          name: org.name,
          website: org.website,
          country: org.country,
          is_sample: org.is_sample,
        }
      : null,
    tags: mapTags(row.opportunity_tags),
    labels: computeOpportunityLabels({
      status: row.status,
      opens_at: row.opens_at ?? null,
      deadline_at: row.deadline_at,
      deadline_timezone: row.deadline_timezone,
      is_rolling: row.is_rolling,
      published_at: row.published_at,
    }),
  };
}

function mapDetail(row: RawOpportunityRow): OpportunityDetail {
  const base = mapSummary(row);
  const org = firstOrNull(row.organisations);
  return {
    ...base,
    description: row.description,
    source_url: row.source_url,
    apply_url: row.apply_url,
    eligibility_text: row.eligibility_text,
    benefits_text: row.benefits_text,
    required_documents: row.required_documents,
    who_can_apply: row.who_can_apply,
    duration_text: null,
    application_instructions: null,
    last_checked_at: row.last_checked_at,
    updated_at: row.updated_at,
    verified_at: row.verified_at,
    verification_evidence: row.verification_evidence,
    organisation: org
      ? {
          id: org.id,
          name: org.name,
          description: org.description,
          website: org.website,
          contact_email: org.contact_email,
          country: org.country,
          is_sample: org.is_sample,
        }
      : null,
  };
}

function matchesSearch(item: OpportunitySummary & { description?: string; eligibility_text?: string; who_can_apply?: string }, q: string): boolean {
  const terms = q
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);

  if (terms.length === 0) return true;

  const haystack = [
    item.title,
    item.summary,
    item.description ?? '',
    item.eligibility_text ?? '',
    item.who_can_apply ?? '',
    item.location_text,
    item.category?.name ?? '',
    item.organisation?.name ?? '',
    ...item.tags.map((t) => `${t.name} ${t.slug}`),
  ]
    .join(' ')
    .toLowerCase();

  return terms.every((term) => haystack.includes(term));
}

export interface ExploreQueryParams {
  q?: string;
  category?: string;
  tag?: string;
  country?: string;
  location?: string;
  format?: string;
  funding?: string;
  deadline?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
}

export interface ExploreFilterableEntry {
  summaryItem: OpportunitySummary;
  description?: string;
  eligibility_text?: string;
  who_can_apply?: string;
}

export function filterAndSortExploreEntries(
  entries: ExploreFilterableEntry[],
  params: ExploreQueryParams
): OpportunitySummary[] {
  const q = (params.q ?? '').trim();
  const categorySlug = (params.category ?? '').trim().toLowerCase();
  const tagSlug = (params.tag ?? '').trim().toLowerCase();
  const country = (params.country ?? '').trim().toUpperCase();
  const location = (params.location ?? '').trim().toLowerCase();
  const format = (params.format ?? '').trim().toLowerCase();
  const funding = (params.funding ?? '').trim().toLowerCase();
  const deadline = (params.deadline ?? '').trim().toLowerCase();
  const sort = (params.sort ?? 'newest').trim().toLowerCase();

  let filtered = entries
    .filter(({ summaryItem, description, eligibility_text, who_can_apply }) => {
      // Explore shows expired listings ONLY when a person explicitly asks for them
      if (deadline === 'expired') {
        if (!summaryItem.labels.isExpired) return false;
      } else if (summaryItem.labels.isExpired) {
        return false;
      }

      if (q && !matchesSearch({ ...summaryItem, description, eligibility_text, who_can_apply }, q)) {
        return false;
      }
      if (categorySlug && summaryItem.category?.slug !== categorySlug) {
        return false;
      }
      if (tagSlug && !summaryItem.tags.some((t) => t.slug === tagSlug)) {
        return false;
      }
      if (country) {
        if (country === 'WORLDWIDE') {
          if (!summaryItem.is_worldwide) return false;
        } else if (
          !summaryItem.is_worldwide &&
          !summaryItem.eligible_countries.includes(country)
        ) {
          return false;
        }
      }
      if (location && !summaryItem.location_text.toLowerCase().includes(location)) {
        return false;
      }
      if (format && summaryItem.format !== format) {
        return false;
      }
      if (funding && summaryItem.funding_type.toLowerCase() !== funding) {
        return false;
      }
      if (deadline && deadline !== 'expired') {
        if (deadline === 'opens_soon' && !summaryItem.labels.isOpensSoon) {
          return false;
        }
        if (deadline === 'closing_soon' && !summaryItem.labels.isClosingSoon) {
          return false;
        }
        if (deadline === 'rolling' && !summaryItem.is_rolling) {
          return false;
        }
        if (deadline === 'open' && summaryItem.labels.isOpensSoon) {
          return false;
        }
      }
      return true;
    })
    .map((entry) => entry.summaryItem);

  // Sorting
  if (sort === 'closing_soon') {
    filtered = filtered.sort((a, b) => {
      if (a.labels.isExpired !== b.labels.isExpired) {
        return a.labels.isExpired ? 1 : -1;
      }
      if (a.is_rolling !== b.is_rolling) {
        return a.is_rolling ? 1 : -1;
      }
      const aTime = a.deadline_at ? Date.parse(a.deadline_at) : Number.MAX_SAFE_INTEGER;
      const bTime = b.deadline_at ? Date.parse(b.deadline_at) : Number.MAX_SAFE_INTEGER;
      return aTime - bTime;
    });
  } else if (sort === 'opening_soon' || sort === 'opens_at') {
    filtered = filtered.sort((a, b) => {
      const aHas = Boolean(a.opens_at && !Number.isNaN(Date.parse(a.opens_at)));
      const bHas = Boolean(b.opens_at && !Number.isNaN(Date.parse(b.opens_at)));
      if (aHas !== bHas) {
        return aHas ? -1 : 1;
      }
      if (!aHas && !bHas) {
        const aPub = a.published_at ? Date.parse(a.published_at) : 0;
        const bPub = b.published_at ? Date.parse(b.published_at) : 0;
        return bPub - aPub;
      }
      if (a.labels.isOpensSoon !== b.labels.isOpensSoon) {
        return a.labels.isOpensSoon ? -1 : 1;
      }
      const aOpen = Date.parse(a.opens_at!);
      const bOpen = Date.parse(b.opens_at!);
      return aOpen - bOpen;
    });
  } else {
    filtered = filtered.sort((a, b) => {
      const aTime = a.published_at ? Date.parse(a.published_at) : 0;
      const bTime = b.published_at ? Date.parse(b.published_at) : 0;
      return bTime - aTime;
    });
  }

  return filtered;
}

function getDirectoryClient(viewer?: DirectoryViewerContext | null) {
  if (viewer?.accessToken) {
    const userClient = createSupabaseUserClient(viewer.accessToken);
    if (userClient) return userClient;
  }
  return createSupabaseAnonClient();
}

export async function queryExploreOpportunities(
  params: ExploreQueryParams,
  viewer?: DirectoryViewerContext | null
): Promise<ExploreResponse> {
  const client = getDirectoryClient(viewer);
  if (!client) {
    throw new Error('DIRECTORY_UNAVAILABLE');
  }

  await expireOverdueOpportunitiesIfNeeded();

  const page = Math.max(1, Number.isFinite(params.page) ? Number(params.page) : 1);
  const pageSize = Math.min(
    20,
    Math.max(1, Number.isFinite(params.pageSize) ? Number(params.pageSize) : 6)
  );
  const wantsExpired = (params.deadline ?? '').trim().toLowerCase() === 'expired';
  const statusesToQuery: OpportunityStatus[] = wantsExpired
    ? ['published', 'expired']
    : ['published'];

  const hasSearchQuery = (params.q ?? '').trim().length > 0;
  const searchCols = hasSearchQuery
    ? ', description, eligibility_text, who_can_apply'
    : '';

  const restricted = isViewerCategoryRestricted(viewer);

  const [catsRes, tagsRes] = await Promise.all([
    client
      .from('categories')
      .select('id, name, slug, description, sort_order')
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
    client
      .from('tags')
      .select('id, name, slug, tag_type')
      .order('name', { ascending: true }),
  ]);

  if (catsRes.error || tagsRes.error) {
    throw new Error('DIRECTORY_QUERY_FAILED');
  }

  const allCategories = (catsRes.data ?? []) as CategoryRecord[];
  const visibleCategories = filterCategoriesForViewer(allCategories, viewer);
  const tags = (tagsRes.data ?? []) as TagRecord[];

  if (restricted && visibleCategories.length === 0) {
    return {
      items: [],
      total: 0,
      page: 1,
      pageSize,
      totalPages: 1,
      categories: [],
      tags,
      countries: [],
      fundingTypes: [],
      restrictedToSelectedCategories: true,
      selectedCategories: viewer.selectedCategories,
    };
  }

  const allowedCategoryIds = visibleCategories.map((c) => c.id);

  let oppsQuery = client
    .from('opportunities')
    .select(`${SUMMARY_SELECT}${searchCols}`)
    .in('status', statusesToQuery)
    .order('published_at', { ascending: false });

  if (restricted) {
    oppsQuery = oppsQuery.in('category_id', allowedCategoryIds);
  }

  const oppsRes = await oppsQuery;

  let oppsData: unknown = oppsRes.data;
  let oppsError = oppsRes.error;
  if (isMissingOptionalSchemaColumnError(oppsError)) {
    let fallbackQuery = client
      .from('opportunities')
      .select(`${SUMMARY_SELECT_BASE}${searchCols}`)
      .in('status', statusesToQuery)
      .order('published_at', { ascending: false });
    if (restricted) {
      fallbackQuery = fallbackQuery.in('category_id', allowedCategoryIds);
    }
    const fallback = await fallbackQuery;
    oppsData = fallback.data;
    oppsError = fallback.error;
  }

  if (oppsError) {
    throw new Error('DIRECTORY_QUERY_FAILED');
  }

  const rawRows = (oppsData ?? []) as unknown as RawOpportunityRow[];

  const mappedWithText: ExploreFilterableEntry[] = rawRows
    .map((row) => ({
      summaryItem: mapSummary(row),
      description: row.description,
      eligibility_text: row.eligibility_text,
      who_can_apply: row.who_can_apply,
    }))
    .filter((entry) =>
      canViewerSeeCategorySlug(entry.summaryItem.category?.slug, viewer)
    );

  // Collect facets from the visibility pool (exclude expired unless explicitly viewing expired)
  const facetPool = mappedWithText.filter((entry) =>
    wantsExpired ? entry.summaryItem.labels.isExpired : !entry.summaryItem.labels.isExpired
  );
  const countrySet = new Set<string>();
  const fundingSet = new Set<string>();
  for (const entry of facetPool) {
    for (const c of entry.summaryItem.eligible_countries) {
      if (c) countrySet.add(c);
    }
    if (entry.summaryItem.funding_type) {
      fundingSet.add(entry.summaryItem.funding_type);
    }
  }

  const filtered = filterAndSortExploreEntries(mappedWithText, params);

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const items = filtered.slice(start, start + pageSize);

  return {
    items,
    total,
    page: safePage,
    pageSize,
    totalPages,
    categories: visibleCategories,
    tags,
    countries: Array.from(countrySet).sort(),
    fundingTypes: Array.from(fundingSet).sort(),
    restrictedToSelectedCategories: restricted,
    selectedCategories: viewer?.selectedCategories,
  };
}

export async function queryHomepageHighlights(
  viewer?: DirectoryViewerContext | null
): Promise<HighlightsResponse> {
  const client = getDirectoryClient(viewer);
  if (!client) {
    throw new Error('DIRECTORY_UNAVAILABLE');
  }

  await expireOverdueOpportunitiesIfNeeded();

  const nowMs = Date.now();
  const activeFilter = buildActiveDeadlineOrFilter(new Date(nowMs).toISOString());
  const restricted = isViewerCategoryRestricted(viewer);

  const catsRes = await client
    .from('categories')
    .select('id, name, slug, description, sort_order')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  if (catsRes.error) {
    throw new Error('DIRECTORY_QUERY_FAILED');
  }

  const allCategories = (catsRes.data ?? []) as CategoryRecord[];
  const visibleCategories = filterCategoriesForViewer(allCategories, viewer);

  if (restricted && visibleCategories.length === 0) {
    return {
      featured: [],
      latest: [],
      categories: [],
      stats: {
        listingsCount: 0,
        categoriesCount: 0,
        countriesCount: 0,
        hasWorldwide: false,
      },
      restrictedToSelectedCategories: true,
      selectedCategories: viewer.selectedCategories,
    };
  }

  const allowedCategoryIds = visibleCategories.map((c) => c.id);

  let oppsQuery = client
    .from('opportunities')
    .select(SUMMARY_SELECT)
    .eq('status', 'published')
    .or(activeFilter)
    .order('published_at', { ascending: false })
    .limit(restricted ? 40 : 16);

  let statsQuery = client
    .from('opportunities')
    .select('eligible_countries, is_worldwide, is_rolling, deadline_at, status, category_id')
    .eq('status', 'published');

  if (restricted) {
    oppsQuery = oppsQuery.in('category_id', allowedCategoryIds);
    statsQuery = statsQuery.in('category_id', allowedCategoryIds);
  }

  const [oppsRes, statsRes] = await Promise.all([oppsQuery, statsQuery]);

  let oppsData: unknown = oppsRes.data;
  let oppsError = oppsRes.error;
  if (isMissingOptionalSchemaColumnError(oppsError)) {
    let fallbackQuery = client
      .from('opportunities')
      .select(SUMMARY_SELECT_BASE)
      .eq('status', 'published')
      .or(activeFilter)
      .order('published_at', { ascending: false })
      .limit(restricted ? 40 : 16);
    if (restricted) {
      fallbackQuery = fallbackQuery.in('category_id', allowedCategoryIds);
    }
    const fallback = await fallbackQuery;
    oppsData = fallback.data;
    oppsError = fallback.error;
  }

  if (oppsError) {
    throw new Error('DIRECTORY_QUERY_FAILED');
  }

  const all = filterOpportunitySummariesForViewer(
    ((oppsData ?? []) as unknown as RawOpportunityRow[])
      .map(mapSummary)
      .filter((item) => !item.labels.isExpired),
    viewer
  );
  const latest = all.slice(0, 3);

  // Pick 3 featured records across diverse categories so artisans/farmers/competitions/creatives stand out
  const featured: OpportunitySummary[] = [];
  const usedCategories = new Set<string>();
  for (const item of all) {
    const catSlug = item.category?.slug ?? item.id;
    if (!usedCategories.has(catSlug)) {
      featured.push(item);
      usedCategories.add(catSlug);
    }
    if (featured.length === 3) break;
  }
  if (featured.length < 3) {
    for (const item of all) {
      if (!featured.some((f) => f.id === item.id)) {
        featured.push(item);
      }
      if (featured.length === 3) break;
    }
  }

  const allowedIdSet = new Set(allowedCategoryIds);
  const statsRows = (
    (statsRes.data ?? []) as Array<{
      eligible_countries: string[] | null;
      is_worldwide: boolean;
      is_rolling: boolean;
      deadline_at: string | null;
      status?: string | null;
      category_id?: string | null;
    }>
  ).filter(
    (row) =>
      !isRowDeadlineExpired(row, nowMs) &&
      (!restricted || (row.category_id ? allowedIdSet.has(row.category_id) : false))
  );

  const distinctCountries = new Set<string>();
  let hasWorldwide = false;
  for (const row of statsRows) {
    if (row.is_worldwide) hasWorldwide = true;
    for (const code of row.eligible_countries ?? []) {
      const cleaned = code.trim().toUpperCase();
      if (cleaned) distinctCountries.add(cleaned);
    }
  }

  return {
    featured,
    latest,
    categories: visibleCategories,
    stats: {
      listingsCount: statsRows.length,
      categoriesCount: visibleCategories.length,
      countriesCount: distinctCountries.size,
      hasWorldwide,
    },
    restrictedToSelectedCategories: restricted,
    selectedCategories: viewer?.selectedCategories,
  };
}

export async function queryOpportunityBySlug(
  slug: string,
  viewer?: DirectoryViewerContext | null
): Promise<OpportunityDetail | null> {
  const client = getDirectoryClient(viewer);
  if (!client) {
    throw new Error('DIRECTORY_UNAVAILABLE');
  }

  const cleanSlug = slug.trim();
  if (!cleanSlug) return null;

  if (isViewerCategoryRestricted(viewer) && viewer.selectedCategories.length === 0) {
    return null;
  }

  await expireOverdueOpportunitiesIfNeeded();

  const initial = await client
    .from('opportunities')
    .select(DETAIL_SELECT)
    .eq('slug', cleanSlug)
    .in('status', ['published', 'expired'])
    .maybeSingle();

  let rawData: unknown = initial.data;
  let queryError = initial.error;
  if (isMissingOptionalSchemaColumnError(queryError)) {
    const fallback = await client
      .from('opportunities')
      .select(DETAIL_SELECT_BASE)
      .eq('slug', cleanSlug)
      .in('status', ['published', 'expired'])
      .maybeSingle();
    rawData = fallback.data;
    queryError = fallback.error;
  }

  if (queryError) {
    throw new Error('DIRECTORY_QUERY_FAILED');
  }

  if (!rawData) {
    return null;
  }

  const detail = mapDetail(rawData as unknown as RawOpportunityRow);
  if (!canViewerSeeCategorySlug(detail.category?.slug, viewer)) {
    return null;
  }

  return detail;
}

export async function queryPublishedSlugsForSitemap(): Promise<
  { slug: string; updated_at: string; opens_at?: string }[]
> {
  const anon = createSupabaseAnonClient();
  if (!anon) return [];

  await expireOverdueOpportunitiesIfNeeded();

  const nowMs = Date.now();
  const activeFilter = buildActiveDeadlineOrFilter(new Date(nowMs).toISOString());

  const initial = await anon
    .from('opportunities')
    .select('slug, updated_at, opens_at, is_rolling, deadline_at, status')
    .eq('status', 'published')
    .eq('is_sample', false)
    .or(activeFilter)
    .order('published_at', { ascending: false });

  let rawData: unknown = initial.data;
  let queryError = initial.error;
  if (isMissingOptionalSchemaColumnError(queryError)) {
    const fallback = await anon
      .from('opportunities')
      .select('slug, updated_at, is_rolling, deadline_at, status')
      .eq('status', 'published')
      .eq('is_sample', false)
      .or(activeFilter)
      .order('published_at', { ascending: false });
    rawData = fallback.data;
    queryError = fallback.error;
  }

  if (queryError || !rawData) return [];
  return (
    rawData as {
      slug: string;
      updated_at: string;
      opens_at?: string | null;
      is_rolling: boolean;
      deadline_at: string | null;
      status?: string | null;
    }[]
  )
    .filter((row) => !isRowDeadlineExpired(row, nowMs))
    .map((row) => {
      const entry: { slug: string; updated_at: string; opens_at?: string } = {
        slug: row.slug,
        updated_at: row.updated_at,
      };
      if (row.opens_at && row.opens_at.trim()) {
        entry.opens_at = row.opens_at;
      }
      return entry;
    });
}

const ALLOWED_REPORT_REASONS = new Set([
  'inaccurate',
  'expired',
  'suspicious',
  'duplicate',
  'broken_link',
  'other',
]);

export async function submitOpportunityReport(input: {
  opportunityId: string;
  reason: string;
  details: string;
}): Promise<{ ok: true }> {
  const oppId = input.opportunityId.trim();
  const reason = input.reason.trim().toLowerCase();
  const details = input.details.trim().slice(0, 1000);

  if (!oppId || !ALLOWED_REPORT_REASONS.has(reason)) {
    throw new Error('INVALID_REPORT');
  }

  const anon = createSupabaseAnonClient();
  const admin = createSupabaseAdminClient();
  if (!anon || !admin) {
    throw new Error('DIRECTORY_UNAVAILABLE');
  }

  // Confirm the opportunity exists and is publicly viewable before recording report
  const { data: opp, error: checkErr } = await anon
    .from('opportunities')
    .select('id')
    .eq('id', oppId)
    .in('status', ['published', 'expired'])
    .maybeSingle();

  if (checkErr || !opp) {
    throw new Error('OPPORTUNITY_NOT_FOUND');
  }

  const { error: insertErr } = await admin.from('reports').insert({
    opportunity_id: opp.id,
    reporter_id: null,
    reason,
    details,
    status: 'open',
  });

  if (insertErr) {
    throw new Error('REPORT_SAVE_FAILED');
  }

  return { ok: true };
}
