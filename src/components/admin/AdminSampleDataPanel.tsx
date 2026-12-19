import { useState } from 'react';
import { AlertTriangle, Archive, Trash2 } from 'lucide-react';
import { SampleDataStatus } from '../../types/admin';
import { adminFetch } from '../../lib/adminClient';

interface AdminSampleDataPanelProps {
  accessToken: string;
  status: SampleDataStatus | null;
  loading: boolean;
  onUpdated: (message: string) => void;
}

export function AdminSampleDataPanel({
  accessToken,
  status,
  loading,
  onUpdated,
}: AdminSampleDataPanelProps) {
  const [confirmMode, setConfirmMode] = useState<'hide' | 'delete' | null>(null);
  const [confirmInput, setConfirmInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const requiredPhrase = confirmMode === 'delete' ? 'DELETE SAMPLE' : 'HIDE SAMPLE';

  const handleConfirm = async () => {
    if (!confirmMode) return;
    setErrorMsg(null);
    if (confirmInput.trim() !== requiredPhrase) {
      setErrorMsg(`Please type ${requiredPhrase} exactly to confirm.`);
      return;
    }

    setBusy(true);
    const endpoint =
      confirmMode === 'delete'
        ? '/api/admin/sample-data/delete'
        : '/api/admin/sample-data/hide';

    const res = await adminFetch<{ affectedCount: number }>(endpoint, accessToken, {
      method: 'POST',
      body: { confirmText: confirmInput.trim() },
    });
    setBusy(false);

    if (!res.ok) {
      setErrorMsg(res.error || 'Could not update sample listings right now.');
      return;
    }

    const count = res.data?.affectedCount ?? 0;
    const actionText =
      confirmMode === 'delete'
        ? `Permanently deleted ${count} sample ${count === 1 ? 'listing' : 'listings'}.`
        : `Hid (archived) ${count} sample ${count === 1 ? 'listing' : 'listings'}.`;

    setConfirmMode(null);
    setConfirmInput('');
    onUpdated(actionText);
  };

  if (loading || !status) {
    return (
      <div role="status" className="space-y-3">
        <span className="sr-only">Loading sample data summary...</span>
        <div className="ofu-skeleton h-32 w-full rounded-[var(--radius-card)]" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-primary">
              Sample listings control
            </h2>
            <p className="text-sm leading-relaxed text-ink-muted">
              Only listings marked <code className="font-semibold text-primary">is_sample</code> are affected. Real opportunities you publish are never touched by these buttons.
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-[var(--radius-control)] border border-hairline bg-canvas p-4">
            <p className="text-xs font-medium text-ink-muted">Total sample listings</p>
            <p className="mt-1 text-2xl font-semibold text-primary tabular-nums">
              {status.totalSample}
            </p>
          </div>
          <div className="rounded-[var(--radius-control)] border border-hairline bg-canvas p-4">
            <p className="text-xs font-medium text-ink-muted">Currently visible</p>
            <p className="mt-1 text-2xl font-semibold text-primary tabular-nums">
              {status.publishedSample}
            </p>
          </div>
          <div className="rounded-[var(--radius-control)] border border-hairline bg-canvas p-4">
            <p className="text-xs font-medium text-ink-muted">Already hidden</p>
            <p className="mt-1 text-2xl font-semibold text-primary tabular-nums">
              {status.archivedSample}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <button
            type="button"
            disabled={status.totalSample === 0 || status.publishedSample === 0}
            onClick={() => {
              setErrorMsg(null);
              setConfirmInput('');
              setConfirmMode('hide');
            }}
            className="ofu-btn-interactive inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-primary px-4 text-sm font-semibold text-surface-white hover:bg-primary-hover disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
          >
            <Archive className="h-4 w-4" aria-hidden="true" />
            <span>Hide all SAMPLE listings</span>
          </button>

          <button
            type="button"
            disabled={status.totalSample === 0}
            onClick={() => {
              setErrorMsg(null);
              setConfirmInput('');
              setConfirmMode('delete');
            }}
            className="ofu-btn-interactive inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] border border-red-300 bg-surface-white px-4 text-sm font-semibold text-red-900 hover:bg-red-50 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Delete all SAMPLE listings</span>
          </button>
        </div>
      </div>

      {confirmMode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm sample listings action"
          className="ofu-fade-in rounded-[var(--radius-card)] border border-red-300 bg-red-50 p-5 sm:p-6 space-y-4"
        >
          <div className="space-y-1">
            <h3 className="text-lg font-semibold text-red-950">
              {confirmMode === 'delete'
                ? 'Permanently delete all SAMPLE listings?'
                : 'Hide all SAMPLE listings from the public directory?'}
            </h3>
            <p className="text-sm leading-relaxed text-red-900">
              {confirmMode === 'delete'
                ? `This will permanently delete all ${status.totalSample} ${status.totalSample === 1 ? 'listing' : 'listings'} marked SAMPLE and cannot be undone.`
                : `This will archive all visible SAMPLE listings so visitors no longer see them. You can republish them later if needed.`}
            </p>
          </div>

          {errorMsg && (
            <p role="alert" className="text-sm font-medium text-red-950">
              {errorMsg}
            </p>
          )}

          <div className="space-y-1.5">
            <label htmlFor="sample-confirm-input" className="block text-xs font-semibold text-red-950">
              Type <strong>{requiredPhrase}</strong> to confirm:
            </label>
            <input
              id="sample-confirm-input"
              value={confirmInput}
              onChange={(e) => setConfirmInput(e.target.value)}
              placeholder={requiredPhrase}
              className="min-h-11 w-full max-w-xs rounded-[var(--radius-control)] border border-red-300 bg-surface-white px-3 text-sm text-ink"
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy || confirmInput.trim() !== requiredPhrase}
              onClick={() => void handleConfirm()}
              className="ofu-btn-interactive min-h-11 rounded-[var(--radius-control)] bg-red-800 px-5 text-sm font-semibold text-white hover:bg-red-900 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
            >
              {busy
                ? 'Working...'
                : confirmMode === 'delete'
                  ? 'Confirm permanent delete'
                  : 'Confirm hide all'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setConfirmMode(null);
                setConfirmInput('');
                setErrorMsg(null);
              }}
              className="ofu-btn-interactive min-h-11 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-4 text-sm font-semibold text-primary cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
