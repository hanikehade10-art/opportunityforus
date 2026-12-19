import { useState } from 'react';
import { ArrowRight, Bookmark, Trash2 } from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { ProtectedRouteGate } from '../components/ProtectedRouteGate';
import { OpportunityBadges } from '../components/OpportunityBadges';
import { DashboardListSkeleton } from '../components/Skeletons';
import { useSaved } from '../context/SavedContext';
import {
  formatDeadlineText,
  formatFormatLabel,
  formatFundingText,
  formatLocationOrCountries,
  formatShortDate,
} from '../types/opportunity';

interface SavedOpportunitiesPageProps {
  hasPreviousPage: boolean;
  onBack: () => void;
  onNavigate: (path: string) => void;
}

export function SavedOpportunitiesPage({
  hasPreviousPage,
  onBack,
  onNavigate,
}: SavedOpportunitiesPageProps) {
  const { savedItems, loading, error, pendingIds, removeSaved, refreshSaved } =
    useSaved();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleRemove = async (id: string, title: string) => {
    setStatusMessage(null);
    setActionError(null);
    const res = await removeSaved(id);
    if (!res.ok) {
      setActionError(
        res.error || 'Could not remove this saved item right now.'
      );
      return;
    }
    setStatusMessage(`Removed "${title}" from your saved list.`);
  };

  return (
    <ProtectedRouteGate
      currentPath="/saved"
      hasPreviousPage={hasPreviousPage}
      onBack={onBack}
      onNavigate={onNavigate}
    >
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 space-y-8">
        <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />

        <header className="flex flex-col gap-4 border-b border-hairline pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <h1 className="text-3xl font-semibold text-primary">
              Saved opportunities
            </h1>
            <p className="text-sm text-ink-muted">
              Only you can see this list. Keep track of opportunities you want
              to review or apply to on their official sites.
            </p>
          </div>
          <p className="text-sm font-semibold text-primary tabular-nums whitespace-nowrap">
            {savedItems.length} {savedItems.length === 1 ? 'saved item' : 'saved items'}
          </p>
        </header>

        {statusMessage && (
          <p
            role="status"
            className="rounded-[var(--radius-control)] border border-verified/35 bg-verified-surface px-4 py-3 text-sm font-medium text-primary"
          >
            {statusMessage}
          </p>
        )}

        {(error || actionError) && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border border-primary/40 bg-card px-4 py-3 text-sm text-primary"
          >
            <span>{actionError || error}</span>
            {error && (
              <button
                type="button"
                onClick={() => void refreshSaved()}
                className="font-semibold underline underline-offset-4 cursor-pointer"
              >
                Try again
              </button>
            )}
          </div>
        )}

        {loading ? (
          <DashboardListSkeleton rows={3} />
        ) : savedItems.length === 0 ? (
          <section className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 sm:p-10 space-y-4">
            <div className="flex items-center gap-2.5 text-primary">
              <Bookmark className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h2 className="font-sans text-lg font-semibold">
                No saved opportunities yet
              </h2>
            </div>
            <p className="max-w-xl text-sm leading-relaxed text-ink-muted">
              Tap the Save button on any opportunity card or detail page to keep
              it here and track its deadline from your dashboard.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href="/explore"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/explore');
                }}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-accent px-5 py-2.5 text-sm font-semibold text-primary hover:bg-accent-hover"
              >
                <span>Explore Opportunities</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
              <a
                href="/dashboard"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/dashboard');
                }}
                className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-surface-white px-4 py-2.5 text-sm font-semibold text-primary hover:border-primary/40"
              >
                Go to Dashboard
              </a>
            </div>
          </section>
        ) : (
          <ul className="space-y-4">
            {savedItems.map(({ saved_at, opportunity }) => {
              const detailHref = `/opportunities/${opportunity.slug}`;
              const isPending = pendingIds.has(opportunity.id);

              return (
                <li
                  key={opportunity.id}
                  className="ofu-card-interactive ofu-card-enter rounded-[var(--radius-card)] border border-hairline bg-card p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-2.5 flex-1">
                      <OpportunityBadges
                        isSample={opportunity.is_sample}
                        isVerified={opportunity.is_verified}
                        labels={opportunity.labels}
                      />

                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-primary">
                          {opportunity.category?.name ?? 'General'}
                          {opportunity.organisation?.name
                            ? ` · ${opportunity.organisation.name}`
                            : ''}
                          {' · '}
                          <span className="font-normal text-ink-muted">
                            Saved {formatShortDate(saved_at)}
                          </span>
                        </p>
                        <h2 className="font-sans text-lg font-semibold leading-snug text-primary">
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
                        </h2>
                      </div>

                      <p className="text-sm leading-relaxed text-ink">
                        {opportunity.summary}
                      </p>

                      <p className="text-xs text-ink-muted">
                        <strong className="font-semibold text-primary">
                          Deadline:
                        </strong>{' '}
                        {formatDeadlineText(opportunity)}
                        {' · '}
                        {formatLocationOrCountries(opportunity)}
                        {' · '}
                        {formatFormatLabel(opportunity.format)}
                        {' · '}
                        {formatFundingText(opportunity)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 border-t border-hairline pt-4">
                    <a
                      href={detailHref}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(detailHref);
                      }}
                      className="ofu-btn-interactive inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-accent px-4 py-2 text-sm font-semibold text-primary hover:bg-accent-hover whitespace-nowrap"
                    >
                      <span>View details</span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </a>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => void handleRemove(opportunity.id, opportunity.title)}
                      className="ofu-btn-interactive inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-4 py-2 text-sm font-semibold text-ink hover:border-primary/40 hover:text-primary disabled:opacity-50 whitespace-nowrap cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{isPending ? 'Removing...' : 'Remove'}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </ProtectedRouteGate>
  );
}
