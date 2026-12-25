import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  CalendarClock,
  Clock,
  Compass,
  FolderOpen,
  LogOut,
  PlusCircle,
  SlidersHorizontal,
  Sparkles,
  UserCog,
} from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { OpportunityBadges } from '../components/OpportunityBadges';
import { OpportunityCard } from '../components/OpportunityCard';
import { OpportunitySearchBar } from '../components/OpportunitySearchBar';
import { ProtectedRouteGate } from '../components/ProtectedRouteGate';
import {
  DashboardListSkeleton,
  OpportunityCardSkeleton,
} from '../components/Skeletons';
import { useAuth } from '../context/AuthContext';
import { useSaved } from '../context/SavedContext';
import { CATEGORIES as FALLBACK_CATEGORIES } from '../data/homepageContent';
import { getRecentlyViewedSlugs } from '../lib/recentlyViewed';
import {
  CategoryRecord,
  DashboardResponse,
  ExploreResponse,
  formatDeadlineText,
} from '../types/opportunity';

interface DashboardPageProps {
  hasPreviousPage: boolean;
  onBack: () => void;
  onNavigate: (path: string) => void;
}

export function DashboardPage({
  hasPreviousPage,
  onBack,
  onNavigate,
}: DashboardPageProps) {
  const { user, session, isVerified, profile, role, signOut, refreshAccount } =
    useAuth();
  const { savedIds, savedItems } = useSaved();

  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Instant search state (mirrors Explore's debounced search)
  const [searchDraft, setSearchDraft] = useState('');
  const [instantResults, setInstantResults] = useState<ExploreResponse | null>(
    null
  );
  const [searching, setSearching] = useState(false);
  const searchCacheRef = useRef<Map<string, ExploreResponse>>(new Map());

  const token = session?.access_token ?? '';
  const userId = user?.id;

  useEffect(() => {
    if (!isVerified || !token || !userId) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);

    const recentSlugs = getRecentlyViewedSlugs(userId);
    const qs =
      recentSlugs.length > 0
        ? `?recent=${encodeURIComponent(recentSlugs.join(','))}`
        : '';

    fetch(`/api/dashboard${qs}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then(async (res) => {
        if (res.status === 401) {
          await refreshAccount();
          return null;
        }
        if (!res.ok) {
          throw new Error('Failed to load dashboard');
        }
        return (await res.json()) as DashboardResponse;
      })
      .then((json) => {
        if (!cancelled && json) {
          setDashboard(json);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMsg(
            'Unable to load parts of your dashboard right now. Please try again.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isVerified, refreshAccount, savedIds.size, token, userId]);

  // Instant debounced keyword preview (same lightweight endpoint as Explore)
  useEffect(() => {
    const q = searchDraft.trim();
    if (!q) {
      setInstantResults(null);
      setSearching(false);
      return;
    }

    const cached = searchCacheRef.current.get(q);
    if (cached) {
      setInstantResults(cached);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSearching(true);
      const sp = new URLSearchParams({ q, pageSize: '3' });
      fetch(`/api/opportunities?${sp.toString()}`, {
        signal: controller.signal,
      })
        .then(async (res) => {
          if (!res.ok) return null;
          return (await res.json()) as ExploreResponse;
        })
        .then((json) => {
          if (!controller.signal.aborted && json) {
            if (searchCacheRef.current.size >= 15) {
              const firstKey = searchCacheRef.current.keys().next().value;
              if (firstKey !== undefined) {
                searchCacheRef.current.delete(firstKey);
              }
            }
            searchCacheRef.current.set(q, json);
            setInstantResults(json);
          }
        })
        .catch(() => {
          // Non-fatal: submitting still opens Explore with the query
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setSearching(false);
          }
        });
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchDraft]);

  const handleSearchSubmit = (submittedQuery: string) => {
    const trimmed = submittedQuery.trim();
    onNavigate(trimmed ? `/explore?q=${encodeURIComponent(trimmed)}` : '/explore');
  };

  const handleLogout = async () => {
    await signOut();
    onNavigate('/login');
  };

  // Keep upcoming deadlines immediately in sync with local saved state
  const upcomingDeadlines = savedItems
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

  const savedCount =
    savedItems.length > 0 ? savedItems.length : (dashboard?.savedCount ?? 0);

  const categories: CategoryRecord[] =
    dashboard?.categories && dashboard.categories.length > 0
      ? dashboard.categories
      : FALLBACK_CATEGORIES.map((c, idx) => ({
          id: c.id,
          name: c.name,
          slug: c.id,
          description: c.description,
          sort_order: idx + 1,
        }));

  // Quick chips under the search bar: Hackathons, Closing soon, Opens soon, Online, plus categories
  const hasHackathonsInCategories = categories.some(
    (c) => c.slug === 'hackathons'
  );
  const nonHackathonCategories = categories.filter(
    (c) => c.slug !== 'hackathons'
  );

  // Missing profile details for "Make this yours" (education is never required or nagged)
  const missingProfileItems: Array<{ key: string; label: string }> = [];
  if (!profile?.interests || profile.interests.length === 0) {
    missingProfileItems.push({ key: 'interests', label: 'Interests' });
  }
  if (!profile?.skills || profile.skills.length === 0) {
    missingProfileItems.push({ key: 'skills', label: 'Skills' });
  }
  if (!profile?.country?.trim()) {
    missingProfileItems.push({ key: 'country', label: 'Country' });
  }

  const hasInterestsOrSkills =
    (profile?.interests?.length ?? 0) > 0 ||
    (profile?.skills?.length ?? 0) > 0 ||
    (profile?.professions?.length ?? 0) > 0;

  const closingSoon = dashboard?.closingSoon ?? [];
  const recommended = dashboard?.recommended ?? [];
  const newThisWeek = dashboard?.newThisWeek ?? [];
  const recentlyViewed = dashboard?.recentlyViewed ?? [];
  const isDirectoryEmpty = !loading && (dashboard?.totalPublishedCount ?? 0) === 0;

  const renderEmptyNoticeCard = (
    heading = 'New opportunities are being added',
    body = 'We are actively adding and checking verified opportunities. Browse by category or set your interests so relevant listings appear here right away.'
  ) => (
    <div className="rounded-[var(--radius-card)] border border-hairline bg-white p-6 space-y-5 shadow-[0_1px_2px_rgba(11,31,68,0.04)]">
      <div className="space-y-1.5">
        <p className="font-display text-lg font-bold text-[#0B1F44]">
          {heading}
        </p>
        <p className="text-sm leading-relaxed text-ink-muted">{body}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {categories.slice(0, 6).map((cat) => (
          <a
            key={cat.slug}
            href={`/explore?category=${encodeURIComponent(cat.slug)}`}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(`/explore?category=${encodeURIComponent(cat.slug)}`);
            }}
            className="ofu-card-interactive flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-hairline bg-canvas p-3.5 text-left hover:border-[#4B6CB7]"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#0B1F44] truncate">
                {cat.name}
              </p>
              {cat.description && (
                <p className="text-xs text-ink-muted line-clamp-1">
                  {cat.description}
                </p>
              )}
            </div>
            <ArrowRight
              className="h-4 w-4 shrink-0 text-[#4B6CB7]"
              aria-hidden="true"
            />
          </a>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button
          type="button"
          onClick={() => onNavigate('/account')}
          className="ofu-btn-interactive inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] bg-[#FCA311] px-4 py-2 text-sm font-bold text-[#0B1F44] hover:bg-[#E5920A] cursor-pointer"
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          <span>Set your interests</span>
        </button>

        <a
          href="/explore"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/explore');
          }}
          className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] border border-hairline bg-white px-4 py-2 text-sm font-semibold text-[#0B1F44] hover:border-primary/40"
        >
          <Compass className="h-4 w-4 text-[#4B6CB7]" aria-hidden="true" />
          <span>Explore opportunities</span>
        </a>

        {role === 'admin' && (
          <a
            href="/admin"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/admin');
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] bg-[#0B1F44] px-4 py-2 text-sm font-semibold text-white hover:bg-[#132E63]"
          >
            <PlusCircle className="h-4 w-4 text-[#FCA311]" aria-hidden="true" />
            <span>Add a listing</span>
          </a>
        )}
      </div>
    </div>
  );

  return (
    <ProtectedRouteGate
      currentPath="/dashboard"
      hasPreviousPage={hasPreviousPage}
      onBack={onBack}
      onNavigate={onNavigate}
    >
      <div className="bg-canvas min-h-[70vh]">
        {/* Search-First Midnight Navy Hero Band */}
        <section className="surface-primary ofu-navy-band text-white">
          <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="[&_button]:text-slate-200 [&_button]:hover:text-white [&_button]:hover:bg-white/10 [&_button]:border-white/25 [&_button]:bg-white/5">
                <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {role === 'admin' && (
                  <a
                    href="/admin"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('/admin');
                    }}
                    className="ofu-btn-interactive inline-flex min-h-10 items-center gap-1.5 rounded-[var(--radius-control)] bg-[#FCA311] px-3.5 py-2 text-xs font-bold text-[#0B1F44] hover:bg-[#E5920A]"
                  >
                    <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add a listing</span>
                  </a>
                )}
                <a
                  href="/saved"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/saved');
                  }}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-[var(--radius-control)] border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20"
                >
                  <Bookmark className="h-3.5 w-3.5 text-[#FCA311]" aria-hidden="true" />
                  <span>Saved ({savedCount})</span>
                </a>
                <a
                  href="/account"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/account');
                  }}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-[var(--radius-control)] border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20"
                >
                  <UserCog className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Profile</span>
                </a>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-[var(--radius-control)] border border-white/25 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:bg-white/15 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Log out</span>
                </button>
              </div>
            </div>

            <div className="max-w-3xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#FCA311]">
                Your Home Screen
              </p>
              <h1 className="font-display text-2xl font-extrabold text-white sm:text-4xl">
                {profile?.display_name
                  ? `Welcome back, ${profile.display_name}`
                  : 'Find your next opportunity'}
              </h1>
              <p className="text-sm leading-relaxed text-slate-200 sm:text-base">
                Search verified scholarships, grants, jobs, hackathons, and
                training, or pick up where you left off.
              </p>
            </div>

            {/* Search First (Shared Explore Search Bar) + Quick Chips */}
            <OpportunitySearchBar
              id="dashboard-search"
              value={searchDraft}
              onChange={setSearchDraft}
              onSubmit={handleSearchSubmit}
              ariaLabel="Search opportunities from your dashboard"
            >
              <div
                aria-label="Quick filters"
                className="flex items-center gap-2 overflow-x-auto pb-1 pt-1 sm:flex-wrap sm:overflow-visible"
              >
                <button
                  type="button"
                  onClick={() =>
                    onNavigate('/explore?category=hackathons')
                  }
                  className="ofu-btn-interactive inline-flex min-h-10 shrink-0 items-center rounded-[var(--radius-control)] border border-[#FCA311]/70 bg-[#FCA311] px-3.5 py-1.5 text-xs font-bold text-[#0B1F44] hover:bg-[#E5920A] cursor-pointer"
                >
                  Hackathons
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate('/explore?deadline=closing_soon&sort=closing_soon')
                  }
                  className="ofu-btn-interactive inline-flex min-h-10 shrink-0 items-center rounded-[var(--radius-control)] border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
                >
                  Closing soon
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate('/explore?deadline=opens_soon&sort=opening_soon')
                  }
                  className="ofu-btn-interactive inline-flex min-h-10 shrink-0 items-center rounded-[var(--radius-control)] border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
                >
                  Opens soon
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/explore?format=online')}
                  className="ofu-btn-interactive inline-flex min-h-10 shrink-0 items-center rounded-[var(--radius-control)] border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
                >
                  Online
                </button>

                {(hasHackathonsInCategories
                  ? nonHackathonCategories
                  : categories
                ).map((cat) => (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() =>
                      onNavigate(
                        `/explore?category=${encodeURIComponent(cat.slug)}`
                      )
                    }
                    className="ofu-btn-interactive inline-flex min-h-10 shrink-0 items-center rounded-[var(--radius-control)] border border-white/20 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-slate-100 hover:bg-white/15 cursor-pointer"
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </OpportunitySearchBar>
          </div>
        </section>

        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 space-y-10">
          {/* Live Instant Search Preview (when typing in the top search bar) */}
          {searchDraft.trim().length > 0 && (
            <section
              aria-live="polite"
              className="rounded-[var(--radius-card)] border border-[#4B6CB7]/30 bg-white p-5 sm:p-6 space-y-4 shadow-[0_12px_30px_-20px_rgba(11,31,68,0.18)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0B1F44]">
                    Instant matches for &ldquo;{searchDraft.trim()}&rdquo;
                  </h2>
                  <p className="text-xs text-ink-muted">
                    {searching
                      ? 'Searching published opportunities...'
                      : instantResults
                        ? `${instantResults.total} ${
                            instantResults.total === 1 ? 'listing' : 'listings'
                          } found`
                        : 'Press Search or Enter to open Explore'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleSearchSubmit(searchDraft)}
                  className="ofu-btn-interactive inline-flex min-h-10 items-center gap-1.5 rounded-[var(--radius-control)] bg-[#0B1F44] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132E63] cursor-pointer"
                >
                  <span>Open in Explore</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              {searching && !instantResults ? (
                <div className="grid gap-4 md:grid-cols-3">
                  <OpportunityCardSkeleton />
                  <OpportunityCardSkeleton />
                </div>
              ) : instantResults && instantResults.items.length > 0 ? (
                <div className="grid gap-4 md:grid-cols-3">
                  {instantResults.items.map((item) => (
                    <OpportunityCard
                      key={item.id}
                      opportunity={item}
                      onNavigate={onNavigate}
                      nextPath="/dashboard"
                    />
                  ))}
                </div>
              ) : !searching ? (
                <p className="text-sm text-ink-muted">
                  No direct keyword matches yet. Press{' '}
                  <strong>Search</strong> to try broader filters in Explore.
                </p>
              ) : null}
            </section>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-[var(--radius-card)] border border-primary/40 bg-card p-4 text-sm text-primary"
            >
              {errorMsg}
            </div>
          )}

          {/* Compact "Make this yours" Profile Card */}
          <section aria-label="Profile customisation">
            <div className="rounded-[var(--radius-card)] border border-hairline bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(11,31,68,0.04)] flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal
                    className="h-4 w-4 text-[#FCA311]"
                    aria-hidden="true"
                  />
                  <h2 className="font-display text-base font-bold text-[#0B1F44]">
                    {missingProfileItems.length > 0
                      ? 'Make this yours'
                      : 'Your profile is personalised'}
                  </h2>
                </div>
                {missingProfileItems.length > 0 ? (
                  <p className="text-sm text-ink-muted">
                    Add your{' '}
                    <span className="font-semibold text-[#0B1F44]">
                      {missingProfileItems.map((m) => m.label.toLowerCase()).join(', ')}
                    </span>{' '}
                    so we can surface relevant opportunities here automatically.
                  </p>
                ) : (
                  <p className="text-sm text-ink-muted">
                    Matching listings for{' '}
                    <span className="font-medium text-[#0B1F44]">
                      {[
                        ...(profile?.interests ?? []).slice(0, 2),
                        ...(profile?.skills ?? []).slice(0, 2),
                        profile?.country,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                    .
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {missingProfileItems.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {missingProfileItems.map((item) => (
                      <span
                        key={item.key}
                        className="rounded-[var(--radius-control)] border border-hairline bg-canvas px-2.5 py-1 text-xs font-semibold text-ink-muted"
                      >
                        Missing: {item.label}
                      </span>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate('/account')}
                  className={`ofu-btn-interactive inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-control)] px-4 py-2 text-sm font-bold cursor-pointer ${
                    missingProfileItems.length > 0
                      ? 'bg-[#FCA311] text-[#0B1F44] hover:bg-[#E5920A]'
                      : 'border border-hairline bg-canvas text-[#0B1F44] hover:border-primary/40'
                  }`}
                >
                  <span>
                    {missingProfileItems.length > 0
                      ? 'Add your interests'
                      : 'Update profile'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>

          {/* If the directory currently has zero published listings, show helpful non-empty hub */}
          {isDirectoryEmpty ? (
            <section className="space-y-4">
              {renderEmptyNoticeCard()}
            </section>
          ) : (
            <>
              {/* 1. Matching your interests (simple deterministic match, no AI) */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-primary">
                    <Sparkles
                      className="h-5 w-5 text-[#FCA311]"
                      aria-hidden="true"
                    />
                    <h2 className="font-display text-xl font-bold">
                      Matching your interests
                    </h2>
                  </div>
                  <a
                    href="/account"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('/account');
                    }}
                    className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-[#4B6CB7] hover:text-primary underline underline-offset-4"
                  >
                    <span>
                      {hasInterestsOrSkills ? 'Adjust interests' : 'Add your interests'}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>

                {loading ? (
                  <div className="grid gap-4 md:grid-cols-2">
                    <OpportunityCardSkeleton />
                    <OpportunityCardSkeleton />
                  </div>
                ) : !dashboard?.hasProfilePreferences || !hasInterestsOrSkills && recommended.length === 0 ? (
                  <div className="rounded-[var(--radius-card)] border border-hairline bg-white p-6 space-y-4 shadow-[0_1px_2px_rgba(11,31,68,0.04)]">
                    <div className="space-y-1.5">
                      <p className="font-display text-base font-bold text-[#0B1F44]">
                        Tell us what matters to you
                      </p>
                      <p className="text-sm text-ink-muted">
                        Choose your interests, skills, profession, or country to see
                        matching opportunities here—no account quizzes or CVs needed.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => onNavigate('/account')}
                        className="ofu-btn-interactive inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] bg-[#FCA311] px-4 py-2 text-sm font-bold text-[#0B1F44] hover:bg-[#E5920A] cursor-pointer"
                      >
                        <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                        <span>Add your interests</span>
                      </button>
                      <a
                        href="/explore"
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate('/explore');
                        }}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-control)] border border-hairline bg-canvas px-4 py-2 text-sm font-semibold text-[#0B1F44] hover:border-primary/40"
                      >
                        <span>Browse Explore</span>
                      </a>
                    </div>
                  </div>
                ) : recommended.length === 0 ? (
                  renderEmptyNoticeCard(
                    'New opportunities are being added',
                    'None of the current published listings match your saved interests yet. Browse all categories below or broaden your interests.'
                  )
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {recommended.map((item) => (
                      <OpportunityCard
                        key={item.id}
                        opportunity={item}
                        onNavigate={onNavigate}
                        nextPath="/dashboard"
                      />
                    ))}
                  </div>
                )}
              </section>

              {/* 2. Closing soon (within 14 days) */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-primary">
                    <CalendarClock
                      className="h-5 w-5 text-[#4B6CB7]"
                      aria-hidden="true"
                    />
                    <h2 className="font-display text-xl font-bold">
                      Closing soon
                    </h2>
                  </div>
                  <a
                    href="/explore?deadline=closing_soon&sort=closing_soon"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(
                        '/explore?deadline=closing_soon&sort=closing_soon'
                      );
                    }}
                    className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-[#4B6CB7] hover:text-primary underline underline-offset-4"
                  >
                    <span>See all closing soon</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>

                {loading ? (
                  <div className="grid gap-4 md:grid-cols-2">
                    <OpportunityCardSkeleton />
                    <OpportunityCardSkeleton />
                  </div>
                ) : closingSoon.length === 0 ? (
                  <div className="rounded-[var(--radius-card)] border border-hairline bg-white p-5 sm:p-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-ink-muted">
                      No published listings are closing in the next 14 days.
                      Explore rolling and open opportunities instead.
                    </p>
                    <a
                      href="/explore"
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate('/explore');
                      }}
                      className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-[var(--radius-control)] border border-hairline bg-canvas px-4 py-2 text-sm font-semibold text-[#0B1F44] hover:border-primary/40"
                    >
                      <span>Browse all listings</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </a>
                  </div>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {closingSoon.map((item) => (
                      <OpportunityCard
                        key={item.id}
                        opportunity={item}
                        onNavigate={onNavigate}
                        nextPath="/dashboard"
                      />
                    ))}
                  </div>
                )}
              </section>

              {/* 3. New this week */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-primary">
                    <FolderOpen
                      className="h-5 w-5 text-[#4B6CB7]"
                      aria-hidden="true"
                    />
                    <h2 className="font-display text-xl font-bold">
                      New this week
                    </h2>
                  </div>
                  <a
                    href="/explore?sort=newest"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('/explore?sort=newest');
                    }}
                    className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-[#4B6CB7] hover:text-primary underline underline-offset-4"
                  >
                    <span>Explore all</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>

                {loading ? (
                  <div className="grid gap-4 md:grid-cols-2">
                    <OpportunityCardSkeleton />
                    <OpportunityCardSkeleton />
                  </div>
                ) : newThisWeek.length === 0 ? (
                  renderEmptyNoticeCard(
                    'New opportunities are being added',
                    'Check back soon for new listings added this week, or browse all categories in Explore.'
                  )
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {newThisWeek.map((item) => (
                      <OpportunityCard
                        key={item.id}
                        opportunity={item}
                        onNavigate={onNavigate}
                        nextPath="/dashboard"
                      />
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {/* 4. Saved Deadlines & Recently Viewed (Kept and lightweight) */}
          <div className="grid gap-8 lg:grid-cols-12">
            {/* Saved Deadlines */}
            <section className="lg:col-span-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-primary">
                  <CalendarClock
                    className="h-5 w-5 text-[#4B6CB7]"
                    aria-hidden="true"
                  />
                  <h2 className="font-display text-xl font-bold">
                    Saved deadlines
                  </h2>
                </div>
                <a
                  href="/saved"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/saved');
                  }}
                  className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-[#4B6CB7] hover:text-primary underline underline-offset-4"
                >
                  <span>View all ({savedCount})</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>

              {loading ? (
                <DashboardListSkeleton rows={2} />
              ) : upcomingDeadlines.length === 0 ? (
                <div className="rounded-[var(--radius-card)] border border-hairline bg-white p-6 space-y-3">
                  <p className="font-medium text-primary">
                    No saved opportunities yet
                  </p>
                  <p className="text-sm text-ink-muted">
                    Tap Save on any opportunity you want to keep track of. Its
                    deadline will appear here automatically.
                  </p>
                  <a
                    href="/explore"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('/explore');
                    }}
                    className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-[#4B6CB7] hover:text-primary underline underline-offset-4"
                  >
                    <Compass className="h-4 w-4" aria-hidden="true" />
                    <span>Explore opportunities</span>
                  </a>
                </div>
              ) : (
                <div className="space-y-3">
                  {upcomingDeadlines.map(({ opportunity }) => (
                    <article
                      key={opportunity.id}
                      className="rounded-[var(--radius-card)] border border-hairline bg-white p-4 sm:p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <OpportunityBadges
                          isSample={opportunity.is_sample}
                          isVerified={opportunity.is_verified}
                          labels={opportunity.labels}
                        />
                        <h3 className="text-base font-semibold text-primary truncate">
                          <a
                            href={`/opportunities/${opportunity.slug}`}
                            onClick={(e) => {
                              e.preventDefault();
                              onNavigate(`/opportunities/${opportunity.slug}`);
                            }}
                            className="hover:underline underline-offset-4"
                          >
                            {opportunity.title}
                          </a>
                        </h3>
                        <p className="text-xs text-ink-muted">
                          Deadline: {formatDeadlineText(opportunity)}
                        </p>
                      </div>
                      <a
                        href={`/opportunities/${opportunity.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate(`/opportunities/${opportunity.slug}`);
                        }}
                        className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-[#4B6CB7] hover:text-primary underline underline-offset-4 shrink-0"
                      >
                        <span>Open</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </article>
                  ))}
                </div>
              )}
            </section>

            {/* Recently Viewed */}
            <section className="lg:col-span-6 space-y-4">
              <div className="flex items-center gap-2 text-primary">
                <Clock className="h-5 w-5 text-[#4B6CB7]" aria-hidden="true" />
                <h2 className="font-display text-xl font-bold">
                  Recently viewed
                </h2>
              </div>

              {loading ? (
                <DashboardListSkeleton rows={2} />
              ) : recentlyViewed.length === 0 ? (
                <div className="rounded-[var(--radius-card)] border border-hairline bg-white p-6 space-y-3">
                  <p className="font-medium text-primary">
                    No recently viewed listings yet
                  </p>
                  <p className="text-sm text-ink-muted">
                    When you open an opportunity page while logged in, it stays
                    here so you can jump back quickly.
                  </p>
                  <a
                    href="/explore"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('/explore');
                    }}
                    className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-[#4B6CB7] hover:text-primary underline underline-offset-4"
                  >
                    <Compass className="h-4 w-4" aria-hidden="true" />
                    <span>Explore opportunities</span>
                  </a>
                </div>
              ) : (
                <div className="space-y-3">
                  {recentlyViewed.map((item) => (
                    <article
                      key={item.id}
                      className="rounded-[var(--radius-card)] border border-hairline bg-white p-4 sm:p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1 min-w-0">
                        <p className="text-xs font-medium text-[#4B6CB7]">
                          {item.category?.name ?? 'General'}
                        </p>
                        <h3 className="text-base font-semibold text-primary truncate">
                          <a
                            href={`/opportunities/${item.slug}`}
                            onClick={(e) => {
                              e.preventDefault();
                              onNavigate(`/opportunities/${item.slug}`);
                            }}
                            className="hover:underline underline-offset-4"
                          >
                            {item.title}
                          </a>
                        </h3>
                        <p className="text-xs text-ink-muted">
                          {item.organisation?.name} · {formatDeadlineText(item)}
                        </p>
                      </div>
                      <a
                        href={`/opportunities/${item.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate(`/opportunities/${item.slug}`);
                        }}
                        className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-[#4B6CB7] hover:text-primary underline underline-offset-4 shrink-0"
                      >
                        <span>View again</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </ProtectedRouteGate>
  );
}
