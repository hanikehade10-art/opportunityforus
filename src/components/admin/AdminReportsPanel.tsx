import { useState } from 'react';
import { ExternalLink, Flag } from 'lucide-react';
import {
  AdminReportRow,
  REPORT_STATUS_LABELS,
  REPORT_STATUS_OPTIONS,
  ReportStatus,
} from '../../types/admin';
import { formatShortDate } from '../../types/opportunity';
import { adminFetch } from '../../lib/adminClient';

interface AdminReportsPanelProps {
  accessToken: string;
  reports: AdminReportRow[];
  loading: boolean;
  onNavigate: (path: string) => void;
  onUpdated: (message: string) => void;
}

export function AdminReportsPanel({
  accessToken,
  reports,
  loading,
  onNavigate,
  onUpdated,
}: AdminReportsPanelProps) {
  const [filter, setFilter] = useState<'all' | ReportStatus>('all');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const visible =
    filter === 'all' ? reports : reports.filter((r) => r.status === filter);

  const handleAction = async (report: AdminReportRow, nextStatus: ReportStatus) => {
    setErrorMsg(null);
    setBusyId(report.id);
    const note = (notes[report.id] ?? report.outcome ?? '').trim();

    const res = await adminFetch<{ report: { id: string } }>(
      `/api/admin/reports/${report.id}`,
      accessToken,
      {
        method: 'PATCH',
        body: { status: nextStatus, note },
      }
    );
    setBusyId(null);

    if (!res.ok) {
      setErrorMsg(res.error || 'Could not update this report.');
      return;
    }

    onUpdated(`Report marked as ${REPORT_STATUS_LABELS[nextStatus]}.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`ofu-btn-interactive min-h-10 rounded-[var(--radius-control)] border px-3.5 text-xs font-semibold cursor-pointer ${
            filter === 'all'
              ? 'border-primary bg-primary text-surface-white'
              : 'border-hairline bg-card text-primary hover:bg-surface-white'
          }`}
        >
          All ({reports.length})
        </button>
        {REPORT_STATUS_OPTIONS.map((opt) => {
          const count = reports.filter((r) => r.status === opt.value).length;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setFilter(opt.value)}
              className={`ofu-btn-interactive min-h-10 rounded-[var(--radius-control)] border px-3.5 text-xs font-semibold cursor-pointer ${
                filter === opt.value
                  ? 'border-primary bg-primary text-surface-white'
                  : 'border-hairline bg-card text-primary hover:bg-surface-white'
              }`}
            >
              {opt.label} ({count})
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-[var(--radius-control)] border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div role="status" className="space-y-3">
          <span className="sr-only">Loading reports...</span>
          <div className="ofu-skeleton h-28 w-full rounded-[var(--radius-card)]" />
          <div className="ofu-skeleton h-28 w-full rounded-[var(--radius-card)]" />
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 text-sm text-ink-muted">
          No reports in this view.
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((rep) => (
            <article
              key={rep.id}
              className="ofu-card-enter rounded-[var(--radius-card)] border border-hairline bg-card p-5 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Flag className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                    <span className="text-sm font-semibold text-primary capitalize">
                      {rep.reason.replace(/_/g, ' ')}
                    </span>
                    <span className="rounded-[var(--radius-control)] border border-hairline bg-canvas px-2 py-0.5 text-xs font-semibold text-primary">
                      {REPORT_STATUS_LABELS[rep.status]}
                    </span>
                    {rep.listing_deleted && (
                      <span className="rounded-[var(--radius-control)] border border-red-300 bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-900">
                        Listing deleted
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-ink-muted">
                    Reported {formatShortDate(rep.created_at)}
                    {rep.deleted_opportunity_title || rep.opportunity_title
                      ? ` · ${rep.deleted_opportunity_title || rep.opportunity_title}`
                      : rep.listing_deleted
                        ? ' · Deleted listing'
                        : ''}
                  </p>
                </div>

                {rep.opportunity_slug && !rep.listing_deleted && (
                  <button
                    type="button"
                    onClick={() => onNavigate(`/opportunities/${rep.opportunity_slug}`)}
                    className="ofu-btn-interactive inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 text-xs font-semibold text-primary hover:border-primary/40 cursor-pointer"
                  >
                    <span>View listing</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              {rep.details && (
                <p className="rounded-[var(--radius-control)] border border-hairline bg-canvas px-3.5 py-2.5 text-sm leading-relaxed text-ink">
                  {rep.details}
                </p>
              )}

              <div className="space-y-2">
                <label
                  htmlFor={`report-note-${rep.id}`}
                  className="block text-xs font-semibold text-primary"
                >
                  Staff note / outcome
                </label>
                <input
                  id={`report-note-${rep.id}`}
                  value={notes[rep.id] ?? rep.outcome ?? ''}
                  onChange={(e) =>
                    setNotes((prev) => ({ ...prev, [rep.id]: e.target.value }))
                  }
                  placeholder="Record what you checked or the action taken..."
                  className="min-h-10 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 text-sm text-ink"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busyId === rep.id}
                  onClick={() => void handleAction(rep, 'reviewing')}
                  className="ofu-btn-interactive min-h-10 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 text-xs font-semibold text-primary hover:border-primary/40 disabled:opacity-60 cursor-pointer"
                >
                  Mark reviewed
                </button>
                <button
                  type="button"
                  disabled={busyId === rep.id}
                  onClick={() => void handleAction(rep, 'resolved')}
                  className="ofu-btn-interactive min-h-10 rounded-[var(--radius-control)] bg-primary px-3.5 text-xs font-semibold text-surface-white hover:bg-primary-hover disabled:opacity-60 cursor-pointer"
                >
                  Mark acted on
                </button>
                <button
                  type="button"
                  disabled={busyId === rep.id}
                  onClick={() => void handleAction(rep, 'dismissed')}
                  className="ofu-btn-interactive min-h-10 rounded-[var(--radius-control)] border border-hairline bg-canvas px-3.5 text-xs font-semibold text-ink-muted hover:text-primary disabled:opacity-60 cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
