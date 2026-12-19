import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Flag,
  History,
  Layers,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { ProtectedRouteGate } from '../components/ProtectedRouteGate';
import { AdminListingForm } from '../components/admin/AdminListingForm';
import { AdminReportsPanel } from '../components/admin/AdminReportsPanel';
import { AdminTaxonomyPanel } from '../components/admin/AdminTaxonomyPanel';
import { AdminModerationLogPanel } from '../components/admin/AdminModerationLogPanel';
import { AdminSampleDataPanel } from '../components/admin/AdminSampleDataPanel';
import { useAuth } from '../context/AuthContext';
import { adminFetch } from '../lib/adminClient';
import {
  AdminCategory,
  AdminModerationLogRow,
  AdminOpportunityRow,
  AdminOrganisation,
  AdminOverviewResponse,
  AdminReportRow,
  AdminTag,
  OPPORTUNITY_STATUS_OPTIONS,
  SampleDataStatus,
} from '../types/admin';
import { formatShortDate, OpportunityStatus } from '../types/opportunity';

interface AdminPageProps {
  hasPreviousPage: boolean;
  onBack: () => void;
  onNavigate: (path: string) => void;
}

type AdminTab = 'listings' | 'reports' | 'taxonomy' | 'log' | 'sample';

function formatStatusBadge(status: OpportunityStatus): string {
  switch (status) {
    case 'under_review':
      return 'Under review';
    default:
      return status.charAt(0).toUpperCase() + status.slice(1);
  }
}

export function AdminPage({
  hasPreviousPage,
  onBack,
  onNavigate,
}: AdminPageProps) {
  const { session, role, isVerified } = useAuth();
  const accessToken = session?.access_token ?? '';
  const isStaff = isVerified && (role === 'admin' || role === 'moderator');
  const isAdmin = isVerified && role === 'admin';

  const [tab, setTab] = useState<AdminTab>('listings');
  const [notice, setNotice] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);

  // Listings state
  const [listings, setListings] = useState<AdminOpportunityRow[]>([]);
  const [listingsLoading, setListingsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [editingItem, setEditingItem] = useState<AdminOpportunityRow | null>(null);
  const [creatingNew, setCreatingNew] = useState(false);
  const [quickBusyId, setQuickBusyId] = useState<string | null>(null);

  // Taxonomy & organisations
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [tags, setTags] = useState<AdminTag[]>([]);
  const [organisations, setOrganisations] = useState<AdminOrganisation[]>([]);
  const [taxonomyLoading, setTaxonomyLoading] = useState(false);

  // Reports
  const [reports, setReports] = useState<AdminReportRow[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);

  // Admin-only moderation log & sample data status
  const [logs, setLogs] = useState<AdminModerationLogRow[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [sampleStatus, setSampleStatus] = useState<SampleDataStatus | null>(null);
  const [sampleLoading, setSampleLoading] = useState(false);

  // Ensure permanent noindex meta while /admin is mounted
  useEffect(() => {
    let meta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'robots';
      document.head.appendChild(meta);
    }
    meta.content = 'noindex, nofollow';
  }, []);

  const flashNotice = useCallback((message: string) => {
    setNotice(message);
    window.setTimeout(() => {
      setNotice((prev) => (prev === message ? null : prev));
    }, 5000);
  }, []);

  const loadOverview = useCallback(async () => {
    if (!accessToken) return;
    setOverviewLoading(true);
    setPageError(null);
    const res = await adminFetch<AdminOverviewResponse>(
      '/api/admin/overview',
      accessToken
    );
    setOverviewLoading(false);
    if (!res.ok || !res.data) {
      if (res.status !== 403) {
        setPageError(res.error || 'Unable to load the admin workspace right now.');
      }
      setOverview(null);
      return;
    }
    setOverview(res.data);
  }, [accessToken]);

  const loadTaxonomyAndOrgs = useCallback(async () => {
    if (!accessToken) return;
    setTaxonomyLoading(true);
    const [taxRes, orgRes] = await Promise.all([
      adminFetch<{ categories: AdminCategory[]; tags: AdminTag[] }>(
        '/api/admin/taxonomy',
        accessToken
      ),
      adminFetch<{ items: AdminOrganisation[] }>(
        '/api/admin/organisations',
        accessToken
      ),
    ]);
    setTaxonomyLoading(false);
    if (taxRes.ok && taxRes.data) {
      setCategories(taxRes.data.categories);
      setTags(taxRes.data.tags);
    }
    if (orgRes.ok && orgRes.data) {
      setOrganisations(orgRes.data.items);
    }
  }, [accessToken]);

  const loadListings = useCallback(async () => {
    if (!accessToken) return;
    setListingsLoading(true);
    const sp = new URLSearchParams();
    if (statusFilter) sp.set('status', statusFilter);
    if (searchTerm.trim()) sp.set('q', searchTerm.trim());
    const qs = sp.toString();
    const res = await adminFetch<{ items: AdminOpportunityRow[] }>(
      `/api/admin/opportunities${qs ? `?${qs}` : ''}`,
      accessToken
    );
    setListingsLoading(false);
    if (res.ok && res.data) {
      setListings(res.data.items);
    } else {
      setPageError(res.error || 'Could not load listings.');
    }
  }, [accessToken, searchTerm, statusFilter]);

  const loadReports = useCallback(async () => {
    if (!accessToken) return;
    setReportsLoading(true);
    const res = await adminFetch<{ items: AdminReportRow[] }>(
      '/api/admin/reports',
      accessToken
    );
    setReportsLoading(false);
    if (res.ok && res.data) {
      setReports(res.data.items);
    }
  }, [accessToken]);

  const loadLogs = useCallback(async () => {
    if (!accessToken || !isAdmin) return;
    setLogsLoading(true);
    const res = await adminFetch<{ items: AdminModerationLogRow[] }>(
      '/api/admin/moderation-log',
      accessToken
    );
    setLogsLoading(false);
    if (res.ok && res.data) {
      setLogs(res.data.items);
    }
  }, [accessToken, isAdmin]);

  const loadSampleStatus = useCallback(async () => {
    if (!accessToken || !isAdmin) return;
    setSampleLoading(true);
    const res = await adminFetch<SampleDataStatus>(
      '/api/admin/sample-data/status',
      accessToken
    );
    setSampleLoading(false);
    if (res.ok && res.data) {
      setSampleStatus(res.data);
    }
  }, [accessToken, isAdmin]);

  useEffect(() => {
    if (!isStaff || !accessToken) return;
    void loadOverview();
    void loadTaxonomyAndOrgs();
    void loadListings();
    void loadReports();
    if (isAdmin) {
      void loadSampleStatus();
    }
  }, [isAdmin, isStaff, accessToken, loadListings, loadOverview, loadReports, loadSampleStatus, loadTaxonomyAndOrgs]);

  useEffect(() => {
    if (!isStaff || !accessToken) return;
    if (tab === 'log' && isAdmin) void loadLogs();
    if (tab === 'sample' && isAdmin) void loadSampleStatus();
  }, [accessToken, isAdmin, isStaff, loadLogs, loadSampleStatus, tab]);

  const handleQuickStatus = async (item: AdminOpportunityRow, status: OpportunityStatus) => {
    if (!accessToken) return;
    setPageError(null);
    setQuickBusyId(item.id);
    const res = await adminFetch(
      `/api/admin/opportunities/${item.id}/status`,
      accessToken,
      {
        method: 'PATCH',
        body: {
          status,
          reason: `Quick action from Admin: set status to ${status}`,
        },
      }
    );
    setQuickBusyId(null);
    if (!res.ok) {
      setPageError(res.error || 'Could not change status.');
      return;
    }
    flashNotice(`“${item.title}” is now ${formatStatusBadge(status).toLowerCase()}.`);
    void loadListings();
    void loadOverview();
    if (isAdmin) void loadSampleStatus();
  };

  return (
    <ProtectedRouteGate
      currentPath="/admin"
      hasPreviousPage={hasPreviousPage}
      onBack={onBack}
      onNavigate={onNavigate}
    >
      {!isStaff ? (
        <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
          <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />
          <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2.5 text-primary">
              <ShieldAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h1 className="text-2xl font-semibold">Access restricted</h1>
            </div>
            <p className="text-sm leading-relaxed text-ink-muted">
              This area is available only to OpportunityForUs administrators and moderators. All public opportunities and your personal dashboard remain open.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('/dashboard')}
                className="ofu-btn-interactive min-h-11 rounded-[var(--radius-control)] bg-accent px-5 text-sm font-semibold text-primary hover:bg-accent-hover cursor-pointer"
              >
                Go to Dashboard
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/explore')}
                className="ofu-btn-interactive min-h-11 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-4 text-sm font-semibold text-primary cursor-pointer"
              >
                Explore Opportunities
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 space-y-6">
          <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />

          {/* Header */}
          <header className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-5">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-3xl font-semibold text-primary sm:text-4xl">
                  Admin workspace
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-primary/25 bg-card px-2.5 py-1 text-xs font-semibold text-primary">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isAdmin ? 'Administrator' : 'Moderator'}</span>
                </span>
              </div>
              <p className="text-sm text-ink-muted">
                Every action is checked on the server and recorded in the moderation log.
              </p>
            </div>

            {tab === 'listings' && !creatingNew && !editingItem && (
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setCreatingNew(true);
                }}
                className="ofu-btn-interactive inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] bg-accent px-4 py-2 text-sm font-semibold text-primary hover:bg-accent-hover cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add opportunity</span>
              </button>
            )}
          </header>

          {notice && (
            <div
              role="status"
              className="ofu-fade-in flex items-center gap-2 rounded-[var(--radius-control)] border border-verified/35 bg-verified-surface px-4 py-3 text-sm font-medium text-primary"
            >
              <CheckCircle2 className="h-4 w-4 text-verified shrink-0" aria-hidden="true" />
              <span>{notice}</span>
            </div>
          )}

          {pageError && (
            <div
              role="alert"
              className="rounded-[var(--radius-control)] border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
            >
              {pageError}
            </div>
          )}

          {/* Overview summary metrics */}
          {overviewLoading ? (
            <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
              {[1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="ofu-skeleton h-20 rounded-[var(--radius-card)]" />
              ))}
            </div>
          ) : (
            overview && (
              <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
                <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-4">
                  <p className="text-xs text-ink-muted">Published</p>
                  <p className="mt-1 text-2xl font-semibold text-primary tabular-nums">
                    {overview.counts.publishedListings}
                  </p>
                </div>
                <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-4">
                  <p className="text-xs text-ink-muted">Pending review</p>
                  <p className="mt-1 text-2xl font-semibold text-primary tabular-nums">
                    {overview.counts.pendingReviewListings}
                  </p>
                </div>
                <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-4">
                  <p className="text-xs text-ink-muted">Verified</p>
                  <p className="mt-1 text-2xl font-semibold text-verified tabular-nums">
                    {overview.counts.verifiedListings}
                  </p>
                </div>
                <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-4">
                  <p className="text-xs text-ink-muted">Open reports</p>
                  <p className="mt-1 text-2xl font-semibold text-primary tabular-nums">
                    {overview.counts.openReports}
                  </p>
                </div>
                <div className="col-span-2 lg:col-span-1 rounded-[var(--radius-card)] border border-hairline bg-card p-4">
                  <p className="text-xs text-ink-muted">Active categories</p>
                  <p className="mt-1 text-2xl font-semibold text-primary tabular-nums">
                    {overview.counts.activeCategories}
                  </p>
                </div>
              </div>
            )
          )}

          {/* Section Tabs */}
          <nav
            aria-label="Admin sections"
            className="flex flex-wrap gap-2 border-b border-hairline pb-4"
          >
            <button
              type="button"
              onClick={() => {
                setCreatingNew(false);
                setEditingItem(null);
                setTab('listings');
              }}
              className={`ofu-btn-interactive inline-flex min-h-10 items-center gap-1.5 rounded-[var(--radius-control)] border px-3.5 text-sm font-semibold cursor-pointer ${
                tab === 'listings'
                  ? 'border-primary bg-primary text-surface-white'
                  : 'border-hairline bg-card text-primary hover:bg-surface-white'
              }`}
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
              <span>Listings</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('reports')}
              className={`ofu-btn-interactive inline-flex min-h-10 items-center gap-1.5 rounded-[var(--radius-control)] border px-3.5 text-sm font-semibold cursor-pointer ${
                tab === 'reports'
                  ? 'border-primary bg-primary text-surface-white'
                  : 'border-hairline bg-card text-primary hover:bg-surface-white'
              }`}
            >
              <Flag className="h-4 w-4" aria-hidden="true" />
              <span>
                Reports
                {overview && overview.counts.openReports > 0
                  ? ` (${overview.counts.openReports})`
                  : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTab('taxonomy')}
              className={`ofu-btn-interactive inline-flex min-h-10 items-center gap-1.5 rounded-[var(--radius-control)] border px-3.5 text-sm font-semibold cursor-pointer ${
                tab === 'taxonomy'
                  ? 'border-primary bg-primary text-surface-white'
                  : 'border-hairline bg-card text-primary hover:bg-surface-white'
              }`}
            >
              <Layers className="h-4 w-4" aria-hidden="true" />
              <span>Categories &amp; tags</span>
            </button>

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => setTab('log')}
                  className={`ofu-btn-interactive inline-flex min-h-10 items-center gap-1.5 rounded-[var(--radius-control)] border px-3.5 text-sm font-semibold cursor-pointer ${
                    tab === 'log'
                      ? 'border-primary bg-primary text-surface-white'
                      : 'border-hairline bg-card text-primary hover:bg-surface-white'
                  }`}
                >
                  <History className="h-4 w-4" aria-hidden="true" />
                  <span>Moderation log</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('sample')}
                  className={`ofu-btn-interactive inline-flex min-h-10 items-center gap-1.5 rounded-[var(--radius-control)] border px-3.5 text-sm font-semibold cursor-pointer ${
                    tab === 'sample'
                      ? 'border-primary bg-primary text-surface-white'
                      : 'border-hairline bg-card text-primary hover:bg-surface-white'
                  }`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>Sample data</span>
                </button>
              </>
            )}
          </nav>

          {/* Active Tab Content */}
          {tab === 'listings' &&
            (creatingNew || editingItem ? (
              <AdminListingForm
                role={role === 'admin' ? 'admin' : 'moderator'}
                accessToken={accessToken}
                initialItem={editingItem}
                categories={categories}
                tags={tags}
                organisations={organisations}
                onOrganisationCreated={(org) =>
                  setOrganisations((prev) =>
                    [...prev, org].sort((a, b) => a.name.localeCompare(b.name))
                  )
                }
                onCancel={() => {
                  setCreatingNew(false);
                  setEditingItem(null);
                }}
                onSaved={(message) => {
                  setCreatingNew(false);
                  setEditingItem(null);
                  flashNotice(message);
                  void loadListings();
                  void loadOverview();
                  if (isAdmin) void loadSampleStatus();
                }}
              />
            ) : (
              <div className="space-y-4">
                {/* Search & status filter bar */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="relative flex-1">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      aria-label="Search listings by title, organisation, or location"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void loadListings();
                      }}
                      placeholder="Search listings by title, organisation, or location..."
                      className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white pl-9 pr-3 text-sm text-ink"
                    />
                  </div>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    aria-label="Filter by listing status"
                    className="min-h-11 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 text-sm text-ink"
                  >
                    <option value="">All statuses</option>
                    {OPPORTUNITY_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void loadListings()}
                    className="ofu-btn-interactive min-h-11 rounded-[var(--radius-control)] bg-primary px-4 text-sm font-semibold text-surface-white cursor-pointer"
                  >
                    Filter
                  </button>
                </div>

                {listingsLoading ? (
                  <div role="status" className="space-y-3">
                    <span className="sr-only">Loading listings...</span>
                    <div className="ofu-skeleton h-28 w-full rounded-[var(--radius-card)]" />
                    <div className="ofu-skeleton h-28 w-full rounded-[var(--radius-card)]" />
                    <div className="ofu-skeleton h-28 w-full rounded-[var(--radius-card)]" />
                  </div>
                ) : listings.length === 0 ? (
                  <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 text-sm text-ink-muted">
                    No listings match your current filter.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {listings.map((item) => (
                      <article
                        key={item.id}
                        className="ofu-card-enter rounded-[var(--radius-card)] border border-hairline bg-card p-4 sm:p-5 space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-[var(--radius-control)] border border-primary/25 bg-canvas px-2 py-0.5 text-xs font-semibold text-primary">
                                {formatStatusBadge(item.status)}
                              </span>
                              {item.is_verified && (
                                <span className="inline-flex items-center gap-1 rounded-[var(--radius-control)] border border-verified/35 bg-verified-surface px-2 py-0.5 text-xs font-semibold text-verified">
                                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                  Verified
                                </span>
                              )}
                              {item.is_sample && (
                                <span className="rounded-[var(--radius-control)] border border-hairline bg-surface-white px-2 py-0.5 text-xs font-bold text-ink">
                                  SAMPLE
                                </span>
                              )}
                            </div>

                            <h2 className="font-sans text-base font-semibold text-primary leading-snug">
                              {item.title}
                            </h2>
                            <p className="text-xs text-ink-muted">
                              {item.organisation_name ?? 'Organisation'} ·{' '}
                              {item.category_name ?? 'Category'} · Updated{' '}
                              {formatShortDate(item.updated_at)}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setCreatingNew(false);
                                setEditingItem(item);
                              }}
                              className="ofu-btn-interactive inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 text-xs font-semibold text-primary hover:border-primary/40 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                            {item.status === 'published' && (
                              <button
                                type="button"
                                onClick={() => onNavigate(`/opportunities/${item.slug}`)}
                                className="ofu-btn-interactive inline-flex min-h-9 items-center gap-1 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 text-xs font-semibold text-primary hover:border-primary/40 cursor-pointer"
                              >
                                <span>View</span>
                                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Quick status workflow actions */}
                        <div className="flex flex-wrap gap-2 border-t border-hairline pt-3">
                          {item.status !== 'under_review' && (
                            <button
                              type="button"
                              disabled={quickBusyId === item.id}
                              onClick={() => void handleQuickStatus(item, 'under_review')}
                              className="ofu-btn-interactive min-h-9 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 text-xs font-semibold text-primary disabled:opacity-50 cursor-pointer"
                            >
                              Mark Under review
                            </button>
                          )}
                          {item.status !== 'published' && (
                            <button
                              type="button"
                              disabled={quickBusyId === item.id}
                              onClick={() => void handleQuickStatus(item, 'published')}
                              className="ofu-btn-interactive min-h-9 rounded-[var(--radius-control)] bg-primary px-3 text-xs font-semibold text-surface-white disabled:opacity-50 cursor-pointer"
                            >
                              Publish
                            </button>
                          )}
                          {item.status !== 'expired' && (
                            <button
                              type="button"
                              disabled={quickBusyId === item.id}
                              onClick={() => void handleQuickStatus(item, 'expired')}
                              className="ofu-btn-interactive min-h-9 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 text-xs font-semibold text-ink-muted hover:text-primary disabled:opacity-50 cursor-pointer"
                            >
                              Expire
                            </button>
                          )}
                          {item.status !== 'archived' && (
                            <button
                              type="button"
                              disabled={quickBusyId === item.id}
                              onClick={() => void handleQuickStatus(item, 'archived')}
                              className="ofu-btn-interactive min-h-9 rounded-[var(--radius-control)] border border-hairline bg-canvas px-3 text-xs font-semibold text-ink-muted hover:text-primary disabled:opacity-50 cursor-pointer"
                            >
                              Archive
                            </button>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            ))}

          {tab === 'reports' && (
            <AdminReportsPanel
              accessToken={accessToken}
              reports={reports}
              loading={reportsLoading}
              onNavigate={onNavigate}
              onUpdated={(message) => {
                flashNotice(message);
                void loadReports();
                void loadOverview();
              }}
            />
          )}

          {tab === 'taxonomy' && (
            <AdminTaxonomyPanel
              role={role === 'admin' ? 'admin' : 'moderator'}
              accessToken={accessToken}
              categories={categories}
              tags={tags}
              loading={taxonomyLoading}
              onUpdated={(message) => {
                flashNotice(message);
                void loadTaxonomyAndOrgs();
                void loadOverview();
              }}
            />
          )}

          {tab === 'log' && isAdmin && (
            <AdminModerationLogPanel logs={logs} loading={logsLoading} />
          )}

          {tab === 'sample' && isAdmin && (
            <AdminSampleDataPanel
              accessToken={accessToken}
              status={sampleStatus}
              loading={sampleLoading}
              onUpdated={(message) => {
                flashNotice(message);
                void loadSampleStatus();
                void loadListings();
                void loadOverview();
              }}
            />
          )}
        </div>
      )}
    </ProtectedRouteGate>
  );
}
