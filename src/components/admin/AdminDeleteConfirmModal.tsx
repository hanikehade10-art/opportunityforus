import { useEffect, useState } from 'react';
import { AlertTriangle, Archive, Trash2, X } from 'lucide-react';

interface AdminDeleteConfirmModalProps {
  open: boolean;
  mode: 'single-listing' | 'bulk-listings' | 'organisation';
  titles: string[];
  busy: boolean;
  errorMsg: string | null;
  onCancel: () => void;
  onConfirmDelete: (reason: string) => void;
  onArchiveInstead?: () => void;
}

export function AdminDeleteConfirmModal({
  open,
  mode,
  titles,
  busy,
  errorMsg,
  onCancel,
  onConfirmDelete,
  onArchiveInstead,
}: AdminDeleteConfirmModalProps) {
  const [confirmText, setConfirmText] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (open) {
      setConfirmText('');
      setReason('');
    }
  }, [open, mode, titles.length]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  const count = titles.length;
  const isOrg = mode === 'organisation';
  const isBulk = mode === 'bulk-listings';
  const heading = isOrg
    ? `Delete organisation “${titles[0] ?? ''}”?`
    : isBulk
      ? `Delete ${count} ${count === 1 ? 'listing' : 'listings'}?`
      : `Delete “${titles[0] ?? ''}”?`;

  const actionLabel = isOrg
    ? 'Delete organisation'
    : isBulk
      ? `Delete ${count} ${count === 1 ? 'listing' : 'listings'}`
      : 'Delete permanently';

  const confirmed = confirmText.trim() === 'DELETE';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-delete-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F44]/60 p-4"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        className="w-full max-w-lg rounded-[var(--radius-card)] border border-red-300 bg-white p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
            <h2
              id="admin-delete-dialog-title"
              className="font-display text-xl font-bold text-red-950 leading-snug"
            >
              {heading}
            </h2>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-canvas text-ink hover:text-primary disabled:opacity-50 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="rounded-[var(--radius-control)] border border-red-200 bg-red-50 p-4 text-sm leading-relaxed text-red-950 space-y-2">
          {isOrg ? (
            <p>
              This permanently removes the organisation record and{' '}
              <strong>cannot be undone</strong>. Organisations that still have
              listings cannot be deleted.
            </p>
          ) : (
            <>
              <p>
                This permanently deletes{' '}
                {isBulk ? (
                  <strong>
                    {count} {count === 1 ? 'listing' : 'listings'}
                  </strong>
                ) : (
                  <strong>“{titles[0] ?? ''}”</strong>
                )}{' '}
                and <strong>cannot be undone</strong>. It will also remove{' '}
                {isBulk ? 'these listings' : 'this listing'} from people’s saved
                lists. Reports about {isBulk ? 'them' : 'it'} will be kept and
                marked “listing deleted”.
              </p>
              {isBulk && count > 0 && (
                <ul className="max-h-32 list-disc overflow-y-auto pl-5 text-xs space-y-1 text-red-900">
                  {titles.map((t, i) => (
                    <li key={`${t}-${i}`}>{t}</li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>

        {!isOrg && onArchiveInstead && (
          <div className="flex flex-col gap-3 rounded-[var(--radius-control)] border border-hairline bg-canvas p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-relaxed text-ink">
              <strong className="text-primary">Safer choice:</strong> Archive{' '}
              {isBulk ? 'these listings' : 'this listing'} instead to hide{' '}
              {isBulk ? 'them' : 'it'} from visitors while keeping everything
              recoverable.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={onArchiveInstead}
              className="ofu-btn-interactive inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-[var(--radius-control)] border border-primary/30 bg-white px-3 text-xs font-semibold text-primary hover:bg-surface-muted disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isBulk ? 'Archive instead' : 'Archive instead'}</span>
            </button>
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="admin-delete-reason"
            className="block text-xs font-semibold text-primary"
          >
            Reason (optional — saved in the moderation log)
          </label>
          <input
            id="admin-delete-reason"
            type="text"
            maxLength={400}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={
              isOrg
                ? 'e.g. Duplicate organisation entry'
                : 'e.g. Duplicate draft or removed at organiser request'
            }
            className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 text-sm text-ink"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="admin-delete-confirm-input"
            className="block text-xs font-semibold text-red-950"
          >
            Type <strong>DELETE</strong> to confirm:
          </label>
          <input
            id="admin-delete-confirm-input"
            type="text"
            autoComplete="off"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder="DELETE"
            className="min-h-11 w-full rounded-[var(--radius-control)] border border-red-300 bg-surface-white px-3.5 text-sm text-ink"
          />
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-[var(--radius-control)] border border-red-300 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-950"
          >
            {errorMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-hairline">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="ofu-btn-interactive inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-surface-white px-4 text-sm font-semibold text-primary hover:border-primary/40 disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy || !confirmed}
            onClick={() => onConfirmDelete(reason.trim())}
            className="ofu-btn-interactive inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-red-800 px-5 text-sm font-semibold text-white hover:bg-red-900 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>{busy ? 'Deleting...' : actionLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
