import { Request } from 'express';
import { verifyAuthenticatedAccount } from './authApi';
import {
  createSupabaseAnonClient,
  createSupabaseUserClient,
} from './supabaseAdmin';
import {
  DirectoryViewerContext,
  canViewerSeeCategorySlug,
  extractValidCategorySlugsBestEffort,
  filterCategoriesForViewer,
  isViewerCategoryRestricted,
  normalizeCategorySelection,
} from './categoryPersonalisation';
import {
  RawOpportunityRow,
  SUMMARY_SELECT,
  SUMMARY_SELECT_BASE,
  buildActiveDeadlineOrFilter,
  expireOverdueOpportunitiesIfNeeded,
  isMissingOptionalSchemaColumnError,
  isRowDeadlineExpired,
  mapSummary,
} from './opportunitiesApi';
import {
  CategoryRecord,
  DashboardResponse,
  OpportunitySummary,
  SavedOpportunityItem,
} from '../src/types/opportunity';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PROFILE_SELECT_FIELDS_BASE =
  'id, display_name, country, interests, notification_preferences, skills, professions, preferred_locations, education_level, field_of_study, institution, created_at';

const PROFILE_SELECT_FIELDS_FULL = `${PROFILE_SELECT_FIELDS_BASE}, selected_categories`;

function isMissingSelectedCategoriesColumn(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  return (
    (err.code === '42703' || err.code === 'PGRST204') &&
    /selected_categories/i.test(err.message ?? '')
  );
}

function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeNullableString(value: unknown, maxLen: number): string | null {
  const clean = sanitizeString(value, maxLen);
  return clean.length > 0 ? clean : null;
}

function sanitizeStringArray(
  value: unknown,
  maxItems = 25,
  maxItemLen = 60
): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of value) {
    if (typeof raw !== 'string') continue;
    const item = raw.trim().slice(0, maxItemLen);
    if (!item) continue;
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
    if (result.length >= maxItems) break;
  }

  return result;
}

export type ApiResult<T> =
  | { ok: true; status?: number; data: T }
  | { ok: false; status: number; code: string; message: string };

export interface EditableProfilePayload {
  display_name: string;
  country: string | null;
  interests: string[];
  selected_categories: string[];
  notification_preferences: {
    email_updates: boolean;
    deadline_reminders: boolean;
    push_updates: boolean;
  };
  skills: string[];
  professions: string[];
  preferred_locations: string[];
  education_level: string | null;
  field_of_study: string | null;
  institution: string | null;
  created_at: string | null;
}

function parseNotificationPrefs(raw: unknown) {
  const obj =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    email_updates: obj.email_updates === true,
    deadline_reminders: obj.deadline_reminders === true,
    push_updates: obj.push_updates === true,
  };
}

export async function updateAuthenticatedProfile(
  req: Request
): Promise<ApiResult<{ profile: EditableProfilePayload }>> {
  const auth = await verifyAuthenticatedAccount(req);
  if (!auth.ok) {
    return auth;
  }

  const userClient = createSupabaseUserClient(auth.accessToken);
  if (!userClient) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Unable to save your profile right now. Please try again shortly.',
    };
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const displayName = sanitizeString(body.display_name, 100);
  if (!displayName) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_NAME',
      message: 'Please enter your name before saving your profile.',
    };
  }

  let selectedCategories = auth.data.profile.selected_categories;
  let interests = sanitizeStringArray(body.interests, 20, 60);

  if (body.selected_categories !== undefined) {
    const catCheck = normalizeCategorySelection(body.selected_categories, {
      required: true,
    });
    if (!catCheck.ok) {
      return {
        ok: false,
        status: 400,
        code: catCheck.code,
        message: catCheck.message,
      };
    }
    selectedCategories = catCheck.slugs;
    interests = catCheck.names;
  } else if (body.interests !== undefined) {
    const inferred = extractValidCategorySlugsBestEffort(interests);
    if (inferred.length > 0) {
      selectedCategories = inferred;
    }
  }

  const country = sanitizeNullableString(body.country, 80);
  const skills = sanitizeStringArray(body.skills, 30, 60);
  const professions = sanitizeStringArray(body.professions, 20, 60);
  const preferredLocations = sanitizeStringArray(
    body.preferred_locations,
    20,
    80
  );

  // Education fields are strictly optional and never required
  const educationLevel = sanitizeNullableString(body.education_level, 80);
  const fieldOfStudy = sanitizeNullableString(body.field_of_study, 100);
  const institution = sanitizeNullableString(body.institution, 120);

  const updatePayload: Record<string, unknown> = {
    display_name: displayName,
    country,
    interests,
    selected_categories: selectedCategories,
    skills,
    professions,
    preferred_locations: preferredLocations,
    education_level: educationLevel,
    field_of_study: fieldOfStudy,
    institution,
  };

  let { data: updated, error } = await userClient
    .from('profiles')
    .update(updatePayload)
    .eq('id', auth.data.user.id)
    .select(PROFILE_SELECT_FIELDS_FULL)
    .single();

  if (error && isMissingSelectedCategoriesColumn(error)) {
    const { selected_categories: _unused, ...fallbackPayload } = updatePayload;
    const retry = await userClient
      .from('profiles')
      .update(fallbackPayload)
      .eq('id', auth.data.user.id)
      .select(PROFILE_SELECT_FIELDS_BASE)
      .single();
    updated = retry.data as typeof updated;
    error = retry.error;
  }

  if (error || !updated) {
    return {
      ok: false,
      status: 503,
      code: 'PROFILE_UPDATE_FAILED',
      message: 'Could not save your profile changes right now. Please try again.',
    };
  }

  const updatedRow = updated as unknown as Record<string, unknown>;
  const savedSelectedCategories =
    extractValidCategorySlugsBestEffort(updatedRow.selected_categories).length > 0
      ? extractValidCategorySlugsBestEffort(updatedRow.selected_categories)
      : selectedCategories;

  return {
    ok: true,
    data: {
      profile: {
        display_name:
          typeof updatedRow.display_name === 'string'
            ? updatedRow.display_name
            : displayName,
        country:
          typeof updatedRow.country === 'string' ? updatedRow.country : null,
        interests: Array.isArray(updatedRow.interests)
          ? (updatedRow.interests as string[])
          : interests,
        selected_categories: savedSelectedCategories,
        notification_preferences: parseNotificationPrefs(
          updatedRow.notification_preferences
        ),
        skills: Array.isArray(updatedRow.skills)
          ? (updatedRow.skills as string[])
          : [],
        professions: Array.isArray(updatedRow.professions)
          ? (updatedRow.professions as string[])
          : [],
        preferred_locations: Array.isArray(updatedRow.preferred_locations)
          ? (updatedRow.preferred_locations as string[])
          : [],
        education_level:
          typeof updatedRow.education_level === 'string'
            ? updatedRow.education_level
            : null,
        field_of_study:
          typeof updatedRow.field_of_study === 'string'
            ? updatedRow.field_of_study
            : null,
        institution:
          typeof updatedRow.institution === 'string'
            ? updatedRow.institution
            : null,
        created_at:
          typeof updatedRow.created_at === 'string'
            ? updatedRow.created_at
            : null,
      },
    },
  };
}

interface RawSavedRow {
  saved_at: string;
  opportunities: RawOpportunityRow | RawOpportunityRow[] | null;
}

async function fetchSavedRowsForUser(
  accessToken: string,
  userId: string
): Promise<{ items: SavedOpportunityItem[]; error: boolean }> {
  const userClient = createSupabaseUserClient(accessToken);
  if (!userClient) {
    return { items: [], error: true };
  }

  let { data, error } = await userClient
    .from('saved_opportunities')
    .select(`saved_at, opportunities ( ${SUMMARY_SELECT} )`)
    .eq('user_id', userId)
    .order('saved_at', { ascending: false });

  if (error && isMissingOptionalSchemaColumnError(error)) {
    const fallback = await userClient
      .from('saved_opportunities')
      .select(`saved_at, opportunities ( ${SUMMARY_SELECT_BASE} )`)
      .eq('user_id', userId)
      .order('saved_at', { ascending: false });
    data = fallback.data as unknown as typeof data;
    error = fallback.error;
  }

  if (error || !data) {
    return { items: [], error: true };
  }

  const rows = data as unknown as RawSavedRow[];
  const items: SavedOpportunityItem[] = [];

  for (const row of rows) {
    const oppRaw = Array.isArray(row.opportunities)
      ? row.opportunities[0]
      : row.opportunities;
    if (!oppRaw) continue;
    items.push({
      saved_at: row.saved_at,
      opportunity: mapSummary(oppRaw),
    });
  }

  return { items, error: false };
}

export async function getSavedOpportunities(
  req: Request
): Promise<
  ApiResult<{
    items: SavedOpportunityItem[];
    ids: string[];
    hiddenOutsideCategoriesCount: number;
  }>
> {
  const auth = await verifyAuthenticatedAccount(req);
  if (!auth.ok) {
    return auth;
  }

  const res = await fetchSavedRowsForUser(auth.accessToken, auth.data.user.id);
  if (res.error) {
    return {
      ok: false,
      status: 503,
      code: 'SAVED_LOAD_FAILED',
      message: 'Unable to load your saved opportunities right now.',
    };
  }

  const viewer: DirectoryViewerContext = {
    userId: auth.data.user.id,
    role: auth.data.role,
    accessToken: auth.accessToken,
    selectedCategories: auth.data.profile.selected_categories,
  };

  const visibleItems = res.items.filter((entry) =>
    canViewerSeeCategorySlug(entry.opportunity.category?.slug, viewer)
  );
  const hiddenOutsideCategoriesCount = res.items.length - visibleItems.length;

  return {
    ok: true,
    data: {
      items: visibleItems,
      ids: visibleItems.map((entry) => entry.opportunity.id),
      hiddenOutsideCategoriesCount,
    },
  };
}

export async function saveOpportunity(
  req: Request
): Promise<ApiResult<{ saved: true; item: SavedOpportunityItem }>> {
  const auth = await verifyAuthenticatedAccount(req);
  if (!auth.ok) {
    return auth;
  }

  const body = (req.body ?? {}) as { opportunityId?: unknown };
  const opportunityId =
    typeof body.opportunityId === 'string' ? body.opportunityId.trim() : '';

  if (!UUID_REGEX.test(opportunityId)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_OPPORTUNITY',
      message: 'Please select a valid opportunity to save.',
    };
  }

  const userClient = createSupabaseUserClient(auth.accessToken);
  if (!userClient) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Unable to save this opportunity right now.',
    };
  }

  await expireOverdueOpportunitiesIfNeeded();

  // Confirm opportunity is published and not expired before inserting
  let { data: oppRow, error: oppErr } = await userClient
    .from('opportunities')
    .select(SUMMARY_SELECT)
    .eq('id', opportunityId)
    .eq('status', 'published')
    .maybeSingle();

  if (oppErr && isMissingOptionalSchemaColumnError(oppErr)) {
    const fallback = await userClient
      .from('opportunities')
      .select(SUMMARY_SELECT_BASE)
      .eq('id', opportunityId)
      .eq('status', 'published')
      .maybeSingle();
    oppRow = fallback.data as unknown as typeof oppRow;
    oppErr = fallback.error;
  }

  if (oppErr || !oppRow) {
    return {
      ok: false,
      status: 404,
      code: 'OPPORTUNITY_NOT_FOUND',
      message: 'This opportunity could not be found or is no longer published.',
    };
  }

  const typedOpp = oppRow as unknown as RawOpportunityRow;
  if (isRowDeadlineExpired(typedOpp)) {
    return {
      ok: false,
      status: 400,
      code: 'OPPORTUNITY_EXPIRED',
      message: 'This opportunity has expired and can no longer be saved.',
    };
  }

  const nowIso = new Date().toISOString();
  const { error: insertErr } = await userClient
    .from('saved_opportunities')
    .insert({
      user_id: auth.data.user.id,
      opportunity_id: opportunityId,
    });

  // 23505 = already saved; treat idempotently
  if (insertErr && insertErr.code !== '23505') {
    return {
      ok: false,
      status: 503,
      code: 'SAVE_FAILED',
      message: 'Could not save this opportunity right now. Please try again.',
    };
  }

  return {
    ok: true,
    status: insertErr?.code === '23505' ? 200 : 201,
    data: {
      saved: true,
      item: {
        saved_at: nowIso,
        opportunity: mapSummary(oppRow as unknown as RawOpportunityRow),
      },
    },
  };
}

export async function removeSavedOpportunity(
  req: Request,
  opportunityIdRaw: string
): Promise<ApiResult<{ saved: false; opportunityId: string }>> {
  const auth = await verifyAuthenticatedAccount(req);
  if (!auth.ok) {
    return auth;
  }

  const opportunityId = opportunityIdRaw.trim();
  if (!UUID_REGEX.test(opportunityId)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_OPPORTUNITY',
      message: 'Please select a valid saved opportunity to remove.',
    };
  }

  const userClient = createSupabaseUserClient(auth.accessToken);
  if (!userClient) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Unable to update your saved items right now.',
    };
  }

  const { error } = await userClient
    .from('saved_opportunities')
    .delete()
    .eq('user_id', auth.data.user.id)
    .eq('opportunity_id', opportunityId);

  if (error) {
    return {
      ok: false,
      status: 503,
      code: 'REMOVE_FAILED',
      message: 'Could not remove this saved item right now. Please try again.',
    };
  }

  return {
    ok: true,
    data: {
      saved: false,
      opportunityId,
    },
  };
}

const COUNTRY_TO_ISO: Record<string, string> = {
  nigeria: 'ng',
  ghana: 'gh',
  kenya: 'ke',
  'south africa': 'za',
  rwanda: 'rw',
  senegal: 'sn',
  uganda: 'ug',
  tanzania: 'tz',
  ethiopia: 'et',
  egypt: 'eg',
  cameroon: 'cm',
  'united kingdom': 'gb',
  'united states': 'us',
  canada: 'ca',
  india: 'in',
};

function tokenizeTerms(values: string[]): string[] {
  const stopWords = new Set(['and', 'for', 'the', 'with', 'open', 'other']);
  const tokens = new Set<string>();
  for (const raw of values) {
    const clean = raw.trim().toLowerCase();
    if (!clean) continue;
    tokens.add(clean);
    for (const part of clean.split(/[^a-z0-9]+/i)) {
      if (part.length >= 3 && !stopWords.has(part)) {
        tokens.add(part);
      }
    }
  }
  return Array.from(tokens);
}

function scoreProfileMatch(
  summary: OpportunitySummary,
  whoCanApply: string,
  profile: {
    interests: string[];
    skills: string[];
    professions: string[];
    country: string | null;
  }
): number {
  const interestTokens = tokenizeTerms(profile.interests);
  const skillTokens = tokenizeTerms(profile.skills);
  const professionTokens = tokenizeTerms(profile.professions);
  const countryClean = profile.country?.trim().toLowerCase() ?? '';
  const countryIso = countryClean ? COUNTRY_TO_ISO[countryClean] ?? '' : '';

  const categoryText = `${summary.category?.name ?? ''} ${summary.category?.slug ?? ''}`.toLowerCase();
  const tagText = summary.tags.map((t) => `${t.name} ${t.slug}`).join(' ').toLowerCase();
  const bodyText = `${summary.title} ${summary.summary} ${whoCanApply}`.toLowerCase();
  const fullText = `${categoryText} ${tagText} ${bodyText}`;

  let score = 0;

  for (const term of interestTokens) {
    if (categoryText.includes(term) || tagText.includes(term)) {
      score += 4;
    } else if (bodyText.includes(term)) {
      score += 2;
    }
  }

  for (const term of skillTokens) {
    if (fullText.includes(term)) {
      score += 3;
    }
  }

  for (const term of professionTokens) {
    if (fullText.includes(term)) {
      score += 3;
    }
  }

  if (countryClean) {
    const locLower = summary.location_text.toLowerCase();
    const eligibleLower = summary.eligible_countries.map((c) => c.toLowerCase());
    const exactCountryMatch =
      locLower.includes(countryClean) ||
      eligibleLower.includes(countryClean) ||
      (countryIso !== '' && eligibleLower.includes(countryIso));

    if (exactCountryMatch) {
      score += 2;
    } else if (summary.is_worldwide) {
      score += 1;
    }
  }

  return score;
}

export async function getDashboardSummary(
  req: Request,
  recentSlugsRaw: string
): Promise<ApiResult<DashboardResponse>> {
  const auth = await verifyAuthenticatedAccount(req);
  if (!auth.ok) {
    return auth;
  }

  const viewer: DirectoryViewerContext = {
    userId: auth.data.user.id,
    role: auth.data.role,
    accessToken: auth.accessToken,
    selectedCategories: auth.data.profile.selected_categories,
  };
  const restricted = isViewerCategoryRestricted(viewer);

  const directoryClient =
    createSupabaseUserClient(auth.accessToken) ?? createSupabaseAnonClient();
  if (!directoryClient) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Unable to load your dashboard right now.',
    };
  }

  const recentSlugs = Array.from(
    new Set(
      recentSlugsRaw
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && s.length <= 140 && /^[a-z0-9-]+$/i.test(s))
    )
  ).slice(0, 6);

  await expireOverdueOpportunitiesIfNeeded();

  const [savedRes, categoriesRes] = await Promise.all([
    fetchSavedRowsForUser(auth.accessToken, auth.data.user.id),
    directoryClient
      .from('categories')
      .select('id, name, slug, description, sort_order')
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
  ]);

  if (savedRes.error || categoriesRes.error) {
    return {
      ok: false,
      status: 503,
      code: 'DASHBOARD_LOAD_FAILED',
      message: 'Unable to load your dashboard right now. Please try again.',
    };
  }

  const allCategories = ((categoriesRes.data ?? []) as CategoryRecord[]).map(
    (c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description ?? '',
      sort_order: c.sort_order ?? 0,
    })
  );
  const visibleCategories = filterCategoriesForViewer(allCategories, viewer);
  const visibleSavedItems = savedRes.items.filter((entry) =>
    canViewerSeeCategorySlug(entry.opportunity.category?.slug, viewer)
  );
  const hiddenSavedCount = savedRes.items.length - visibleSavedItems.length;

  if (restricted && visibleCategories.length === 0) {
    return {
      ok: true,
      data: {
        savedCount: 0,
        closingSoon: [],
        recommended: [],
        hasProfilePreferences: false,
        newThisWeek: [],
        upcomingDeadlines: [],
        recentlyViewed: [],
        latest: [],
        categories: [],
        totalPublishedCount: 0,
        selectedCategories: auth.data.profile.selected_categories,
        hiddenSavedCount,
      },
    };
  }

  const allowedCategoryIds = visibleCategories.map((c) => c.id);
  const activeFilter = buildActiveDeadlineOrFilter();

  const fetchPublished = async () => {
    let q = directoryClient
      .from('opportunities')
      .select(`${SUMMARY_SELECT}, who_can_apply`)
      .eq('status', 'published')
      .or(activeFilter)
      .order('published_at', { ascending: false })
      .limit(120);
    if (restricted) {
      q = q.in('category_id', allowedCategoryIds);
    }

    const withOpens = await q;
    if (withOpens.error && isMissingOptionalSchemaColumnError(withOpens.error)) {
      let fallbackQ = directoryClient
        .from('opportunities')
        .select(`${SUMMARY_SELECT_BASE}, who_can_apply`)
        .eq('status', 'published')
        .or(activeFilter)
        .order('published_at', { ascending: false })
        .limit(120);
      if (restricted) {
        fallbackQ = fallbackQ.in('category_id', allowedCategoryIds);
      }
      return fallbackQ;
    }
    return withOpens;
  };

  const fetchRecent = async () => {
    if (recentSlugs.length === 0) {
      return { data: [], error: null };
    }
    let q = directoryClient
      .from('opportunities')
      .select(SUMMARY_SELECT)
      .eq('status', 'published')
      .or(activeFilter)
      .in('slug', recentSlugs);
    if (restricted) {
      q = q.in('category_id', allowedCategoryIds);
    }
    const withOpens = await q;

    if (withOpens.error && isMissingOptionalSchemaColumnError(withOpens.error)) {
      let fallbackQ = directoryClient
        .from('opportunities')
        .select(SUMMARY_SELECT_BASE)
        .eq('status', 'published')
        .or(activeFilter)
        .in('slug', recentSlugs);
      if (restricted) {
        fallbackQ = fallbackQ.in('category_id', allowedCategoryIds);
      }
      return fallbackQ;
    }
    return withOpens;
  };

  const [publishedRes, recentRes] = await Promise.all([
    fetchPublished(),
    fetchRecent(),
  ]);

  if (publishedRes.error) {
    return {
      ok: false,
      status: 503,
      code: 'DASHBOARD_LOAD_FAILED',
      message: 'Unable to load your dashboard right now. Please try again.',
    };
  }

  const rawPublished = (publishedRes.data ?? []) as unknown as Array<
    RawOpportunityRow & { who_can_apply?: string }
  >;

  const mappedPublished = rawPublished
    .map((row) => ({
      summary: mapSummary(row),
      whoCanApply: row.who_can_apply ?? '',
    }))
    .filter(({ summary }) =>
      canViewerSeeCategorySlug(summary.category?.slug, viewer)
    );

  const activeItems = mappedPublished.filter(
    ({ summary }) => !summary.labels.isExpired
  );

  // Closing soon (deadline within 14 days, nearest first)
  const closingSoon = activeItems
    .filter(({ summary }) => summary.labels.isClosingSoon)
    .map(({ summary }) => summary)
    .sort((a, b) => {
      const aMs = a.deadline_at ? Date.parse(a.deadline_at) : Number.MAX_SAFE_INTEGER;
      const bMs = b.deadline_at ? Date.parse(b.deadline_at) : Number.MAX_SAFE_INTEGER;
      return aMs - bMs;
    })
    .slice(0, 4);

  // New this week (published within 7 days)
  const newThisWeek = activeItems
    .filter(({ summary }) => summary.labels.isRecentlyAdded)
    .map(({ summary }) => summary)
    .slice(0, 4);

  // Matching your interests (deterministic scoring on interests, skills, professions, country — no AI)
  const profile = auth.data.profile;
  const hasProfilePreferences =
    profile.selected_categories.length > 0 ||
    profile.interests.length > 0 ||
    profile.skills.length > 0 ||
    profile.professions.length > 0 ||
    Boolean(profile.country?.trim());

  const recommended = hasProfilePreferences
    ? activeItems
        .map(({ summary, whoCanApply }) => ({
          summary,
          score: scoreProfileMatch(summary, whoCanApply, profile),
        }))
        .filter((entry) => entry.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 4)
        .map((entry) => entry.summary)
    : [];

  // Upcoming deadlines strictly from visible saved items (exclude expired)
  const upcomingDeadlines = visibleSavedItems
    .filter((entry) => !entry.opportunity.labels.isExpired)
    .sort((a, b) => {
      const aRolling = a.opportunity.is_rolling || !a.opportunity.deadline_at;
      const bRolling = b.opportunity.is_rolling || !b.opportunity.deadline_at;
      if (aRolling !== bRolling) return aRolling ? 1 : -1;
      const aMs = a.opportunity.deadline_at
        ? Date.parse(a.opportunity.deadline_at)
        : Number.MAX_SAFE_INTEGER;
      const bMs = b.opportunity.deadline_at
        ? Date.parse(b.opportunity.deadline_at)
        : Number.MAX_SAFE_INTEGER;
      return aMs - bMs;
    })
    .slice(0, 5);

  const latest = activeItems.slice(0, 4).map((entry) => entry.summary);

  let recentlyViewed: OpportunitySummary[] = [];
  if (!recentRes.error && Array.isArray(recentRes.data) && recentSlugs.length > 0) {
    const bySlug = new Map<string, OpportunitySummary>();
    for (const raw of recentRes.data as unknown as RawOpportunityRow[]) {
      const mapped = mapSummary(raw);
      if (
        !mapped.labels.isExpired &&
        canViewerSeeCategorySlug(mapped.category?.slug, viewer)
      ) {
        bySlug.set(mapped.slug, mapped);
      }
    }
    recentlyViewed = recentSlugs
      .map((s) => bySlug.get(s))
      .filter((item): item is OpportunitySummary => Boolean(item));
  }

  return {
    ok: true,
    data: {
      savedCount: visibleSavedItems.length,
      closingSoon,
      recommended,
      hasProfilePreferences,
      newThisWeek,
      upcomingDeadlines,
      recentlyViewed,
      latest,
      categories: visibleCategories,
      totalPublishedCount: activeItems.length,
      selectedCategories: auth.data.profile.selected_categories,
      hiddenSavedCount,
    },
  };
}

let cachedProviders: {
  google: boolean;
  github: boolean;
  fetchedAt: number;
} | null = null;

/**
 * Checks whether Google and GitHub sign-in are currently enabled on the
 * authentication service without exposing any keys or internal URLs.
 */
export async function getExternalAuthProviders(): Promise<{
  google: boolean;
  github: boolean;
}> {
  const now = Date.now();
  if (cachedProviders && now - cachedProviders.fetchedAt < 30_000) {
    return {
      google: cachedProviders.google,
      github: cachedProviders.github,
    };
  }

  const url = (
    process.env.SUPABASE_URL?.trim() ??
    process.env.VITE_SUPABASE_URL?.trim() ??
    ''
  ).replace(/\/+$/, '');
  const anonKey =
    process.env.SUPABASE_ANON_KEY?.trim() ??
    process.env.VITE_SUPABASE_ANON_KEY?.trim() ??
    '';

  if (!url || !anonKey) {
    return { google: false, github: false };
  }

  try {
    const res = await fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: anonKey },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) {
      return { google: true, github: true };
    }
    const json = (await res.json()) as {
      external?: Record<string, unknown>;
    };
    const external = json.external ?? {};
    const result = {
      google: external.google === true,
      github: external.github === true,
    };
    cachedProviders = { ...result, fetchedAt: now };
    return result;
  } catch {
    return { google: true, github: true };
  }
}
