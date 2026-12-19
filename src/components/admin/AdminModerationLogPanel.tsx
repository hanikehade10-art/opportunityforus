import { History } from 'lucide-react';
import { AdminModerationLogRow } from '../../types/admin';

interface AdminModerationLogPanelProps {
  logs: AdminModerationLogRow[];
  loading: boolean;
}

function formatActionLabel(action: string): string {
  return action.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
}

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function AdminModerationLogPanel({
  logs,
  loading,
}: AdminModerationLogPanelProps) {
  if (loading) {
    return (
      <div role="status" className="space-y-3">
        <span className="sr-only">Loading moderation log...</span>
        <div className="ofu-skeleton h-16 w-full rounded-[var(--radius-card)]" />
        <div className="ofu-skeleton h-16 w-full rounded-[var(--radius-card)]" />
        <div className="ofu-skeleton h-16 w-full rounded-[var(--radius-card)]" />
      </div>
    );
  }

  if (logs.length === 0) {
    return (
      <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 text-sm text-ink-muted">
        No moderation actions have been recorded yet.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-primary">
        <History className="h-5 w-5 shrink-0" aria-hidden="true" />
        <h2 className="text-xl font-semibold">Moderation log</h2>
      </div>
      <p className="text-sm text-ink-muted">
        Permanent record of who changed what, when, why, and any recorded verification evidence reference.
      </p>

      <div className="space-y-2.5 pt-1">
        {logs.map((entry) => (
          <article
            key={entry.id}
            className="rounded-[var(--radius-card)] border border-hairline bg-card p-4 space-y-1.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-[var(--radius-control)] border border-primary/25 bg-canvas px-2 py-0.5 text-xs font-semibold text-primary">
                  {formatActionLabel(entry.action)}
                </span>
                <span className="text-xs font-medium text-ink-muted capitalize">
                  {entry.target_type.replace(/_/g, ' ')}
                </span>
              </div>
              <time className="text-xs text-ink-muted tabular-nums">
                {formatTimestamp(entry.created_at)}
              </time>
            </div>
            <p className="text-sm text-ink">
              <strong className="font-semibold text-primary">
                {entry.actor_name}
              </strong>
              {entry.actor_email && entry.actor_email !== entry.actor_name
                ? ` (${entry.actor_email})`
                : ''}
              {entry.reason ? ` — ${entry.reason}` : ''}
            </p>
            {entry.metadata &&
              (typeof entry.metadata.title === 'string' ||
                typeof entry.metadata.organisation === 'string' ||
                typeof entry.metadata.slug === 'string' ||
                typeof entry.metadata.status === 'string') && (
                <dl className="flex flex-wrap gap-x-4 gap-y-1 rounded-[var(--radius-control)] border border-hairline bg-canvas px-3 py-2 text-xs text-ink-muted">
                  {typeof entry.metadata.title === 'string' && (
                    <div>
                      <dt className="inline font-semibold text-primary">Title: </dt>
                      <dd className="inline">{entry.metadata.title}</dd>
                    </div>
                  )}
                  {typeof entry.metadata.slug === 'string' && (
                    <div>
                      <dt className="inline font-semibold text-primary">Slug: </dt>
                      <dd className="inline">{entry.metadata.slug}</dd>
                    </div>
                  )}
                  {typeof entry.metadata.organisation === 'string' && (
                    <div>
                      <dt className="inline font-semibold text-primary">Organisation: </dt>
                      <dd className="inline">{entry.metadata.organisation}</dd>
                    </div>
                  )}
                  {typeof entry.metadata.status === 'string' && (
                    <div>
                      <dt className="inline font-semibold text-primary">Status: </dt>
                      <dd className="inline capitalize">
                        {entry.metadata.status.replace(/_/g, ' ')}
                      </dd>
                    </div>
                  )}
                </dl>
              )}
            {entry.evidence_reference && (
              <p className="text-xs text-ink-muted break-all">
                Evidence ref: {entry.evidence_reference}
              </p>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
