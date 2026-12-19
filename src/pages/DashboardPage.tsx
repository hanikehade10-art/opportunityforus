import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  CalendarClock,
  Clock,
  Compass,
  LogOut,
  UserCog,
} from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { ProtectedRouteGate } from '../components/ProtectedRouteGate';
import { OpportunityCard } from '../components/OpportunityCard';
import { OpportunityBadges } from '../components/OpportunityBadges';
import {
  DashboardListSkeleton,
  OpportunityCardSkeleton,
} from '../components/Skeletons';
import { useAuth } from '../context/AuthContext';
import { useSaved } from '../context/SavedContext';
import { getRecentlyViewedSlugs } from '../lib/recentlyViewed';
import {
  DashboardResponse,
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
  const { user, session, isVerified, profile, signOut, refreshAccount } =
    useAuth();
  const { savedIds, savedItems } = useSaved();

  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  return (
    <ProtectedRouteGate
      currentPath="/dashboard"
      hasPreviousPage={hasPreviousPage}
      onBack={onBack}
      onNavigate={onNavigate}
    >
      <div className="bg-canvas min-h-[70vh]">
        {/* Midnight Navy Welcome Banner */}
        <section className="surface-primary ofu-navy-band text-white">
          <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 space-y-5">
            <div className="[&_button]:text-slate-200 [&_button]:hover:text-white [&_button]:hover:bg-white/10 [&_button]:border-white/25 [&_button]:bg-white/5">
              <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />
            </div>

            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-widest text-[#FCA311]">
                  Personal Dashboard
                </p>
                <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl lg:text-4xl">
                  Welcome, {profile?.display_name || user?.email || 'Member'}
                </h1>
                <p className="text-sm text-slate-200">
                  {profile?.country ? profile.country : 'Worldwide'}
                  {' · '}
                  <span className="tabular-nums font-bold text-[#FCA311]">
                    {savedCount}
                  </span>{' '}
                  {savedCount === 1 ? 'saved opportunity' : 'saved opportunities'}
                  {profile?.interests && profile.interests.length > 0
                    ? ` · Focus: ${profile.interests.slice(0, 3).join(', ')}`
                    : ''}
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <a
                  href="/saved"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/saved');
                  }}
                  className="ofu-btn-interactive inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] bg-[#FCA311] px-4 py-2 text-sm font-bold text-[#0B1F44] hover:bg-[#E5920A] whitespace-nowrap"
                >
                  <Bookmark className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Saved ({savedCount})</span>
                </a>
                <a
                  href="/account"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/account');
                  }}
                  className="ofu-btn-interactive inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] border border-white/25 bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20 whitespace-nowrap"
                >
                  <UserCog className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Edit profile</span>
                </a>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="ofu-btn-interactive inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] border border-white/25 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-100 hover:bg-white/15 whitespace-nowrap cursor-pointer"
                >
                  <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Log out</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 space-y-8">

        {errorMsg && (
          <p
            role="alert"
            className="rounded-[var(--radius-control)] border border-primary/40 bg-card px-4 py-3 text-sm text-primary"
          >
            {errorMsg}
          </p>
        )}

        {/* Upcoming Deadlines from Saved Items */}
        <section
          aria-labelledby="upcoming-deadlines-heading"
          className="space-y-4"
        >
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-hairline pb-3">
            <div className="flex items-center gap-2 text-primary">
              <CalendarClock className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h2
                id="upcoming-deadlines-heading"
                className="text-xl font-semibold sm:text-2xl"
              >
                Upcoming deadlines from saved items
              </h2>
            </div>
            <a
              href="/saved"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/saved');
              }}
              className="text-sm font-semibold text-primary underline underline-offset-4 whitespace-nowrap"
            >
              View all saved
            </a>
          </div>

          {loading && upcomingDeadlines.length === 0 ? (
            <DashboardListSkeleton rows={2} />
          ) : upcomingDeadlines.length === 0 ? (
            <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-3">
              <p className="text-sm leading-relaxed text-ink-muted">
                You have no upcoming deadlines from saved opportunities yet. Save
                listings you care about to keep their closing dates in one place.
              </p>
              <a
                href="/explore"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/explore');
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-4 py-2 text-sm font-semibold text-primary hover:border-primary/40"
              >
                <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Explore Opportunities</span>
              </a>
            </div>
          ) : (
            <ul className="divide-y divide-hairline rounded-[var(--radius-card)] border border-hairline bg-card">
              {upcomingDeadlines.map(({ opportunity }) => {
                const detailHref = `/opportunities/${opportunity.slug}`;
                return (
                  <li
                    key={opportunity.id}
                    className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1.5">
                      <OpportunityBadges
                        isSample={opportunity.is_sample}
                        isVerified={opportunity.is_verified}
                        labels={opportunity.labels}
                      />
                      <h3 className="font-sans text-base font-semibold text-primary">
                        <a
                          href={detailHref}
                          onClick={(e) => {
                            e.preventDefault();
                            onNavigate(detailHref);
                          }}
                          className="hover:underline underline-offset-4"
                        >
                          {opportunity.title}
                        </a>
                      </h3>
                      <p className="text-xs text-ink-muted">
                        {opportunity.category?.name ?? 'General'}
                        {' · '}
                        <strong className="font-semibold text-primary">
                          Deadline:
                        </strong>{' '}
                        {formatDeadlineText(opportunity)}
                      </p>
                    </div>
                    <a
                      href={detailHref}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(detailHref);
                      }}
                      className="inline-flex min-h-11 items-center justify-center gap-1.5 self-start rounded-[var(--radius-control)] border border-hairline bg-surface-white px-4 py-2 text-sm font-semibold text-primary hover:border-primary/40 whitespace-nowrap sm:self-center"
                    >
                      <span>View details</span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Recently Viewed */}
        <section aria-labelledby="recently-viewed-heading" className="space-y-4">
          <div className="flex items-center gap-2 border-b border-hairline pb-3 text-primary">
            <Clock className="h-5 w-5 shrink-0" aria-hidden="true" />
            <h2
              id="recently-viewed-heading"
              className="text-xl font-semibold sm:text-2xl"
            >
              Recently viewed
            </h2>
          </div>

          {loading ? (
            <div role="status" aria-label="Loading recently viewed" className="grid gap-6 md:grid-cols-3">
              <span className="sr-only">Loading recently viewed opportunities...</span>
              <OpportunityCardSkeleton />
              <OpportunityCardSkeleton />
              <OpportunityCardSkeleton />
            </div>
          ) : !dashboard || dashboard.recentlyViewed.length === 0 ? (
            <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 text-sm text-ink-muted">
              Listings you open will appear here so you can jump back to them
              quickly.
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-3">
              {dashboard.recentlyViewed.slice(0, 3).map((item) => (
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

        {/* Latest Opportunities */}
        <section aria-labelledby="latest-dashboard-heading" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-hairline pb-3">
            <div className="flex items-center gap-2 text-primary">
              <Compass className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h2
                id="latest-dashboard-heading"
                className="text-xl font-semibold sm:text-2xl"
              >
                Latest opportunities
              </h2>
            </div>
            <a
              href="/explore"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/explore');
              }}
              className="text-sm font-semibold text-primary underline underline-offset-4 whitespace-nowrap"
            >
              Browse all listings
            </a>
          </div>

          {loading ? (
            <div role="status" aria-label="Loading latest opportunities" className="grid gap-6 md:grid-cols-3">
              <span className="sr-only">Loading latest opportunities...</span>
              <OpportunityCardSkeleton />
              <OpportunityCardSkeleton />
              <OpportunityCardSkeleton />
            </div>
          ) : !dashboard || dashboard.latest.length === 0 ? (
            <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 text-sm text-ink-muted">
              No published opportunities are available right now.
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-3">
              {dashboard.latest.map((item) => (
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
      </div>
      </div>
    </ProtectedRouteGate>
  );
}
