import { useState } from 'react';
import { ArrowRight, Bookmark } from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { OpportunityCard } from '../components/OpportunityCard';
import { ProtectedRouteGate } from '../components/ProtectedRouteGate';
import { DashboardListSkeleton } from '../components/Skeletons';
import { useSaved } from '../context/SavedContext';
import { formatShortDate } from '../types/opportunity';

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
  const {
    savedItems,
    hiddenOutsideCategoriesCount,
    loading,
    error,
    refreshSaved,
  } = useSaved();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  return (
    <ProtectedRouteGate
      currentPath="/saved"
      hasPreviousPage={hasPreviousPage}
      onBack={onBack}
      onNavigate={onNavigate}
    >
      <div className="bg-canvas min-h-[70vh]">
        <section className="surface-primary ofu-navy-band text-white">
          <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 space-y-5">
            <div className="[&_button]:text-slate-200 [&_button]:hover:text-white [&_button]:hover:bg-white/10 [&_button]:border-white/25 [&_button]:bg-white/5">
              <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-2">
                <p className="text-sm font-semibold uppercase tracking-widest text-[#FCA311]">
                  Private Bookmarks
                </p>
                <h1 className="font-display text-3xl font-extrabold text-white sm:text-4xl">
                  Saved opportunities
                </h1>
                <p className="max-w-2xl text-base text-slate-200">
                  Only you can see this list. Keep track of opportunities you
                  want to review or apply to on their official sites.
                </p>
              </div>
              <p className="inline-flex items-center rounded-[var(--radius-control)] border border-white/20 bg-white/10 px-4 py-2 text-base font-bold text-[#FCA311] tabular-nums whitespace-nowrap">
                {savedItems.length}{' '}
                {savedItems.length === 1 ? 'saved item' : 'saved items'}
              </p>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 space-y-6">
          {hiddenOutsideCategoriesCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border border-hairline bg-card px-4 py-3.5 text-sm text-ink">
              <span>
                {hiddenOutsideCategoriesCount}{' '}
                {hiddenOutsideCategoriesCount === 1
                  ? 'saved opportunity belongs'
                  : 'saved opportunities belong'}{' '}
                to categories outside your current selection and remain safely
                stored in your account.
              </span>
              <button
                type="button"
                onClick={() => onNavigate('/account')}
                className="inline-flex min-h-10 items-center font-semibold text-primary underline underline-offset-4 cursor-pointer"
              >
                Manage categories
              </button>
            </div>
          )}

          {statusMessage && (
            <p
              role="status"
              className="rounded-[var(--radius-control)] border border-verified/35 bg-verified-surface px-4 py-3 text-base font-medium text-primary"
            >
              {statusMessage}
            </p>
          )}

          {(error || actionError) && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border border-primary/40 bg-card px-4 py-3 text-base text-primary"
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
                <h2 className="font-sans text-xl font-semibold">
                  No saved opportunities yet
                </h2>
              </div>
              <p className="max-w-xl text-base leading-relaxed text-ink-muted">
                Tap the Save button on any opportunity row or detail page to keep
                it here and track its deadline from your dashboard.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <a
                  href="/explore"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/explore');
                  }}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-accent px-6 py-3 text-base font-bold text-ink hover:bg-accent-hover"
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
                  className="inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-surface-white px-5 py-3 text-base font-semibold text-primary hover:border-primary/40"
                >
                  Go to Dashboard
                </a>
              </div>
            </section>
          ) : (
            <div className="space-y-3.5">
              {savedItems.map(({ saved_at, opportunity }) => (
                <OpportunityCard
                  key={opportunity.id}
                  opportunity={opportunity}
                  onNavigate={onNavigate}
                  nextPath="/saved"
                  headingLevel="h2"
                  footerNote={`Saved ${formatShortDate(saved_at)}`}
                  onSaveStatusChange={(status) => {
                    if (status.action === 'error') {
                      setActionError(status.message);
                      setStatusMessage(null);
                    } else {
                      setActionError(null);
                      setStatusMessage(status.message);
                    }
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </ProtectedRouteGate>
  );
}
