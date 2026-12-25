import {
  createSupabaseAdminClient,
  createSupabaseAnonClient,
} from './supabaseAdmin';
import {
  CategoryRecord,
  ExploreResponse,
  HighlightsResponse,
  OpportunityDetail,
  OpportunitySummary,
  TagRecord,
  computeOpportunityLabels,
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
  updated_at: string;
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
  deadline_at,
  deadline_timezone,
  is_rolling,
  published_at,
  is_verified,
  is_sample,
  categories ( id, name, slug, description, sort_order ),
  organisations ( id, name, website, country, is_sample ),
  opportunity_tags ( tags ( id, name, slug, tag_type ) )
`;

export const SUMMARY_SELECT = `opens_at, ${SUMMARY_SELECT_BASE}`;

export function isMissingOpensAtError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  return (
    (err.code === '42703' || err.code === 'PGRST204') &&
    /opens_at/i.test(err.message ?? '')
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
  deadline_at,
  deadline_timezone,
  is_rolling,
  last_checked_at,
  published_at,
  updated_at,
  is_verified,
  verified_at,
  verification_evidence,
  is_sample,
  categories ( id, name, slug, description, sort_order ),
  organisations ( id, name, description, website, contact_email, country, is_sample ),
  opportunity_tags ( tags ( id, name, slug, tag_type ) )
`;

const DETAIL_SELECT = `opens_at, ${DETAIL_SELECT_BASE}`;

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
      opens_at: row.opens_at ?? null,
      deadline_at: row.deadline_at,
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

export async function queryExploreOpportunities(
  params: ExploreQueryParams
): Promise<ExploreResponse> {
  const anon = createSupabaseAnonClient();
  if (!anon) {
    throw new Error('DIRECTORY_UNAVAILABLE');
  }

  const page = Math.max(1, Number.isFinite(params.page) ? Number(params.page) : 1);
  const pageSize = Math.min(
    20,
    Math.max(1, Number.isFinite(params.pageSize) ? Number(params.pageSize) : 6)
  );

  // Fetch active categories, tags, and published opportunities via RLS-enforced anon client
  const [catsRes, tagsRes, oppsRes] = await Promise.all([
    anon
      .from('categories')
      .select('id, name, slug, description, sort_order')
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
    anon
      .from('tags')
      .select('id, name, slug, tag_type')
      .order('name', { ascending: true }),
    anon
      .from('opportunities')
      .select(
        `${SUMMARY_SELECT}, description, eligibility_text, who_can_apply`
      )
      .eq('status', 'published')
      .order('published_at', { ascending: false }),
  ]);

  let oppsData: unknown = oppsRes.data;
  let oppsError = oppsRes.error;
  if (isMissingOpensAtError(oppsError)) {
    const fallback = await anon
      .from('opportunities')
      .select(
        `${SUMMARY_SELECT_BASE}, description, eligibility_text, who_can_apply`
      )
      .eq('status', 'published')
      .order('published_at', { ascending: false });
    oppsData = fallback.data;
    oppsError = fallback.error;
  }

  if (catsRes.error || tagsRes.error || oppsError) {
    throw new Error('DIRECTORY_QUERY_FAILED');
  }

  const categories = (catsRes.data ?? []) as CategoryRecord[];
  const tags = (tagsRes.data ?? []) as TagRecord[];
  const rawRows = (oppsData ?? []) as unknown as RawOpportunityRow[];

  const mappedWithText = rawRows.map((row) => ({
    summaryItem: mapSummary(row),
    description: row.description,
    eligibility_text: row.eligibility_text,
    who_can_apply: row.who_can_apply,
  }));

  // Collect available facets from published listings
  const countrySet = new Set<string>();
  const fundingSet = new Set<string>();
  for (const entry of mappedWithText) {
    for (const c of entry.summaryItem.eligible_countries) {
      if (c) countrySet.add(c);
    }
    if (entry.summaryItem.funding_type) {
      fundingSet.add(entry.summaryItem.funding_type);
    }
  }

  // Apply search + filters
  const q = (params.q ?? '').trim();
  const categorySlug = (params.category ?? '').trim().toLowerCase();
  const tagSlug = (params.tag ?? '').trim().toLowerCase();
  const country = (params.country ?? '').trim().toUpperCase();
  const location = (params.location ?? '').trim().toLowerCase();
  const format = (params.format ?? '').trim().toLowerCase();
  const funding = (params.funding ?? '').trim().toLowerCase();
  const deadline = (params.deadline ?? '').trim().toLowerCase();
  const sort = (params.sort ?? 'newest').trim().toLowerCase();

  let filtered = mappedWithText
    .filter(({ summaryItem, description, eligibility_text, who_can_apply }) => {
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
      if (deadline) {
        if (deadline === 'opens_soon' && !summaryItem.labels.isOpensSoon) {
          return false;
        }
        if (deadline === 'closing_soon' && !summaryItem.labels.isClosingSoon) {
          return false;
        }
        if (deadline === 'rolling' && !summaryItem.is_rolling) {
          return false;
        }
        if (
          deadline === 'open' &&
          (summaryItem.labels.isExpired || summaryItem.labels.isOpensSoon)
        ) {
          return false;
        }
        if (deadline === 'expired' && !summaryItem.labels.isExpired) {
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
    categories,
    tags,
    countries: Array.from(countrySet).sort(),
    fundingTypes: Array.from(fundingSet).sort(),
  };
}

export async function queryHomepageHighlights(): Promise<HighlightsResponse> {
  const anon = createSupabaseAnonClient();
  if (!anon) {
    throw new Error('DIRECTORY_UNAVAILABLE');
  }

  const [catsRes, oppsRes, statsRes] = await Promise.all([
    anon
      .from('categories')
      .select('id, name, slug, description, sort_order')
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
    anon
      .from('opportunities')
      .select(SUMMARY_SELECT)
      .eq('status', 'published')
      .order('published_at', { ascending: false })
      .limit(12),
    anon
      .from('opportunities')
      .select('eligible_countries, is_worldwide')
      .eq('status', 'published'),
  ]);

  let oppsData: unknown = oppsRes.data;
  let oppsError = oppsRes.error;
  if (isMissingOpensAtError(oppsError)) {
    const fallback = await anon
      .from('opportunities')
      .select(SUMMARY_SELECT_BASE)
      .eq('status', 'published')
      .order('published_at', { ascending: false })
      .limit(12);
    oppsData = fallback.data;
    oppsError = fallback.error;
  }

  if (catsRes.error || oppsError) {
    throw new Error('DIRECTORY_QUERY_FAILED');
  }

  const all = ((oppsData ?? []) as unknown as RawOpportunityRow[]).map(
    mapSummary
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

  const categories = (catsRes.data ?? []) as CategoryRecord[];
  const statsRows = (statsRes.data ?? []) as Array<{
    eligible_countries: string[] | null;
    is_worldwide: boolean;
  }>;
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
    categories,
    stats: {
      listingsCount: statsRows.length,
      categoriesCount: categories.length,
      countriesCount: distinctCountries.size,
      hasWorldwide,
    },
  };
}

export async function queryOpportunityBySlug(
  slug: string
): Promise<OpportunityDetail | null> {
  const anon = createSupabaseAnonClient();
  if (!anon) {
    throw new Error('DIRECTORY_UNAVAILABLE');
  }

  const cleanSlug = slug.trim();
  if (!cleanSlug) return null;

  const initial = await anon
    .from('opportunities')
    .select(DETAIL_SELECT)
    .eq('slug', cleanSlug)
    .eq('status', 'published')
    .maybeSingle();

  let rawData: unknown = initial.data;
  let queryError = initial.error;
  if (isMissingOpensAtError(queryError)) {
    const fallback = await anon
      .from('opportunities')
      .select(DETAIL_SELECT_BASE)
      .eq('slug', cleanSlug)
      .eq('status', 'published')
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

  return mapDetail(rawData as unknown as RawOpportunityRow);
}

export async function queryPublishedSlugsForSitemap(): Promise<
  { slug: string; updated_at: string; opens_at?: string }[]
> {
  const anon = createSupabaseAnonClient();
  if (!anon) return [];

  const initial = await anon
    .from('opportunities')
    .select('slug, updated_at, opens_at')
    .eq('status', 'published')
    .eq('is_sample', false)
    .order('published_at', { ascending: false });

  let rawData: unknown = initial.data;
  let queryError = initial.error;
  if (isMissingOpensAtError(queryError)) {
    const fallback = await anon
      .from('opportunities')
      .select('slug, updated_at')
      .eq('status', 'published')
      .eq('is_sample', false)
      .order('published_at', { ascending: false });
    rawData = fallback.data;
    queryError = fallback.error;
  }

  if (queryError || !rawData) return [];
  return (rawData as { slug: string; updated_at: string; opens_at?: string | null }[]).map(
    (row) => {
      const entry: { slug: string; updated_at: string; opens_at?: string } = {
        slug: row.slug,
        updated_at: row.updated_at,
      };
      if (row.opens_at && row.opens_at.trim()) {
        entry.opens_at = row.opens_at;
      }
      return entry;
    }
  );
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

  // Confirm the opportunity exists and is published before recording report
  const { data: opp, error: checkErr } = await anon
    .from('opportunities')
    .select('id')
    .eq('id', oppId)
    .eq('status', 'published')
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
