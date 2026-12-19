import { useState } from 'react';
import { Building2, Trash2 } from 'lucide-react';
import { AdminOrganisation, StaffRole } from '../../types/admin';
import { adminFetch } from '../../lib/adminClient';
import { AdminDeleteConfirmModal } from './AdminDeleteConfirmModal';

interface AdminOrganisationsPanelProps {
  role: StaffRole;
  accessToken: string;
  organisations: AdminOrganisation[];
  loading: boolean;
  onUpdated: (message: string) => void;
}

export function AdminOrganisationsPanel({
  role,
  accessToken,
  organisations,
  loading,
  onUpdated,
}: AdminOrganisationsPanelProps) {
  const isAdmin = role === 'admin';
  const [target, setTarget] = useState<AdminOrganisation | null>(null);
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [panelError, setPanelError] = useState<string | null>(null);

  const handleConfirmDelete = async (reason: string) => {
    if (!target) return;
    setBusy(true);
    setModalError(null);
    const res = await adminFetch<{ ok: true }>(
      `/api/admin/organisations/${target.id}`,
      accessToken,
      {
        method: 'DELETE',
        body: { confirmText: 'DELETE', reason },
      }
    );
    setBusy(false);
    if (!res.ok) {
      setModalError(res.error || 'Could not delete this organisation.');
      return;
    }
    const deletedName = target.name;
    setTarget(null);
    onUpdated(`Deleted organisation “${deletedName}”.`);
  };

  if (loading) {
    return (
      <div role="status" className="space-y-3">
        <span className="sr-only">Loading organisations...</span>
        <div className="ofu-skeleton h-20 w-full rounded-[var(--radius-card)]" />
        <div className="ofu-skeleton h-20 w-full rounded-[var(--radius-card)]" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-primary">
          <Building2 className="h-5 w-5 shrink-0" aria-hidden="true" />
          <h2 className="text-xl font-semibold">Organisations</h2>
        </div>
        <p className="text-sm text-ink-muted">
          {isAdmin
            ? 'Administrators can permanently delete an organisation only when it has no listings.'
            : 'Only administrators can permanently delete organisations.'}
        </p>
      </div>

      {panelError && (
        <div
          role="alert"
          className="rounded-[var(--radius-control)] border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          {panelError}
        </div>
      )}

      {organisations.length === 0 ? (
        <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 text-sm text-ink-muted">
          No organisations have been added yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {organisations.map((org) => {
            const count = org.listing_count ?? 0;
            return (
              <article
                key={org.id}
                className="rounded-[var(--radius-card)] border border-hairline bg-card p-4 sm:p-5 flex flex-wrap items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-sans text-base font-semibold text-primary">
                      {org.name}
                    </h3>
                    <span className="rounded-[var(--radius-control)] border border-hairline bg-canvas px-2 py-0.5 text-xs font-semibold text-primary tabular-nums">
                      {count} {count === 1 ? 'listing' : 'listings'}
                    </span>
                    {org.is_sample && (
                      <span className="rounded-[var(--radius-control)] border border-hairline bg-surface-white px-2 py-0.5 text-xs font-bold text-ink">
                        SAMPLE
                      </span>
                    )}
                  </div>
                  {org.description && (
                    <p className="text-sm text-ink-muted leading-relaxed">
                      {org.description}
                    </p>
                  )}
                  <p className="text-xs text-ink-muted break-all">
                    {[org.country, org.contact_email, org.website]
                      .filter(Boolean)
                      .join(' · ') || 'No extra contact details recorded'}
                  </p>
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setPanelError(null);
                      if (count > 0) {
                        setPanelError(
                          `Cannot delete “${org.name}” because it still has ${count} ${count === 1 ? 'listing' : 'listings'}. Delete or reassign ${count === 1 ? 'that listing' : 'those listings'} first.`
                        );
                        return;
                      }
                      setModalError(null);
                      setTarget(org);
                    }}
                    className={`ofu-btn-interactive inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-[var(--radius-control)] border px-3 text-xs font-semibold cursor-pointer ${
                      count > 0
                        ? 'border-hairline bg-canvas text-ink-muted hover:text-primary'
                        : 'border-red-300 bg-surface-white text-red-900 hover:bg-red-50'
                    }`}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}

      <AdminDeleteConfirmModal
        open={Boolean(target)}
        mode="organisation"
        titles={target ? [target.name] : []}
        busy={busy}
        errorMsg={modalError}
        onCancel={() => {
          if (!busy) {
            setTarget(null);
            setModalError(null);
          }
        }}
        onConfirmDelete={(reason) => void handleConfirmDelete(reason)}
      />
    </div>
  );
}
