import { CATEGORIES } from '../src/data/homepageContent';
import type { CategoryRecord, OpportunitySummary } from '../src/types/opportunity';

export const MAX_SELECTED_CATEGORIES = 5;

const SLUG_TO_NAME = new Map<string, string>(
  CATEGORIES.map((cat) => [cat.id.toLowerCase(), cat.name])
);

const LOOKUP_TO_SLUG = new Map<string, string>();
for (const cat of CATEGORIES) {
  LOOKUP_TO_SLUG.set(cat.id.toLowerCase(), cat.id);
  LOOKUP_TO_SLUG.set(cat.name.toLowerCase(), cat.id);
}

export function getCanonicalCategoryName(slug: string): string | null {
  return SLUG_TO_NAME.get(slug.trim().toLowerCase()) ?? null;
}

export type CategorySelectionValidationResult =
  | {
      ok: true;
      slugs: string[];
      names: string[];
    }
  | {
      ok: false;
      code: 'INVALID_CATEGORY' | 'TOO_MANY_CATEGORIES' | 'CATEGORIES_REQUIRED';
      message: string;
    };

/**
 * Normalizes and validates category selections against OFU's 13 canonical categories.
 * Enforces strictly up to MAX_SELECTED_CATEGORIES (5) selections.
 */
export function normalizeCategorySelection(
  rawInput: unknown,
  options?: { required?: boolean }
): CategorySelectionValidationResult {
  if (rawInput === undefined || rawInput === null) {
    if (options?.required) {
      return {
        ok: false,
        code: 'CATEGORIES_REQUIRED',
        message: 'Please select between 1 and 5 opportunity categories.',
      };
    }
    return { ok: true, slugs: [], names: [] };
  }

  if (!Array.isArray(rawInput)) {
    return {
      ok: false,
      code: 'INVALID_CATEGORY',
      message: 'Selected categories must be sent as a list.',
    };
  }

  const seen = new Set<string>();
  const slugs: string[] = [];
  const names: string[] = [];

  for (const item of rawInput) {
    if (typeof item !== 'string') {
      return {
        ok: false,
        code: 'INVALID_CATEGORY',
        message: 'One or more selected categories are invalid.',
      };
    }
    const clean = item.trim().toLowerCase();
    if (!clean) continue;

    const canonicalSlug = LOOKUP_TO_SLUG.get(clean);
    if (!canonicalSlug) {
      return {
        ok: false,
        code: 'INVALID_CATEGORY',
        message: `Unknown category "${item.trim()}". Please choose from the listed categories.`,
      };
    }

    if (seen.has(canonicalSlug)) continue;
    seen.add(canonicalSlug);

    if (slugs.length >= MAX_SELECTED_CATEGORIES) {
      return {
        ok: false,
        code: 'TOO_MANY_CATEGORIES',
        message: `You can select up to ${MAX_SELECTED_CATEGORIES} categories only.`,
      };
    }

    slugs.push(canonicalSlug);
    names.push(SLUG_TO_NAME.get(canonicalSlug) ?? canonicalSlug);
  }

  if (options?.required && slugs.length === 0) {
    return {
      ok: false,
      code: 'CATEGORIES_REQUIRED',
      message: 'Please select at least 1 opportunity category (up to 5).',
    };
  }

  return { ok: true, slugs, names };
}

/**
 * Best-effort backfill helper for legacy profiles or metadata stored before migration 014.
 * Maps up to 5 valid category slugs from arbitrary interest strings without failing.
 */
export function extractValidCategorySlugsBestEffort(
  rawValues: unknown
): string[] {
  if (!Array.isArray(rawValues)) return [];
  const seen = new Set<string>();
  const slugs: string[] = [];

  for (const item of rawValues) {
    if (typeof item !== 'string') continue;
    const canonicalSlug = LOOKUP_TO_SLUG.get(item.trim().toLowerCase());
    if (!canonicalSlug || seen.has(canonicalSlug)) continue;
    seen.add(canonicalSlug);
    slugs.push(canonicalSlug);
    if (slugs.length >= MAX_SELECTED_CATEGORIES) break;
  }

  return slugs;
}

export interface DirectoryViewerContext {
  userId: string;
  role: 'user' | 'moderator' | 'admin';
  accessToken: string;
  selectedCategories: string[];
}

export function isViewerCategoryRestricted(
  viewer?: DirectoryViewerContext | null
): viewer is DirectoryViewerContext {
  return Boolean(viewer && viewer.role === 'user');
}

export function canViewerSeeCategorySlug(
  categorySlug: string | null | undefined,
  viewer?: DirectoryViewerContext | null
): boolean {
  if (!isViewerCategoryRestricted(viewer)) {
    return true;
  }
  if (!categorySlug) return false;
  const clean = categorySlug.trim().toLowerCase();
  return viewer.selectedCategories.some((slug) => slug.toLowerCase() === clean);
}

export function filterCategoriesForViewer(
  categories: CategoryRecord[],
  viewer?: DirectoryViewerContext | null
): CategoryRecord[] {
  if (!isViewerCategoryRestricted(viewer)) {
    return categories;
  }
  const allowed = new Set(viewer.selectedCategories.map((s) => s.toLowerCase()));
  return categories.filter((c) => allowed.has(c.slug.toLowerCase()));
}

export function filterOpportunitySummariesForViewer<
  T extends Pick<OpportunitySummary, 'category'>
>(items: T[], viewer?: DirectoryViewerContext | null): T[] {
  if (!isViewerCategoryRestricted(viewer)) {
    return items;
  }
  const allowed = new Set(viewer.selectedCategories.map((s) => s.toLowerCase()));
  if (allowed.size === 0) return [];
  return items.filter(
    (item) => item.category?.slug && allowed.has(item.category.slug.toLowerCase())
  );
}
