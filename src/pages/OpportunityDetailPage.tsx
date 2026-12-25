import { FormEvent, useEffect, useState } from 'react';
import {
  ExternalLink,
  Flag,
  ShieldCheck,
} from 'lucide-react';
import {
  OpportunityDetail,
  formatDeadlineText,
  formatFormatLabel,
  formatFundingText,
  formatLocationOrCountries,
  formatOpensDateOnly,
  formatOpensText,
  formatOpeningAndDeadlineSummary,
  formatShortDate,
  getDefaultOpportunityImage,
} from '../types/opportunity';
import { OpportunityBadges } from '../components/OpportunityBadges';
import { BackButton } from '../components/BackButton';
import { SaveButton } from '../components/SaveButton';
import { ShareOpportunityButton } from '../components/ShareOpportunityButton';
import { TurnstileWidget } from '../components/TurnstileWidget';
import { OpportunityDetailSkeleton } from '../components/Skeletons';
import { FormattedText } from '../components/FormattedText';
import { useAuth } from '../context/AuthContext';
import { recordRecentlyViewedSlug } from '../lib/recentlyViewed';

interface OpportunityDetailPageProps {
  slug: string;
  hasPreviousPage: boolean;
  onBack: () => void;
  onNavigate: (path: string) => void;
}

export function OpportunityDetailPage({
  slug,
  hasPreviousPage,
  onBack,
  onNavigate,
}: OpportunityDetailPageProps) {
  const { user, session, isVerified, profile } = useAuth();
  const [opportunity, setOpportunity] = useState<OpportunityDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [saveFeedback, setSaveFeedback] = useState<{
    action: 'saved' | 'removed' | 'error';
    message: string;
  } | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('inaccurate');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportResult, setReportResult] = useState<string | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportTurnstileEnabled, setReportTurnstileEnabled] = useState(false);
  const [reportTurnstileToken, setReportTurnstileToken] = useState('');
  const [reportTurnstileResetKey, setReportTurnstileResetKey] = useState(0);

  const token = session?.access_token ?? '';
  const selectedCategoriesKey = (profile?.selected_categories ?? []).join(',');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    setErrorMsg(null);
    setSaveFeedback(null);

    fetch(`/api/opportunities/${encodeURIComponent(slug)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
      .then(async (res) => {
        if (res.status === 404) {
          if (!cancelled) {
            setOpportunity(null);
            setNotFound(true);
            setLoading(false);
          }
          return;
        }
        if (!res.ok) {
          throw new Error('Failed to load opportunity.');
        }
        const json = (await res.json()) as { opportunity: OpportunityDetail };
        if (!cancelled) {
          setOpportunity(json.opportunity);
          document.title = `${json.opportunity.title} — OpportunityForUs (OFU)`;
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMsg(
            'Unable to load this opportunity right now. Please try again.'
          );
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedCategoriesKey, slug, token]);

  useEffect(() => {
    if (isVerified && user?.id && opportunity?.slug) {
      recordRecentlyViewedSlug(user.id, opportunity.slug);
    }
  }, [isVerified, opportunity?.slug, user?.id]);

  const handleReportSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!opportunity) return;
    setReportError(null);
    setReportResult(null);

    if (reportTurnstileEnabled && !reportTurnstileToken) {
      setReportError('Please complete the quick human check before submitting your report.');
      return;
    }

    setReportSubmitting(true);

    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          opportunityId: opportunity.id,
          reason: reportReason,
          details: reportDetails,
          turnstileToken: reportTurnstileToken,
        }),
      });
      const json = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setReportError(json.error || 'Could not submit report.');
      } else {
        setReportResult(
          json.message || 'Thank you. Your report has been recorded.'
        );
        setReportDetails('');
      }
      setReportTurnstileResetKey((n) => n + 1);
    } catch {
      setReportError('Could not submit your report right now.');
      setReportTurnstileResetKey((n) => n + 1);
    } finally {
      setReportSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 space-y-6">
        <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />
        <OpportunityDetailSkeleton />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
        <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />
        <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 sm:p-8 space-y-4">
          <h1 className="text-2xl font-semibold text-primary sm:text-3xl">
            This opportunity is no longer available
          </h1>
          <p className="text-base leading-relaxed text-ink-muted">
            This opportunity may have been removed, is not published yet, or
            belongs to a category outside your current account preferences.
          </p>
          <a
            href="/explore"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/explore');
            }}
            className="inline-flex min-h-12 items-center gap-2 rounded-[var(--radius-control)] bg-accent px-6 py-3 text-base font-bold text-ink hover:bg-accent-hover"
          >
            <span>Explore Opportunities</span>
          </a>
        </div>
      </div>
    );
  }

  if (errorMsg || !opportunity) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
        <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />
        <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-3">
          <h1 className="text-xl font-semibold text-primary">
            Unable to load opportunity
          </h1>
          <p className="text-sm text-ink-muted">{errorMsg}</p>
        </div>
      </div>
    );
  }

  const opensDateOnly = formatOpensDateOnly(opportunity);
  const opensText = formatOpensText(opportunity);
  const isNotOpenYet = Boolean(opportunity.labels.isOpensSoon && opensDateOnly);

  return (
    <div className="bg-canvas min-h-[70vh]">
      {/* Midnight Navy Detail Header Band */}
      <section className="surface-primary ofu-navy-band text-white">
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 space-y-5">
          <div className="[&_button]:text-slate-200 [&_button]:hover:text-white [&_button]:hover:bg-white/10 [&_button]:border-white/25 [&_button]:bg-white/5">
            <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />
          </div>

          {opportunity.is_sample && (
            <div
              role="note"
              className="rounded-[var(--radius-control)] border border-[#FCA311]/60 bg-[#FCA311]/15 px-4 py-3 text-sm text-white"
            >
              <strong className="text-[#FCA311]">SAMPLE LISTING:</strong> This is a
              fictional demonstration record created for testing. Its organisation
              details and links are non-working placeholders.
            </div>
          )}

          <div className="space-y-3">
            <OpportunityBadges
              isSample={opportunity.is_sample}
              isVerified={opportunity.is_verified}
              labels={opportunity.labels}
              showOpenNow
            />

            <p className="text-base font-semibold text-[#FCA311]">
              {opportunity.category?.name ?? 'General'}
              {opportunity.organisation?.name
                ? ` · ${opportunity.organisation.name}`
                : ''}
            </p>
            <h1 className="font-display text-2xl font-extrabold leading-tight text-white sm:text-4xl">
              {opportunity.title}
            </h1>
            <p className="max-w-3xl text-base leading-relaxed text-slate-200 sm:text-lg">
              {opportunity.summary}
            </p>
          </div>

          {/* Tags */}
          {opportunity.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-slate-200">
              <span className="font-semibold text-white">Tags:</span>
              {opportunity.tags.map((tag, idx) => (
                <span key={tag.id}>
                  <a
                    href={`/explore?tag=${encodeURIComponent(tag.slug)}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(`/explore?tag=${encodeURIComponent(tag.slug)}`);
                    }}
                    className="inline-block py-1 hover:text-[#FCA311] hover:underline underline-offset-4"
                  >
                    {tag.name}
                  </a>
                  {idx < opportunity.tags.length - 1 ? ' ·' : ''}
                </span>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 space-y-6">
        {(() => {
          const fallbackImg = getDefaultOpportunityImage(opportunity.slug);
          const topImageUrl = opportunity.image_url || fallbackImg?.url || null;
          if (!topImageUrl) return null;
          const topImageAlt =
            opportunity.image_alt ||
            (opportunity.image_url ? opportunity.title : fallbackImg?.alt) ||
            opportunity.title;
          const topImageWidth =
            opportunity.image_width ?? (opportunity.image_url ? 800 : fallbackImg?.width ?? 800);
          const topImageHeight =
            opportunity.image_height ?? (opportunity.image_url ? 600 : fallbackImg?.height ?? 600);
          return (
            <figure className="overflow-hidden rounded-[var(--radius-card)] border border-hairline bg-white shadow-[0_6px_24px_-16px_rgba(11,31,68,0.12)]">
              <img
                src={topImageUrl}
                alt={topImageAlt}
                width={topImageWidth}
                height={topImageHeight}
                loading="eager"
                decoding="async"
                className="mx-auto max-h-[420px] w-full object-contain bg-white"
              />
            </figure>
          );
        })()}

        {/* Elevated Action Strip */}
        <header className="rounded-[var(--radius-card)] border border-hairline bg-card p-5 sm:p-6 space-y-4 shadow-[0_6px_24px_-16px_rgba(11,31,68,0.18)]">
          {/* Primary Action Buttons */}
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <a
            href={opportunity.apply_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-accent px-6 py-3 text-base font-bold text-ink hover:bg-accent-hover"
          >
            <span>
              {opportunity.labels.isExpired
                ? 'View official site (closed)'
                : isNotOpenYet
                  ? `Opens on ${opensDateOnly}`
                  : 'Apply on the official site'}
            </span>
            <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
          </a>

          <SaveButton
            opportunity={opportunity}
            onNavigate={onNavigate}
            nextPath={`/opportunities/${encodeURIComponent(slug)}`}
            variant="detail"
            onStatusChange={(status) => setSaveFeedback(status)}
          />

          <ShareOpportunityButton opportunity={opportunity} variant="detail" />

          <button
            type="button"
            onClick={() => setReportOpen((prev) => !prev)}
            aria-expanded={reportOpen}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[var(--radius-control)] border border-hairline bg-canvas px-4 py-2.5 text-base font-semibold text-ink hover:text-primary cursor-pointer"
          >
            <Flag className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Report this listing</span>
          </button>
        </div>

        {saveFeedback && (
          <div
            role={saveFeedback.action === 'error' ? 'alert' : 'status'}
            className={`flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-control)] border px-4 py-3 text-sm font-medium ${
              saveFeedback.action === 'saved'
                ? 'border-verified/40 bg-verified-surface text-primary'
                : saveFeedback.action === 'error'
                  ? 'border-primary/40 bg-canvas text-primary'
                  : 'border-hairline bg-canvas text-ink'
            }`}
          >
            <span>{saveFeedback.message}</span>
            {saveFeedback.action === 'saved' && (
              <a
                href="/saved"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/saved');
                }}
                className="font-semibold text-primary underline underline-offset-4 whitespace-nowrap py-1"
              >
                Open Saved page
              </a>
            )}
          </div>
        )}

        {opportunity.labels.isExpired && (
          <p
            role="note"
            className="rounded-[var(--radius-control)] border border-hairline bg-canvas px-4 py-3 text-sm font-semibold text-primary"
          >
            This opportunity has expired. Its application deadline has passed, though
            these details remain available for reference.
          </p>
        )}

        {isNotOpenYet && (
          <p
            role="note"
            className="rounded-[var(--radius-control)] border border-primary/35 bg-surface-white px-4 py-3 text-sm font-semibold text-ink"
          >
            Applications are not open yet. They open on {opensDateOnly}
            {opportunity.deadline_timezone
              ? ` (${opportunity.deadline_timezone})`
              : ''}
            . The official link remains available above so you can review the
            published details ahead of time.
          </p>
        )}

        <p className="text-sm leading-relaxed text-ink-muted">
          Applications are handled strictly on the publishing organisation’s own
          website. OpportunityForUs does not collect applications or guarantee
          selection.
        </p>
      </header>

      {/* Report Form (Expandable) */}
      {reportOpen && (
        <section
          aria-labelledby="report-heading"
          className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-4"
        >
          <h2 id="report-heading" className="text-lg font-semibold text-primary">
            Report this listing
          </h2>
          <p className="text-sm text-ink-muted">
            Tell us if this listing is expired, inaccurate, duplicated, has a
            broken link, or looks suspicious.
          </p>

          <form onSubmit={handleReportSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="report-reason"
                className="block text-xs font-semibold text-primary"
              >
                Reason
              </label>
              <select
                id="report-reason"
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="min-h-11 w-full max-w-md rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 py-2 text-sm text-ink"
              >
                <option value="inaccurate">Inaccurate or misleading information</option>
                <option value="expired">Deadline has passed / closed</option>
                <option value="suspicious">Suspicious or potentially unsafe</option>
                <option value="broken_link">Official link does not work</option>
                <option value="duplicate">Duplicate listing</option>
                <option value="other">Other issue</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="report-details"
                className="block text-xs font-semibold text-primary"
              >
                Details (optional)
              </label>
              <textarea
                id="report-details"
                rows={3}
                maxLength={1000}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Share any helpful context for reviewers..."
                className="w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white p-3 text-sm text-ink placeholder:text-ink-muted"
              />
            </div>

            <TurnstileWidget
              resetKey={reportTurnstileResetKey}
              onTokenChange={setReportTurnstileToken}
              onEnabledChange={setReportTurnstileEnabled}
            />

            {reportError && (
              <p
                role="alert"
                className="rounded-[var(--radius-control)] border border-red-300 bg-red-50 px-3 py-2 text-sm font-medium text-red-900"
              >
                {reportError}
              </p>
            )}
            {reportResult && (
              <p
                role="status"
                className="rounded-[var(--radius-control)] border border-verified/35 bg-verified-surface px-3 py-2 text-sm font-medium text-primary"
              >
                {reportResult}
              </p>
            )}

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={reportSubmitting}
                className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] bg-primary px-5 py-2 text-sm font-semibold text-surface-white hover:bg-primary-hover disabled:opacity-50 cursor-pointer"
              >
                {reportSubmitting ? 'Submitting...' : 'Submit report'}
              </button>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-surface-white px-4 py-2 text-sm font-semibold text-ink cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Two-Column Detail Content */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-8 space-y-6">
          <section className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 sm:p-7 space-y-3">
            <h2 className="text-xl font-semibold text-primary sm:text-2xl">
              About this opportunity
            </h2>
            <FormattedText
              text={opportunity.description}
              className="text-base sm:text-[17px] leading-relaxed"
            />
          </section>

          <section className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 sm:p-7 space-y-5">
            <h2 className="text-xl font-semibold text-primary sm:text-2xl">
              Who can apply &amp; eligibility
            </h2>
            <div className="space-y-5 text-base sm:text-[17px] leading-relaxed text-ink">
              <div>
                <h3 className="font-sans text-sm font-bold uppercase tracking-wide text-primary/80">
                  Who can apply
                </h3>
                <FormattedText
                  text={opportunity.who_can_apply}
                  className="mt-2 text-base sm:text-[17px] leading-relaxed"
                />
              </div>
              <div className="border-t border-hairline pt-4">
                <h3 className="font-sans text-sm font-bold uppercase tracking-wide text-primary/80">
                  Eligibility requirements
                </h3>
                <FormattedText
                  text={opportunity.eligibility_text}
                  className="mt-2 text-base sm:text-[17px] leading-relaxed"
                />
              </div>
              <div className="border-t border-hairline pt-4">
                <h3 className="font-sans text-sm font-bold uppercase tracking-wide text-primary/80">
                  Required documents
                </h3>
                <FormattedText
                  text={opportunity.required_documents}
                  emptyFallback="Not specified by the publisher."
                  className="mt-2 text-base sm:text-[17px] leading-relaxed"
                />
              </div>
            </div>
          </section>

          <section className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 sm:p-7 space-y-5">
            <h2 className="text-xl font-semibold text-primary sm:text-2xl">
              Benefits, funding &amp; how to apply
            </h2>
            <div className="space-y-5 text-base sm:text-[17px] leading-relaxed text-ink">
              <div>
                <h3 className="font-sans text-sm font-bold uppercase tracking-wide text-primary/80">
                  Benefits
                </h3>
                <FormattedText
                  text={opportunity.benefits_text}
                  emptyFallback="See the official listing for full benefit details."
                  className="mt-2 text-base sm:text-[17px] leading-relaxed"
                />
              </div>
              <div className="border-t border-hairline pt-4">
                <h3 className="font-sans text-sm font-bold uppercase tracking-wide text-primary/80">
                  Funding or reward
                </h3>
                <p className="mt-1.5 font-semibold text-primary">
                  {formatFundingText(opportunity)}
                </p>
              </div>
              <div className="border-t border-hairline pt-4 space-y-3">
                <h3 className="font-sans text-sm font-bold uppercase tracking-wide text-primary/80">
                  Application instructions
                </h3>
                <FormattedText
                  text={opportunity.application_instructions}
                  emptyFallback="Review the eligibility details and required documents above, then use the “Apply on the official site” button to submit your application directly with the publisher."
                  className="text-base sm:text-[17px] leading-relaxed"
                />
                <div className="flex flex-wrap gap-3 pt-2 text-sm">
                  <a
                    href={opportunity.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-4 py-2 font-semibold text-primary hover:border-primary/40 underline underline-offset-4"
                  >
                    <span>View original source</span>
                    <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </a>
                  <a
                    href={opportunity.apply_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-4 py-2 font-semibold text-primary hover:border-primary/40 underline underline-offset-4"
                  >
                    <span>Official application link</span>
                    <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Key Facts Sidebar */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="font-sans text-lg font-semibold text-primary">
                Key details
              </h2>
              {opensText && (
                <p className="text-sm font-semibold text-primary">
                  {formatOpeningAndDeadlineSummary(opportunity)}
                </p>
              )}
            </div>
            <dl className="space-y-3.5 text-base">
              {opensText && (
                <div className="border-b border-hairline pb-3">
                  <dt className="text-sm font-semibold text-ink-muted">
                    Applications open
                  </dt>
                  <dd className="mt-1 font-medium text-ink">{opensText}</dd>
                </div>
              )}
              <div className="border-b border-hairline pb-3">
                <dt className="text-sm font-semibold text-ink-muted">Deadline</dt>
                <dd className="mt-1 font-medium text-ink">
                  {formatDeadlineText(opportunity)}
                </dd>
              </div>
              <div className="border-b border-hairline pb-3">
                <dt className="text-sm font-semibold text-ink-muted">Duration</dt>
                <dd className="mt-1 text-ink">
                  {opportunity.duration_text || 'Not specified by the publisher'}
                </dd>
              </div>
              <div className="border-b border-hairline pb-3">
                <dt className="text-sm font-semibold text-ink-muted">Format</dt>
                <dd className="mt-1 text-ink">
                  {formatFormatLabel(opportunity.format)}
                </dd>
              </div>
              <div className="border-b border-hairline pb-3">
                <dt className="text-sm font-semibold text-ink-muted">
                  Location &amp; eligible countries
                </dt>
                <dd className="mt-1 text-ink">
                  {formatLocationOrCountries(opportunity)}
                  {!opportunity.is_worldwide &&
                  opportunity.eligible_countries.length > 0
                    ? ` (${opportunity.eligible_countries.join(', ')})`
                    : ''}
                </dd>
              </div>
              <div className="border-b border-hairline pb-3">
                <dt className="text-sm font-semibold text-ink-muted">
                  Last updated
                </dt>
                <dd className="mt-1 text-ink">
                  {formatShortDate(opportunity.updated_at)}
                </dd>
              </div>
              <div>
                <dt className="text-sm font-semibold text-ink-muted">
                  Last checked
                </dt>
                <dd className="mt-1 text-ink">
                  {formatShortDate(opportunity.last_checked_at)}
                </dd>
              </div>
            </dl>
          </div>

          {/* Publisher & Verification Status */}
          <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-4">
            <h2 className="font-sans text-lg font-semibold text-primary">
              Publisher &amp; review status
            </h2>

            {opportunity.organisation && (
              <div className="space-y-2.5 text-base">
                <p className="font-semibold text-primary">
                  {opportunity.organisation.name}
                </p>
                {opportunity.organisation.description && (
                  <p className="text-sm sm:text-base text-ink-muted leading-relaxed">
                    {opportunity.organisation.description}
                  </p>
                )}
                {opportunity.organisation.contact_email && (
                  <p className="text-sm text-ink-muted break-all">
                    Contact: {opportunity.organisation.contact_email}
                  </p>
                )}
                {opportunity.organisation.website && (
                  <p className="text-sm text-ink-muted break-all">
                    Website:{' '}
                    <a
                      href={opportunity.organisation.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block py-1 text-primary underline underline-offset-4"
                    >
                      {opportunity.organisation.website}
                    </a>
                  </p>
                )}
              </div>
            )}

            <div className="border-t border-hairline pt-3 text-sm leading-relaxed text-ink-muted space-y-1.5">
              {opportunity.is_verified ? (
                <p className="flex items-start gap-2 font-medium text-primary">
                  <ShieldCheck
                    className="mt-0.5 h-4 w-4 shrink-0 text-verified"
                    aria-hidden="true"
                  />
                  <span>
                    Verified after admin source review
                    {opportunity.verified_at
                      ? ` on ${formatShortDate(opportunity.verified_at)}`
                      : ''}
                    . Verification means a real review and is not a guarantee.
                  </span>
                </p>
              ) : (
                <p>
                  <strong>Not yet verified:</strong> This listing is published
                  from an external source and has not yet completed admin
                  evidence verification. Always confirm details on the official
                  site.
                </p>
              )}
            </div>
          </div>
        </aside>
      </div>
      </div>
    </div>
  );
}
