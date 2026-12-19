const MAX_RECENT_ITEMS = 6;

function storageKey(userId: string): string {
  return `ofu_recently_viewed_${userId}`;
}

export function getRecentlyViewedSlugs(userId: string | undefined): string[] {
  if (!userId) return [];
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((s): s is string => typeof s === 'string' && /^[a-z0-9-]+$/i.test(s))
      .slice(0, MAX_RECENT_ITEMS);
  } catch {
    return [];
  }
}

export function recordRecentlyViewedSlug(
  userId: string | undefined,
  slug: string
): void {
  if (!userId || !slug || !/^[a-z0-9-]+$/i.test(slug)) return;
  try {
    const existing = getRecentlyViewedSlugs(userId).filter((s) => s !== slug);
    const next = [slug, ...existing].slice(0, MAX_RECENT_ITEMS);
    window.localStorage.setItem(storageKey(userId), JSON.stringify(next));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}
