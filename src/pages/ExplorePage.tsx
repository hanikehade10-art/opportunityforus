import { useEffect, useRef, useState } from 'react';
import { Filter, RotateCcw } from 'lucide-react';
import { ExploreResponse } from '../types/opportunity';
import { OpportunityCard } from '../components/OpportunityCard';
import { OpportunitySearchBar } from '../components/OpportunitySearchBar';
import { OpportunityCardSkeleton } from '../components/Skeletons';
import { BackButton } from '../components/BackButton';
import { CategoryOnboardingCard } from '../components/CategoryOnboardingCard';
import { useAuth } from '../context/AuthContext';

interface ExplorePageProps {
  queryString: string;
  hasPreviousPage: boolean;
  onBack: () => void;
  onNavigate: (path: string) => void;
  onReplaceRoute: (path: string) => void;
}

interface FilterState {
  q: string;
  category: string;
  tag: string;
  country: string;
  location: string;
  format: string;
  funding: string;
  deadline: string;
  sort: string;
  page: number;
}

function parseFilters(search: string): FilterState {
  const sp = new URLSearchParams(search);
  const pageNum = Number(sp.get('page') || '1');
  return {
    q: sp.get('q') ?? '',
    category: sp.get('category') ?? '',
    tag: sp.get('tag') ?? '',
    country: sp.get('country') ?? '',
    location: sp.get('location') ?? '',
    format: sp.get('format') ?? '',
    funding: sp.get('funding') ?? '',
    deadline: sp.get('deadline') ?? '',
    sort: sp.get('sort') || 'newest',
    page: Number.isFinite(pageNum) && pageNum >= 1 ? pageNum : 1,
  };
}

function buildExploreUrl(state: FilterState): string {
  const sp = new URLSearchParams();
  if (state.q.trim()) sp.set('q', state.q.trim());
  if (state.category) sp.set('category', state.category);
  if (state.tag) sp.set('tag', state.tag);
  if (state.country) sp.set('country', state.country);
  if (state.location.trim()) sp.set('location', state.location.trim());
  if (state.format) sp.set('format', state.format);
  if (state.funding) sp.set('funding', state.funding);
  if (state.deadline) sp.set('deadline', state.deadline);
  if (state.sort && state.sort !== 'newest') sp.set('sort', state.sort);
  if (state.page > 1) sp.set('page', String(state.page));
  const qs = sp.toString();
  return qs ? `/explore?${qs}` : '/explore';
}

const MAX_CACHE_ENTRIES = 20;

export function ExplorePage({
  queryString,
  hasPreviousPage,
  onBack,
  onNavigate,
  onReplaceRoute,
}: ExplorePageProps) {
  const { session, user, profile, role, isVerified, refreshAccount } =
    useAuth();
  const token = session?.access_token ?? '';
  const selectedCategoriesKey = (profile?.selected_categories ?? []).join(',');
  const authCachePrefix = `${user?.id ?? 'anon'}:${selectedCategoriesKey}`;

  const filters = parseFilters(queryString);
  const [searchDraft, setSearchDraft] = useState(filters.q);
  const [locationDraft, setLocationDraft] = useState(filters.location);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [data, setData] = useState<ExploreResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const cacheRef = useRef<Map<string, ExploreResponse>>(new Map());
  const dataRef = useRef<ExploreResponse | null>(null);
  dataRef.current = data;

  const filtersRef = useRef(filters);
  filtersRef.current = filters;

  const baseParams = new URLSearchParams(queryString);
  baseParams.delete('page');
  baseParams.set('pageSize', '6');
  const filterKey = baseParams.toString();
  const activeFilterKeyRef = useRef(`${authCachePrefix}:${filterKey}`);
  activeFilterKeyRef.current = `${authCachePrefix}:${filterKey}`;

  useEffect(() => {
    cacheRef.current.clear();
  }, [authCachePrefix]);

  useEffect(() => {
    setSearchDraft(filters.q);
    setLocationDraft(filters.location);
  }, [filters.q, filters.location]);

  // Instant debounced keyword & location filtering (no page reload, gentle on slow phones)
  useEffect(() => {
    if (searchDraft === filtersRef.current.q) return;
    const timer = window.setTimeout(() => {
      const next: FilterState = {
        ...filtersRef.current,
        q: searchDraft,
        page: 1,
      };
      onReplaceRoute(buildExploreUrl(next));
    }, 180);
    return () => window.clearTimeout(timer);
  }, [onReplaceRoute, searchDraft]);

  useEffect(() => {
    if (locationDraft === filtersRef.current.location) return;
    const timer = window.setTimeout(() => {
      const next: FilterState = {
        ...filtersRef.current,
        location: locationDraft,
        page: 1,
      };
      onReplaceRoute(buildExploreUrl(next));
    }, 220);
    return () => window.clearTimeout(timer);
  }, [locationDraft, onReplaceRoute]);

  useEffect(() => {
    const apiParams = new URLSearchParams(filterKey);
    apiParams.set('page', '1');
    const queryPart = apiParams.toString();
    const cacheKey = `${authCachePrefix}:${queryPart}`;
    const cached = cacheRef.current.get(cacheKey);

    setLoadingMore(false);
    setLoadMoreError(null);

    if (cached) {
      setData(cached);
      setLoading(false);
      setUpdating(false);
      setErrorMsg(null);
      return;
    }

    const controller = new AbortController();
    setErrorMsg(null);
    if (dataRef.current) {
      setUpdating(true);
    } else {
      setLoading(true);
    }

    fetch(`/api/opportunities?${queryPart}`, {
      signal: controller.signal,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error('Unable to load opportunities right now.');
        }
        return (await res.json()) as ExploreResponse;
      })
      .then((json) => {
        if (!controller.signal.aborted) {
          const cache = cacheRef.current;
          if (cache.size >= MAX_CACHE_ENTRIES) {
            const oldestKey = cache.keys().next().value;
            if (oldestKey !== undefined) {
              cache.delete(oldestKey);
            }
          }
          cache.set(cacheKey, json);
          setData(json);
          setLoading(false);
          setUpdating(false);
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setErrorMsg(
          'We could not load the opportunity directory right now. Please try again.'
        );
        setLoading(false);
        setUpdating(false);
      });

    return () => {
      controller.abort();
    };
  }, [authCachePrefix, filterKey, token]);

  const handleLoadMore = async () => {
    if (!data || loadingMore || updating) return;
    const nextPage = data.page + 1;
    const requestCombinedKey = `${authCachePrefix}:${filterKey}`;
    const apiParams = new URLSearchParams(filterKey);
    apiParams.set('page', String(nextPage));

    setLoadingMore(true);
    setLoadMoreError(null);

    try {
      const res = await fetch(`/api/opportunities?${apiParams.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) {
        throw new Error('Failed to load more');
      }
      const json = (await res.json()) as ExploreResponse;
      if (activeFilterKeyRef.current !== requestCombinedKey) return;

      setData((prev) => {
        if (!prev) return json;
        const seen = new Set(prev.items.map((item) => item.id));
        const appended = json.items.filter((item) => !seen.has(item.id));
        return {
          ...json,
          items: [...prev.items, ...appended],
        };
      });
    } catch {
      if (activeFilterKeyRef.current === requestCombinedKey) {
        setLoadMoreError('Could not load more listings. Please try again.');
      }
    } finally {
      if (activeFilterKeyRef.current === requestCombinedKey) {
        setLoadingMore(false);
      }
    }
  };

  const applyFilterPatch = (patch: Partial<FilterState>) => {
    const next: FilterState = {
      ...filters,
      ...patch,
      page: 1,
    };
    onReplaceRoute(buildExploreUrl(next));
  };

  const handleSearchSubmit = (submittedQuery: string) => {
    applyFilterPatch({
      q: submittedQuery,
      location: locationDraft,
      page: 1,
    });
  };

  const hasActiveFilters = Boolean(
    filters.q ||
      filters.category ||
      filters.tag ||
      filters.country ||
      filters.location ||
      filters.format ||
      filters.funding ||
      filters.deadline
  );

  const isRestrictedUser = isVerified && role === 'user';
  const userSelectedSlugs = profile?.selected_categories ?? [];
  const needsCategorySelection =
    isRestrictedUser && userSelectedSlugs.length === 0;
  const canQuickSelectHackathons = data
    ? data.categories.some((cat) => cat.slug === 'hackathons')
    : !isRestrictedUser || userSelectedSlugs.includes('hackathons');

  return (
    <div className="bg-canvas min-h-[70vh]">
      {/* Midnight Navy Page Header Band */}
      <section className="surface-primary ofu-navy-band text-white">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 space-y-6">
          <div className="[&_button]:text-slate-200 [&_button]:hover:text-white [&_button]:hover:bg-white/10 [&_button]:border-white/25 [&_button]:bg-white/5">
            <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />
          </div>

          <div className="max-w-3xl space-y-2.5">
            <p className="text-sm font-semibold uppercase tracking-widest text-[#FCA311]">
              Opportunity Directory
            </p>
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Explore Opportunities
            </h1>
            <p className="text-base leading-relaxed text-slate-200 sm:text-lg">
              {isRestrictedUser
                ? 'Showing published opportunities across your selected categories. You can update your categories anytime in Profile.'
                : 'Open to everyone—no account, degree, or CV required. Search and filter published opportunities across trades, farming, funding, work, learning, competitions, hackathons, creative industries, and community impact.'}
            </p>
          </div>

          {/* Embedded White Search Bar */}
          <OpportunitySearchBar
            id="explore-search"
            value={searchDraft}
            onChange={setSearchDraft}
            onSubmit={handleSearchSubmit}
            ariaLabel="Search published opportunities"
          >
            {/* Quick-access row */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                {canQuickSelectHackathons && (
                  <button
                    type="button"
                    onClick={() =>
                      applyFilterPatch({
                        category:
                          filters.category === 'hackathons' ? '' : 'hackathons',
                        tag: '',
                      })
                    }
                    aria-pressed={filters.category === 'hackathons'}
                    className={`inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] border px-4 py-2 text-sm font-semibold cursor-pointer ${
                      filters.category === 'hackathons'
                        ? 'border-[#FCA311] bg-[#FCA311] text-[#0B1F44]'
                        : 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    Hackathons
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen((prev) => !prev)}
                  aria-expanded={mobileFiltersOpen}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-control)] border border-white/25 bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20 lg:hidden cursor-pointer"
                >
                  <Filter className="h-4 w-4" aria-hidden="true" />
                  <span>{mobileFiltersOpen ? 'Hide filters' : 'More filters'}</span>
                </button>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchDraft('');
                      setLocationDraft('');
                      onReplaceRoute('/explore');
                    }}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-control)] border border-white/25 bg-white/5 px-3.5 py-2 text-sm font-semibold text-slate-100 hover:bg-white/15 cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Reset all</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="explore-sort"
                  className="text-sm font-semibold text-slate-200 whitespace-nowrap"
                >
                  Sort by
                </label>
                <select
                  id="explore-sort"
                  value={filters.sort}
                  onChange={(e) => applyFilterPatch({ sort: e.target.value })}
                  className="min-h-11 rounded-[var(--radius-control)] border border-white/25 bg-white px-3.5 py-2 text-sm font-semibold text-[#0B1F44]"
                >
                  <option value="newest">Newest</option>
                  <option value="opening_soon">Opening date</option>
                  <option value="closing_soon">Closing soon</option>
                </select>
              </div>
            </div>
          </OpportunitySearchBar>
        </div>
      </section>

      {/* Main Two-Column Layout: Filter Sidebar + Results */}
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <aside
          aria-label="Opportunity filters"
          className={`lg:col-span-4 rounded-[var(--radius-card)] border border-hairline bg-card p-5 space-y-4 shadow-[0_1px_2px_rgba(11,31,68,0.03)] ${
            mobileFiltersOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between border-b border-hairline pb-3">
            <h2 className="font-display text-lg font-bold text-primary">
              Filter listings
            </h2>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchDraft('');
                  setLocationDraft('');
                  onReplaceRoute('/explore');
                }}
                className="min-h-10 px-2 text-sm font-semibold text-primary underline underline-offset-4 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <div className="space-y-4">
            {/* Category */}
            <div className="space-y-1.5">
              <label
                htmlFor="filter-category"
                className="block text-sm font-semibold text-primary"
              >
                Category
              </label>
              <select
                id="filter-category"
                value={filters.category}
                onChange={(e) => applyFilterPatch({ category: e.target.value })}
                className="min-h-12 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2.5 text-base text-ink"
              >
                <option value="">
                  {data?.restrictedToSelectedCategories
                    ? 'All your selected categories'
                    : 'All categories'}
                </option>
                {(data?.categories ?? []).map((cat) => (
                  <option key={cat.id} value={cat.slug}>
                    {cat.name}
                  </option>
                ))}
                {data &&
                  !data.restrictedToSelectedCategories &&
                  !data.categories.some((cat) => cat.slug === 'hackathons') && (
                    <option value="hackathons">Hackathons</option>
                  )}
              </select>
            </div>

            {/* Type / Tag */}
            <div className="space-y-1.5">
              <label
                htmlFor="filter-tag"
                className="block text-xs font-semibold text-primary"
              >
                Opportunity type or audience tag
              </label>
              <select
                id="filter-tag"
                value={filters.tag}
                onChange={(e) => applyFilterPatch({ tag: e.target.value })}
                className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 py-2 text-sm text-ink"
              >
                <option value="">All types &amp; audiences</option>
                {(data?.tags ?? []).map((tag) => (
                  <option key={tag.id} value={tag.slug}>
                    {tag.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Country */}
            <div className="space-y-1.5">
              <label
                htmlFor="filter-country"
                className="block text-xs font-semibold text-primary"
              >
                Country / eligibility
              </label>
              <select
                id="filter-country"
                value={filters.country}
                onChange={(e) => applyFilterPatch({ country: e.target.value })}
                className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 py-2 text-sm text-ink"
              >
                <option value="">All countries</option>
                <option value="WORLDWIDE">Worldwide only</option>
                {(data?.countries ?? []).map((code) => (
                  <option key={code} value={code}>
                    {code} (includes Worldwide)
                  </option>
                ))}
              </select>
            </div>

            {/* Location text */}
            <div className="space-y-1.5">
              <label
                htmlFor="filter-location"
                className="block text-xs font-semibold text-primary"
              >
                City or location keyword
              </label>
              <div className="flex gap-2">
                <input
                  id="filter-location"
                  type="text"
                  value={locationDraft}
                  onChange={(e) => setLocationDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      applyFilterPatch({ location: locationDraft });
                    }
                  }}
                  placeholder="e.g. Lagos, Tamale, Remote"
                  className="min-h-11 flex-1 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 py-2 text-sm text-ink placeholder:text-ink-muted"
                />
                <button
                  type="button"
                  onClick={() => applyFilterPatch({ location: locationDraft })}
                  className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] bg-primary px-3.5 text-xs font-semibold text-surface-white hover:bg-primary-hover cursor-pointer"
                >
                  Apply
                </button>
              </div>
            </div>

            {/* Format */}
            <div className="space-y-1.5">
              <label
                htmlFor="filter-format"
                className="block text-xs font-semibold text-primary"
              >
                Format
              </label>
              <select
                id="filter-format"
                value={filters.format}
                onChange={(e) => applyFilterPatch({ format: e.target.value })}
                className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 py-2 text-sm text-ink"
              >
                <option value="">Any format</option>
                <option value="online">Online</option>
                <option value="physical">In person (Physical)</option>
                <option value="hybrid">Hybrid</option>
              </select>
            </div>

            {/* Funding type */}
            <div className="space-y-1.5">
              <label
                htmlFor="filter-funding"
                className="block text-xs font-semibold text-primary"
              >
                Funding or reward
              </label>
              <select
                id="filter-funding"
                value={filters.funding}
                onChange={(e) => applyFilterPatch({ funding: e.target.value })}
                className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 py-2 text-sm text-ink"
              >
                <option value="">Any funding type</option>
                {(data?.fundingTypes ?? []).map((ft) => (
                  <option key={ft} value={ft}>
                    {ft.charAt(0).toUpperCase() + ft.slice(1)}
                  </option>
                ))}
              </select>
            </div>

            {/* Deadline */}
            <div className="space-y-1.5">
              <label
                htmlFor="filter-deadline"
                className="block text-xs font-semibold text-primary"
              >
                Deadline status
              </label>
              <select
                id="filter-deadline"
                value={filters.deadline}
                onChange={(e) => applyFilterPatch({ deadline: e.target.value })}
                className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 py-2 text-sm text-ink"
              >
                <option value="">All active deadlines</option>
                <option value="opens_soon">Opens soon</option>
                <option value="open">Currently open</option>
                <option value="closing_soon">Closing soon (within 14 days)</option>
                <option value="rolling">Rolling deadline</option>
                <option value="expired">Expired listings only</option>
              </select>
              <p className="text-[11px] leading-relaxed text-ink-muted">
                Expired listings are hidden unless you choose “Expired listings only”.
              </p>
            </div>
          </div>
        </aside>

        {/* Results Column */}
        <section
          aria-live="polite"
          aria-label="Opportunity search results"
          className="lg:col-span-8 space-y-5"
        >
          {needsCategorySelection ? (
            <CategoryOnboardingCard
              onSaved={() => {
                cacheRef.current.clear();
                void refreshAccount();
              }}
            />
          ) : loading ? (
            <div role="status" aria-label="Loading opportunities" className="space-y-4">
              <span className="sr-only">Loading opportunities...</span>
              <OpportunityCardSkeleton />
              <OpportunityCardSkeleton />
              <OpportunityCardSkeleton />
            </div>
          ) : errorMsg ? (
            <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-3">
              <h2 className="text-lg font-semibold text-primary">
                Could not load opportunities
              </h2>
              <p className="text-base text-ink-muted">{errorMsg}</p>
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-8 space-y-4">
              <h2 className="text-xl font-semibold text-primary">
                {filters.deadline === 'expired'
                  ? 'No expired opportunities found'
                  : 'No matching opportunities found'}
              </h2>
              <p className="text-base leading-relaxed text-ink-muted">
                {filters.deadline === 'expired'
                  ? 'There are no expired opportunities matching your current filters.'
                  : data?.restrictedToSelectedCategories
                    ? 'No opportunities inside your selected categories match these filters yet. You can broaden your search or update your selected categories in Profile.'
                    : 'Try clearing one or more filters or using a broader search term such as “grant”, “training”, “farming”, or “hackathon”.'}
              </p>
              <div className="flex flex-wrap gap-3">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchDraft('');
                      setLocationDraft('');
                      onReplaceRoute('/explore');
                    }}
                    className="inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] bg-accent px-5 py-2.5 text-base font-bold text-ink hover:bg-accent-hover cursor-pointer"
                  >
                    Show all matching listings
                  </button>
                )}
                {data?.restrictedToSelectedCategories && (
                  <button
                    type="button"
                    onClick={() => onNavigate('/account')}
                    className="inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-surface-white px-5 py-2.5 text-base font-semibold text-primary hover:border-primary/40 cursor-pointer"
                  >
                    Update selected categories
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-base text-ink-muted">
                <p className="tabular-nums">
                  Showing{' '}
                  <strong className="font-semibold text-primary">
                    1–{data.items.length}
                  </strong>{' '}
                  of{' '}
                  <strong className="font-semibold text-primary">
                    {data.total}
                  </strong>{' '}
                  {filters.deadline === 'expired'
                    ? 'expired opportunities'
                    : 'active opportunities'}
                </p>
                {updating && (
                  <p className="text-sm tabular-nums">Updating...</p>
                )}
              </div>

              <div
                className={`space-y-3.5 ${
                  updating ? 'opacity-65' : 'opacity-100'
                }`}
              >
                {data.items.map((item) => (
                  <OpportunityCard
                    key={item.id}
                    opportunity={item}
                    onNavigate={onNavigate}
                    headingLevel="h2"
                  />
                ))}
              </div>

              {/* Load more */}
              {data.items.length < data.total && (
                <div className="flex flex-col items-center gap-2 border-t border-hairline pt-5">
                  {loadMoreError && (
                    <p role="alert" className="text-sm font-medium text-red-800">
                      {loadMoreError}
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={loadingMore || updating}
                    onClick={() => void handleLoadMore()}
                    className="inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-white px-6 py-3 text-base font-semibold text-[#0B1F44] hover:border-[#4B6CB7] hover:bg-canvas disabled:opacity-55 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {loadingMore
                      ? 'Loading more...'
                      : `Load more (${data.total - data.items.length} remaining)`}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
      </div>
    </div>
  );
}
