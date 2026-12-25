import crypto from 'crypto';
import { Request } from 'express';
import sharp from 'sharp';
import { verifyAuthenticatedAccount } from './authApi';
import {
  createSupabaseAdminClient,
  createSupabaseUserClient,
} from './supabaseAdmin';
import {
  AdminCategory,
  AdminModerationLogRow,
  AdminOpportunityRow,
  AdminOrganisation,
  AdminOverviewResponse,
  AdminReportRow,
  AdminTag,
  ReportStatus,
  SampleDataStatus,
  StaffRole,
} from '../src/types/admin';
import { OpportunityFormat, OpportunityStatus } from '../src/types/opportunity';
import { expireOverdueOpportunitiesIfNeeded } from './opportunitiesApi';
import { dispatchPublishedOpportunityNotifications } from './notificationsApi';

const OPPORTUNITY_IMAGES_BUCKET = 'opportunity-images';
const MAX_UPLOAD_IMAGE_BYTES = 5 * 1024 * 1024;
const TARGET_WEBP_MAX_BYTES = 80 * 1024;

function getAdminRequestOrigin(req: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && !configured.startsWith('YOUR_') && !configured.startsWith('MY_')) {
    return configured.replace(/\/+$/, '');
  }
  const proto =
    (req.headers['x-forwarded-proto'] as string)?.split(',')[0] ||
    req.protocol ||
    'https';
  const host =
    req.headers['x-forwarded-host'] || req.headers.host || 'opportunityforus.tech';
  return `${proto}://${host}`.replace(/\/+$/, '');
}

function getConfiguredSupabaseOrigin(): string | null {
  const raw = (
    process.env.SUPABASE_URL?.trim() ??
    process.env.VITE_SUPABASE_URL?.trim() ??
    ''
  ).replace(/\/+$/, '');
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

function isAllowedOpportunityImageUrl(raw: string): boolean {
  const pattern =
    /^https:\/\/[a-z0-9.-]+\/storage\/v1\/object\/public\/opportunity-images\/[a-zA-Z0-9._/-]+\.webp$/;
  if (!pattern.test(raw)) return false;
  const expectedOrigin = getConfiguredSupabaseOrigin();
  if (!expectedOrigin) return true;
  try {
    return new URL(raw).origin === expectedOrigin;
  } catch {
    return false;
  }
}

function extractOpportunityImageStoragePath(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || !isAllowedOpportunityImageUrl(rawUrl)) return null;
  const marker = `/storage/v1/object/public/${OPPORTUNITY_IMAGES_BUCKET}/`;
  const idx = rawUrl.indexOf(marker);
  if (idx === -1) return null;
  const rel = rawUrl.slice(idx + marker.length).trim();
  return rel || null;
}

function detectImageFormatFromMagicBytes(
  buf: Buffer
): 'jpeg' | 'png' | 'webp' | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpeg';
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'png';
  }
  if (
    buf.length >= 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

function parseOptionalIntInRange(
  val: unknown,
  min: number,
  max: number
): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  if (!Number.isInteger(num) || num < min || num > max) return null;
  return num;
}

function isMissingImageColumnError(
  error: { code?: string; message?: string; details?: string } | null
): boolean {
  return (
    isMissingColumnError(error, 'image_url') ||
    isMissingColumnError(error, 'image_alt') ||
    isMissingColumnError(error, 'image_width') ||
    isMissingColumnError(error, 'image_height')
  );
}

function stripImageFields(
  values: Record<string, unknown>
): Record<string, unknown> {
  const next = { ...values };
  delete next.image_url;
  delete next.image_alt;
  delete next.image_width;
  delete next.image_height;
  return next;
}

export type ApiResult<T> =
  | { ok: true; status?: number; data: T }
  | { ok: false; status: number; code: string; message: string };

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const VALID_STATUSES = new Set<OpportunityStatus>([
  'draft',
  'submitted',
  'under_review',
  'published',
  'rejected',
  'expired',
  'archived',
]);

const VALID_FORMATS = new Set<OpportunityFormat>(['online', 'physical', 'hybrid']);

const VALID_REPORT_STATUSES = new Set<ReportStatus>([
  'open',
  'reviewing',
  'resolved',
  'dismissed',
]);

const VALID_TAG_TYPES = new Set(['audience', 'subcategory', 'topic']);

const SAMPLE_BATCH_TARGET_ID = '00000000-0000-0000-0000-000000000001';

interface StaffSession {
  userId: string;
  email: string;
  role: StaffRole;
  accessToken: string;
}

async function requireStaff(
  req: Request,
  requireAdminRole = false
): Promise<{ ok: true; staff: StaffSession } | { ok: false; status: number; code: string; message: string }> {
  const auth = await verifyAuthenticatedAccount(req);
  if (!auth.ok) {
    return auth;
  }

  const role = auth.data.role;
  if (role !== 'admin' && role !== 'moderator') {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'You do not have permission to access this area.',
    };
  }

  if (requireAdminRole && role !== 'admin') {
    return {
      ok: false,
      status: 403,
      code: 'ADMIN_REQUIRED',
      message: 'Only administrators can perform this action.',
    };
  }

  return {
    ok: true,
    staff: {
      userId: auth.data.user.id,
      email: auth.data.user.email,
      role,
      accessToken: auth.accessToken,
    },
  };
}

function slugify(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 96);
}

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function parseOptionalNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
}

function parseOptionalIsoDate(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  const ms = Date.parse(trimmed);
  if (Number.isNaN(ms)) return null;
  return new Date(ms).toISOString();
}

function parseStringList(val: unknown): string[] {
  if (Array.isArray(val)) {
    return Array.from(
      new Set(
        val
          .filter((x): x is string => typeof x === 'string')
          .map((x) => x.trim())
          .filter(Boolean)
      )
    );
  }
  if (typeof val === 'string') {
    return Array.from(
      new Set(
        val
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean)
      )
    );
  }
  return [];
}

function parseUuidArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return Array.from(
    new Set(
      val.filter((x): x is string => typeof x === 'string' && UUID_PATTERN.test(x.trim()))
        .map((x) => x.trim())
    )
  );
}

function isMissingColumnError(
  error: { code?: string; message?: string; details?: string } | null,
  columnHint: string
): boolean {
  if (!error) return false;
  const msg = `${error.message ?? ''} ${error.details ?? ''}`.toLowerCase();
  return (
    (error.code === '42703' || error.code === 'PGRST204') &&
    msg.includes(columnHint.toLowerCase())
  );
}

async function writeModerationLog(
  accessToken: string,
  entry: {
    actorId: string;
    action: string;
    targetType: string;
    targetId: string;
    reason?: string | null;
    evidenceReference?: string | null;
    metadata?: Record<string, unknown> | null;
  }
): Promise<void> {
  const userClient = createSupabaseUserClient(accessToken);
  if (!userClient) return;

  const basePayload = {
    actor_id: entry.actorId,
    action: entry.action,
    target_type: entry.targetType,
    target_id: entry.targetId,
    reason: entry.reason?.trim() ? entry.reason.trim().slice(0, 500) : null,
    evidence_reference: entry.evidenceReference?.trim()
      ? entry.evidenceReference.trim().slice(0, 500)
      : null,
  };

  if (entry.metadata && Object.keys(entry.metadata).length > 0) {
    const { error } = await userClient.from('moderation_log').insert({
      ...basePayload,
      metadata: entry.metadata,
    });
    if (!error) return;
    if (!isMissingColumnError(error, 'metadata')) {
      return;
    }
  }

  await userClient.from('moderation_log').insert(basePayload);
}

function buildVerificationEvidenceText(body: Record<string, unknown>): {
  ok: true;
  evidenceText: string;
  referenceText: string;
} | {
  ok: false;
  message: string;
} {
  const checked =
    typeof body.verification_checked === 'string'
      ? body.verification_checked.trim()
      : '';
  const reference =
    typeof body.verification_reference === 'string'
      ? body.verification_reference.trim()
      : '';

  // Require both what was checked and a reference before saving verified = true
  if (checked.length < 5) {
    return {
      ok: false,
      message:
        'To mark a listing as Verified, please describe what you checked (at least 5 characters).',
    };
  }
  if (reference.length < 3) {
    return {
      ok: false,
      message:
        'To mark a listing as Verified, please include an evidence reference (URL, email, or document note).',
    };
  }

  return {
    ok: true,
    evidenceText: `Checked: ${checked.slice(0, 600)} | Reference: ${reference.slice(0, 400)}`,
    referenceText: reference.slice(0, 400),
  };
}

export async function getAdminOverview(
  req: Request
): Promise<ApiResult<AdminOverviewResponse>> {
  const check = await requireStaff(req);
  if (!check.ok) return check;

  const client = createSupabaseUserClient(check.staff.accessToken);
  if (!client) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Admin directory service is temporarily unavailable.',
    };
  }

  await expireOverdueOpportunitiesIfNeeded();

  const [
    totalRes,
    pubRes,
    pendingRes,
    verifiedRes,
    openReportsRes,
    sampleTotalRes,
    samplePubRes,
    activeCatsRes,
    totalCatsRes,
  ] = await Promise.all([
    client.from('opportunities').select('id', { count: 'exact', head: true }),
    client
      .from('opportunities')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'published'),
    client
      .from('opportunities')
      .select('id', { count: 'exact', head: true })
      .in('status', ['submitted', 'under_review']),
    client
      .from('opportunities')
      .select('id', { count: 'exact', head: true })
      .eq('is_verified', true),
    client
      .from('reports')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'open'),
    client
      .from('opportunities')
      .select('id', { count: 'exact', head: true })
      .eq('is_sample', true),
    client
      .from('opportunities')
      .select('id', { count: 'exact', head: true })
      .eq('is_sample', true)
      .eq('status', 'published'),
    client
      .from('categories')
      .select('id', { count: 'exact', head: true })
      .eq('is_active', true),
    client.from('categories').select('id', { count: 'exact', head: true }),
  ]);

  if (totalRes.error || openReportsRes.error || activeCatsRes.error) {
    return {
      ok: false,
      status: 503,
      code: 'ADMIN_LOAD_FAILED',
      message: 'Unable to load admin summary right now.',
    };
  }

  return {
    ok: true,
    data: {
      role: check.staff.role,
      counts: {
        totalListings: totalRes.count ?? 0,
        publishedListings: pubRes.count ?? 0,
        pendingReviewListings: pendingRes.count ?? 0,
        verifiedListings: verifiedRes.count ?? 0,
        openReports: openReportsRes.count ?? 0,
        sampleListingsTotal: sampleTotalRes.count ?? 0,
        sampleListingsPublished: samplePubRes.count ?? 0,
        activeCategories: activeCatsRes.count ?? 0,
        totalCategories: totalCatsRes.count ?? 0,
      },
    },
  };
}

export async function listAdminOpportunities(
  req: Request
): Promise<ApiResult<{ items: AdminOpportunityRow[] }>> {
  const check = await requireStaff(req);
  if (!check.ok) return check;

  const client = createSupabaseUserClient(check.staff.accessToken);
  if (!client) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Directory service is temporarily unavailable.',
    };
  }

  await expireOverdueOpportunitiesIfNeeded();

  const statusFilter =
    typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : '';
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

  const selectColumns = (includeOpensAt: boolean, includeImages: boolean) => `
      id, slug, title, summary, description, category_id, organisation_id,
      source_url, apply_url, eligibility_text, benefits_text, required_documents,
      who_can_apply, eligible_countries, is_worldwide, location_text, format,
      funding_type, amount_min, amount_max, currency, ${includeOpensAt ? 'opens_at,' : ''}
      ${includeImages ? 'image_url, image_alt, image_width, image_height,' : ''}
      deadline_at,
      deadline_timezone, is_rolling, last_checked_at, published_at,
      created_at, updated_at, status, is_verified, verified_by, verified_at,
      verification_evidence, is_sample,
      categories ( name ),
      organisations ( name ),
      opportunity_tags ( tag_id )
    `;

  const runListQuery = (includeOpensAt: boolean, includeImages: boolean) => {
    let qBuilder = client
      .from('opportunities')
      .select(selectColumns(includeOpensAt, includeImages))
      .order('updated_at', { ascending: false })
      .limit(200);
    if (statusFilter && VALID_STATUSES.has(statusFilter as OpportunityStatus)) {
      qBuilder = qBuilder.eq('status', statusFilter);
    }
    return qBuilder;
  };

  let { data, error } = await runListQuery(true, true);
  if (error && (isMissingColumnError(error, 'opens_at') || isMissingImageColumnError(error))) {
    const includeOpens = !isMissingColumnError(error, 'opens_at');
    const includeImages = !isMissingImageColumnError(error);
    const fallback = await runListQuery(includeOpens, includeImages);
    data = fallback.data;
    error = fallback.error;
    if (error && (isMissingColumnError(error, 'opens_at') || isMissingImageColumnError(error))) {
      const bareFallback = await runListQuery(false, false);
      data = bareFallback.data;
      error = bareFallback.error;
    }
  }

  if (error) {
    return {
      ok: false,
      status: 503,
      code: 'LISTINGS_LOAD_FAILED',
      message: 'Could not load listings right now.',
    };
  }

  const rows = (data ?? []) as unknown as Array<Record<string, unknown>>;
  let items: AdminOpportunityRow[] = rows.map((r) => {
    const cat = Array.isArray(r.categories) ? r.categories[0] : r.categories;
    const org = Array.isArray(r.organisations) ? r.organisations[0] : r.organisations;
    const oppTags = Array.isArray(r.opportunity_tags) ? r.opportunity_tags : [];

    return {
      id: String(r.id),
      slug: String(r.slug),
      title: String(r.title),
      summary: String(r.summary ?? ''),
      description: String(r.description ?? ''),
      category_id: String(r.category_id),
      organisation_id: String(r.organisation_id),
      source_url: String(r.source_url ?? ''),
      apply_url: String(r.apply_url ?? ''),
      eligibility_text: String(r.eligibility_text ?? ''),
      benefits_text: String(r.benefits_text ?? ''),
      required_documents: String(r.required_documents ?? ''),
      who_can_apply: String(r.who_can_apply ?? ''),
      eligible_countries: Array.isArray(r.eligible_countries)
        ? (r.eligible_countries as string[])
        : [],
      is_worldwide: Boolean(r.is_worldwide),
      location_text: String(r.location_text ?? ''),
      format: (VALID_FORMATS.has(r.format as OpportunityFormat)
        ? r.format
        : 'online') as OpportunityFormat,
      funding_type: String(r.funding_type ?? 'unpaid'),
      amount_min: r.amount_min == null ? null : Number(r.amount_min),
      amount_max: r.amount_max == null ? null : Number(r.amount_max),
      currency: r.currency ? String(r.currency) : null,
      opens_at: r.opens_at ? String(r.opens_at) : null,
      deadline_at: r.deadline_at ? String(r.deadline_at) : null,
      deadline_timezone: r.deadline_timezone ? String(r.deadline_timezone) : null,
      is_rolling: Boolean(r.is_rolling),
      last_checked_at: r.last_checked_at ? String(r.last_checked_at) : null,
      published_at: r.published_at ? String(r.published_at) : null,
      image_url: r.image_url ? String(r.image_url) : null,
      image_alt: r.image_alt ? String(r.image_alt) : null,
      image_width: r.image_width == null ? null : Number(r.image_width),
      image_height: r.image_height == null ? null : Number(r.image_height),
      created_at: String(r.created_at),
      updated_at: String(r.updated_at),
      status: r.status as OpportunityStatus,
      is_verified: Boolean(r.is_verified),
      verified_by: r.verified_by ? String(r.verified_by) : null,
      verified_at: r.verified_at ? String(r.verified_at) : null,
      verification_evidence: r.verification_evidence
        ? String(r.verification_evidence)
        : null,
      is_sample: Boolean(r.is_sample),
      tag_ids: oppTags
        .map((t) =>
          t && typeof t === 'object' && 'tag_id' in t ? String((t as { tag_id: unknown }).tag_id) : ''
        )
        .filter(Boolean),
      category_name:
        cat && typeof cat === 'object' && 'name' in cat
          ? String((cat as { name: unknown }).name)
          : null,
      organisation_name:
        org && typeof org === 'object' && 'name' in org
          ? String((org as { name: unknown }).name)
          : null,
    };
  });

  if (q) {
    items = items.filter((item) => {
      const hay = `${item.title} ${item.slug} ${item.summary} ${item.organisation_name ?? ''} ${item.category_name ?? ''} ${item.location_text}`.toLowerCase();
      return hay.includes(q);
    });
  }

  return { ok: true, data: { items } };
}

export async function listAdminOrganisations(
  req: Request
): Promise<ApiResult<{ items: AdminOrganisation[] }>> {
  const check = await requireStaff(req);
  if (!check.ok) return check;

  const client = createSupabaseUserClient(check.staff.accessToken);
  if (!client) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Service temporarily unavailable.',
    };
  }

  const [orgsRes, oppsRes] = await Promise.all([
    client
      .from('organisations')
      .select('id, name, description, website, contact_email, country, is_sample, created_at')
      .order('name', { ascending: true }),
    client.from('opportunities').select('organisation_id'),
  ]);

  if (orgsRes.error) {
    return {
      ok: false,
      status: 503,
      code: 'ORGS_LOAD_FAILED',
      message: 'Unable to load organisations right now.',
    };
  }

  const countMap = new Map<string, number>();
  for (const row of (oppsRes.data ?? []) as Array<{ organisation_id: string | null }>) {
    if (!row.organisation_id) continue;
    countMap.set(row.organisation_id, (countMap.get(row.organisation_id) ?? 0) + 1);
  }

  const items: AdminOrganisation[] = ((orgsRes.data ?? []) as AdminOrganisation[]).map((org) => ({
    ...org,
    listing_count: countMap.get(org.id) ?? 0,
  }));

  return { ok: true, data: { items } };
}

export async function createAdminOrganisation(
  req: Request
): Promise<ApiResult<{ organisation: AdminOrganisation }>> {
  const check = await requireStaff(req);
  if (!check.ok) return check;

  const body = (req.body ?? {}) as Record<string, unknown>;
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 140) : '';
  const description =
    typeof body.description === 'string' ? body.description.trim().slice(0, 800) : '';
  const website =
    typeof body.website === 'string' && body.website.trim()
      ? body.website.trim().slice(0, 500)
      : null;
  const contactEmail =
    typeof body.contact_email === 'string' && body.contact_email.trim()
      ? body.contact_email.trim().slice(0, 200)
      : null;
  const country =
    typeof body.country === 'string' && body.country.trim()
      ? body.country.trim().slice(0, 80)
      : null;

  if (!name) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_ORG',
      message: 'Organisation name is required.',
    };
  }

  if (website && !isValidHttpUrl(website)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_URL',
      message: 'Organisation website must start with https:// or http://.',
    };
  }

  const client = createSupabaseUserClient(check.staff.accessToken);
  if (!client) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Service temporarily unavailable.',
    };
  }

  const { data, error } = await client
    .from('organisations')
    .insert({
      name,
      description,
      website,
      contact_email: contactEmail,
      country,
      is_sample: Boolean(body.is_sample),
    })
    .select('id, name, description, website, contact_email, country, is_sample, created_at')
    .single();

  if (error || !data) {
    return {
      ok: false,
      status: 400,
      code: 'ORG_CREATE_FAILED',
      message: 'Could not save the organisation. Please check the fields and try again.',
    };
  }

  await writeModerationLog(check.staff.accessToken, {
    actorId: check.staff.userId,
    action: 'create_organisation',
    targetType: 'organisation',
    targetId: String(data.id),
    reason: `Added organisation: ${name}`,
  });

  return { ok: true, status: 201, data: { organisation: data as AdminOrganisation } };
}

function validateOpportunityPayload(
  body: Record<string, unknown>,
  options: { isCreate: boolean }
):
  | {
      ok: true;
      values: Record<string, unknown>;
      tagIds: string[];
      moderationReason: string;
      wantsVerify: boolean | undefined;
      evidenceChecked: string;
      evidenceReference: string;
    }
  | { ok: false; message: string } {
  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 180) : '';
  const summary =
    typeof body.summary === 'string' ? body.summary.trim().slice(0, 320) : '';
  const description =
    typeof body.description === 'string' ? body.description.trim().slice(0, 8000) : '';
  const rawSlug =
    typeof body.slug === 'string' && body.slug.trim()
      ? slugify(body.slug)
      : slugify(title);
  const categoryId =
    typeof body.category_id === 'string' ? body.category_id.trim() : '';
  const organisationId =
    typeof body.organisation_id === 'string' ? body.organisation_id.trim() : '';
  const sourceUrl =
    typeof body.source_url === 'string' ? body.source_url.trim().slice(0, 600) : '';
  const applyUrl =
    typeof body.apply_url === 'string' ? body.apply_url.trim().slice(0, 600) : '';
  const eligibilityText =
    typeof body.eligibility_text === 'string'
      ? body.eligibility_text.trim().slice(0, 4000)
      : '';
  const benefitsText =
    typeof body.benefits_text === 'string'
      ? body.benefits_text.trim().slice(0, 3000)
      : '';
  const requiredDocuments =
    typeof body.required_documents === 'string'
      ? body.required_documents.trim().slice(0, 2000)
      : '';
  const whoCanApply =
    typeof body.who_can_apply === 'string'
      ? body.who_can_apply.trim().slice(0, 600)
      : '';
  const locationText =
    typeof body.location_text === 'string'
      ? body.location_text.trim().slice(0, 200)
      : '';
  const format =
    typeof body.format === 'string' ? body.format.trim().toLowerCase() : 'online';
  const fundingType =
    typeof body.funding_type === 'string' && body.funding_type.trim()
      ? body.funding_type.trim().toLowerCase().slice(0, 40)
      : 'unpaid';
  const currency =
    typeof body.currency === 'string' && body.currency.trim()
      ? body.currency.trim().toUpperCase().slice(0, 10)
      : null;
  const deadlineTimezone =
    typeof body.deadline_timezone === 'string' && body.deadline_timezone.trim()
      ? body.deadline_timezone.trim().slice(0, 64)
      : null;
  const status =
    typeof body.status === 'string'
      ? (body.status.trim().toLowerCase() as OpportunityStatus)
      : options.isCreate
        ? 'draft'
        : ('draft' as OpportunityStatus);
  const moderationReason =
    typeof body.moderation_reason === 'string'
      ? body.moderation_reason.trim().slice(0, 500)
      : '';

  if (!title) return { ok: false, message: 'Title is required.' };
  if (!rawSlug) return { ok: false, message: 'A valid URL slug is required.' };
  if (!summary) return { ok: false, message: 'Short summary is required.' };
  if (!description) return { ok: false, message: 'Full description is required.' };
  if (!UUID_PATTERN.test(categoryId))
    return { ok: false, message: 'Please select a valid category.' };
  if (!UUID_PATTERN.test(organisationId))
    return { ok: false, message: 'Please select a valid organisation.' };
  if (!sourceUrl || !isValidHttpUrl(sourceUrl))
    return {
      ok: false,
      message: 'Official source link must start with https:// or http://.',
    };
  if (!applyUrl || !isValidHttpUrl(applyUrl))
    return {
      ok: false,
      message: 'Official apply link must start with https:// or http://.',
    };
  if (!eligibilityText)
    return { ok: false, message: 'Eligibility details are required.' };
  if (!whoCanApply)
    return { ok: false, message: 'Please describe who can apply.' };
  if (!locationText)
    return { ok: false, message: 'Location text is required.' };
  if (!VALID_FORMATS.has(format as OpportunityFormat))
    return { ok: false, message: 'Format must be online, physical, or hybrid.' };
  if (!VALID_STATUSES.has(status))
    return { ok: false, message: 'Please select a valid listing status.' };

  const amountMin = parseOptionalNumber(body.amount_min);
  const amountMax = parseOptionalNumber(body.amount_max);
  if (amountMin !== null && amountMax !== null && amountMin > amountMax) {
    return {
      ok: false,
      message: 'Minimum amount cannot be higher than maximum amount.',
    };
  }

  const isRolling = Boolean(body.is_rolling);
  const opensAt = parseOptionalIsoDate(body.opens_at);
  const deadlineAt = isRolling ? null : parseOptionalIsoDate(body.deadline_at);
  const lastCheckedAt = parseOptionalIsoDate(body.last_checked_at);

  if (opensAt && deadlineAt && Date.parse(opensAt) >= Date.parse(deadlineAt)) {
    return {
      ok: false,
      message: 'Applications open date must be before the deadline.',
    };
  }

  const wantsVerify =
    typeof body.is_verified === 'boolean' ? body.is_verified : undefined;

  const rawImageUrl =
    typeof body.image_url === 'string' && body.image_url.trim()
      ? body.image_url.trim()
      : null;
  const rawImageAlt =
    typeof body.image_alt === 'string' && body.image_alt.trim()
      ? body.image_alt.trim().slice(0, 220)
      : null;

  if (rawImageUrl) {
    if (!isAllowedOpportunityImageUrl(rawImageUrl)) {
      return {
        ok: false,
        message:
          'External image links are not allowed. Please upload the image directly in this form.',
      };
    }
    if (!rawImageAlt || rawImageAlt.length < 3) {
      return {
        ok: false,
        message:
          'Please enter descriptive alt text (at least 3 characters) for the uploaded image.',
      };
    }
  }

  const imageWidth = rawImageUrl
    ? parseOptionalIntInRange(body.image_width, 1, 800)
    : null;
  const imageHeight = rawImageUrl
    ? parseOptionalIntInRange(body.image_height, 1, 2400)
    : null;

  return {
    ok: true,
    values: {
      title,
      slug: rawSlug,
      summary,
      description,
      category_id: categoryId,
      organisation_id: organisationId,
      source_url: sourceUrl,
      apply_url: applyUrl,
      eligibility_text: eligibilityText,
      benefits_text: benefitsText,
      required_documents: requiredDocuments,
      who_can_apply: whoCanApply,
      eligible_countries: parseStringList(body.eligible_countries).map((c) =>
        c.toUpperCase()
      ),
      is_worldwide: Boolean(body.is_worldwide),
      location_text: locationText,
      format,
      funding_type: fundingType,
      amount_min: amountMin,
      amount_max: amountMax,
      currency,
      opens_at: opensAt,
      deadline_at: deadlineAt,
      deadline_timezone: !isRolling || opensAt ? deadlineTimezone : null,
      is_rolling: isRolling,
      last_checked_at: lastCheckedAt,
      image_url: rawImageUrl,
      image_alt: rawImageUrl ? rawImageAlt : null,
      image_width: imageWidth,
      image_height: imageHeight,
      status,
      is_sample: Boolean(body.is_sample),
    },
    tagIds: parseUuidArray(body.tag_ids),
    moderationReason,
    wantsVerify,
    evidenceChecked:
      typeof body.verification_checked === 'string'
        ? body.verification_checked.trim()
        : '',
    evidenceReference:
      typeof body.verification_reference === 'string'
        ? body.verification_reference.trim()
        : '',
  };
}

export async function uploadAdminListingImage(
  req: Request
): Promise<
  ApiResult<{
    url: string;
    path: string;
    width: number;
    height: number;
    sizeBytes: number;
  }>
> {
  const check = await requireStaff(req);
  if (!check.ok) return check;

  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    return {
      ok: false,
      status: 400,
      code: 'IMAGE_REQUIRED',
      message: 'Please select a JPG, PNG, or WebP image file to upload.',
    };
  }

  if (req.body.length > MAX_UPLOAD_IMAGE_BYTES) {
    return {
      ok: false,
      status: 413,
      code: 'IMAGE_TOO_LARGE',
      message: 'Please choose an image smaller than 5 MB.',
    };
  }

  const detected = detectImageFormatFromMagicBytes(req.body);
  if (!detected) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_IMAGE_TYPE',
      message: 'Only JPG, PNG, or WebP image files are allowed.',
    };
  }

  const supabaseOrigin = getConfiguredSupabaseOrigin();
  const userClient = createSupabaseUserClient(check.staff.accessToken);
  if (!supabaseOrigin || !userClient) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Image upload service is temporarily unavailable.',
    };
  }

  let outputBuffer: Buffer | null = null;
  let finalWidth = 0;
  let finalHeight = 0;

  try {
    const meta = await sharp(req.body, {
      animated: false,
      limitInputPixels: 25_000_000,
    }).metadata();

    if (
      !meta.width ||
      !meta.height ||
      meta.width < 20 ||
      meta.height < 20 ||
      (meta.format !== 'jpeg' && meta.format !== 'png' && meta.format !== 'webp')
    ) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_IMAGE_TYPE',
        message: 'Please upload a valid JPG, PNG, or WebP image (at least 20x20 px).',
      };
    }

    const attempts: Array<{ width: number; quality: number }> = [
      { width: 800, quality: 78 },
      { width: 800, quality: 66 },
      { width: 800, quality: 54 },
      { width: 800, quality: 42 },
      { width: 800, quality: 32 },
      { width: 640, quality: 42 },
      { width: 520, quality: 36 },
    ];

    for (const attempt of attempts) {
      const candidate = await sharp(req.body, {
        animated: false,
        limitInputPixels: 25_000_000,
      })
        .rotate()
        .resize({ width: attempt.width, withoutEnlargement: true })
        .webp({ quality: attempt.quality, effort: 5 })
        .toBuffer();

      outputBuffer = candidate;
      if (candidate.byteLength <= TARGET_WEBP_MAX_BYTES) {
        break;
      }
    }

    if (!outputBuffer) {
      throw new Error('IMAGE_PROCESSING_FAILED');
    }

    const outMeta = await sharp(outputBuffer).metadata();
    finalWidth = outMeta.width ?? 800;
    finalHeight = outMeta.height ?? 600;
  } catch {
    return {
      ok: false,
      status: 400,
      code: 'IMAGE_PROCESSING_FAILED',
      message: 'We could not process that image. Please try another JPG, PNG, or WebP file.',
    };
  }

  const objectPath = `listings/${crypto.randomUUID()}.webp`;
  const { error: uploadError } = await userClient.storage
    .from(OPPORTUNITY_IMAGES_BUCKET)
    .upload(objectPath, outputBuffer, {
      contentType: 'image/webp',
      cacheControl: '31536000',
      upsert: false,
    });

  if (uploadError) {
    const msg = (uploadError.message ?? '').toLowerCase();
    const missingBucket = msg.includes('not found') || msg.includes('bucket');
    return {
      ok: false,
      status: missingBucket ? 409 : 403,
      code: missingBucket ? 'MIGRATION_REQUIRED' : 'IMAGE_UPLOAD_DENIED',
      message: missingBucket
        ? 'Run migration 013_opportunity_images.sql in Supabase to create the opportunity-images bucket first.'
        : 'Could not store this image. Check that your admin or moderator permissions and Storage policies are configured.',
    };
  }

  const publicUrl = `${supabaseOrigin}/storage/v1/object/public/${OPPORTUNITY_IMAGES_BUCKET}/${objectPath}`;
  return {
    ok: true,
    status: 201,
    data: {
      url: publicUrl,
      path: objectPath,
      width: finalWidth,
      height: finalHeight,
      sizeBytes: outputBuffer.byteLength,
    },
  };
}

export async function createAdminOpportunity(
  req: Request
): Promise<ApiResult<{ id: string; slug: string }>> {
  const check = await requireStaff(req);
  if (!check.ok) return check;

  const body = (req.body ?? {}) as Record<string, unknown>;
  const parsed = validateOpportunityPayload(body, { isCreate: true });
  if (!parsed.ok) {
    return { ok: false, status: 400, code: 'INVALID_LISTING', message: parsed.message };
  }

  // Strictly block non-admins from setting verified at creation time
  if (parsed.wantsVerify === true && check.staff.role !== 'admin') {
    return {
      ok: false,
      status: 403,
      code: 'ADMIN_ONLY_VERIFY',
      message: 'Only administrators can mark a listing as Verified.',
    };
  }

  const values = { ...parsed.values };
  let verifyRef: string | null = null;
  if (parsed.wantsVerify === true && check.staff.role === 'admin') {
    const ev = buildVerificationEvidenceText(body);
    if (!ev.ok) {
      return { ok: false, status: 400, code: 'EVIDENCE_REQUIRED', message: ev.message };
    }
    values.is_verified = true;
    values.verified_by = check.staff.userId;
    values.verified_at = new Date().toISOString();
    values.verification_evidence = ev.evidenceText;
    verifyRef = ev.referenceText;
  } else {
    values.is_verified = false;
  }

  if (values.status === 'published') {
    values.published_at = new Date().toISOString();
  }

  const client = createSupabaseUserClient(check.staff.accessToken);
  if (!client) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Directory service is temporarily unavailable.',
    };
  }

  let { data: created, error } = await client
    .from('opportunities')
    .insert(values)
    .select('id, slug, status, is_verified')
    .single();

  if (error && isMissingImageColumnError(error)) {
    if (values.image_url) {
      return {
        ok: false,
        status: 409,
        code: 'MIGRATION_REQUIRED',
        message: 'Run migration 013_opportunity_images.sql in Supabase before saving listing images.',
      };
    }
    const retry = await client
      .from('opportunities')
      .insert(stripImageFields(values))
      .select('id, slug, status, is_verified')
      .single();
    created = retry.data;
    error = retry.error;
  }

  if (error || !created) {
    const isDuplicateSlug = error?.code === '23505';
    const isDateCheck = error?.code === '23514';
    const isMissingOpens =
      (error?.code === '42703' || error?.code === 'PGRST204') &&
      /opens_at/i.test(error?.message ?? '');
    return {
      ok: false,
      status: isDuplicateSlug ? 409 : 400,
      code: isDuplicateSlug
        ? 'DUPLICATE_SLUG'
        : isDateCheck
          ? 'INVALID_DATES'
          : isMissingOpens
            ? 'MIGRATION_REQUIRED'
            : 'LISTING_SAVE_FAILED',
      message: isDuplicateSlug
        ? 'A listing with that URL slug already exists. Please adjust the slug.'
        : isDateCheck
          ? 'Applications open date must be before the deadline.'
          : isMissingOpens
            ? 'Run migration 009_add_opens_at.sql in Supabase before saving an opening date.'
            : 'Could not create the listing. Please check all required fields.',
    };
  }

  if (parsed.tagIds.length > 0) {
    await client.from('opportunity_tags').insert(
      parsed.tagIds.map((tagId) => ({
        opportunity_id: created.id,
        tag_id: tagId,
      }))
    );
  }

  await writeModerationLog(check.staff.accessToken, {
    actorId: check.staff.userId,
    action: created.status === 'published' ? 'publish_listing' : 'create_listing',
    targetType: 'opportunity',
    targetId: String(created.id),
    reason: parsed.moderationReason || `Created listing (${String(created.status)})`,
    evidenceReference: verifyRef,
  });

  if (created.is_verified) {
    await writeModerationLog(check.staff.accessToken, {
      actorId: check.staff.userId,
      action: 'verify_listing',
      targetType: 'opportunity',
      targetId: String(created.id),
      reason: parsed.moderationReason || 'Marked listing as Verified on creation',
      evidenceReference: verifyRef,
    });
  }

  if (created.status === 'published') {
    await dispatchPublishedOpportunityNotifications(
      String(created.id),
      getAdminRequestOrigin(req)
    ).catch(() => {});
  }

  return {
    ok: true,
    status: 201,
    data: { id: String(created.id), slug: String(created.slug) },
  };
}

export async function updateAdminOpportunity(
  req: Request,
  id: string
): Promise<ApiResult<{ id: string; slug: string }>> {
  const check = await requireStaff(req);
  if (!check.ok) return check;

  if (!UUID_PATTERN.test(id)) {
    return { ok: false, status: 400, code: 'INVALID_ID', message: 'Invalid listing ID.' };
  }

  const client = createSupabaseUserClient(check.staff.accessToken);
  if (!client) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Directory service is temporarily unavailable.',
    };
  }

  let { data: existing, error: fetchErr } = await client
    .from('opportunities')
    .select('id, status, published_at, image_url, is_verified, verified_by, verified_at, verification_evidence')
    .eq('id', id)
    .maybeSingle();

  if (fetchErr && isMissingImageColumnError(fetchErr)) {
    const retryExisting = await client
      .from('opportunities')
      .select('id, status, published_at, is_verified, verified_by, verified_at, verification_evidence')
      .eq('id', id)
      .maybeSingle();
    existing = retryExisting.data as typeof existing;
    fetchErr = retryExisting.error;
  }

  if (fetchErr || !existing) {
    return { ok: false, status: 404, code: 'NOT_FOUND', message: 'Listing not found.' };
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const parsed = validateOpportunityPayload(body, { isCreate: false });
  if (!parsed.ok) {
    return { ok: false, status: 400, code: 'INVALID_LISTING', message: parsed.message };
  }

  const values = { ...parsed.values };
  const prevStatus = String(existing.status);
  const nextStatus = String(values.status);

  if (nextStatus === 'published' && !existing.published_at) {
    values.published_at = new Date().toISOString();
  }

  // Strictly enforce admin-only verification changes
  let verificationAction: 'verify_listing' | 'unverify_listing' | null = null;
  let verifyRef: string | null = null;

  if (parsed.wantsVerify !== undefined) {
    const currentlyVerified = Boolean(existing.is_verified);
    if (parsed.wantsVerify !== currentlyVerified) {
      if (check.staff.role !== 'admin') {
        return {
          ok: false,
          status: 403,
          code: 'ADMIN_ONLY_VERIFY',
          message: 'Only administrators can change a listing’s Verified status.',
        };
      }

      if (parsed.wantsVerify === true) {
        const ev = buildVerificationEvidenceText(body);
        if (!ev.ok) {
          return {
            ok: false,
            status: 400,
            code: 'EVIDENCE_REQUIRED',
            message: ev.message,
          };
        }
        values.is_verified = true;
        values.verified_by = check.staff.userId;
        values.verified_at = new Date().toISOString();
        values.verification_evidence = ev.evidenceText;
        verifyRef = ev.referenceText;
        verificationAction = 'verify_listing';
      } else {
        values.is_verified = false;
        values.verified_by = null;
        values.verified_at = null;
        values.verification_evidence = null;
        verificationAction = 'unverify_listing';
      }
    } else if (
      parsed.wantsVerify === true &&
      (parsed.evidenceChecked || parsed.evidenceReference)
    ) {
      if (check.staff.role !== 'admin') {
        return {
          ok: false,
          status: 403,
          code: 'ADMIN_ONLY_VERIFY',
          message: 'Only administrators can update verification evidence.',
        };
      }
      const ev = buildVerificationEvidenceText(body);
      if (!ev.ok) {
        return { ok: false, status: 400, code: 'EVIDENCE_REQUIRED', message: ev.message };
      }
      values.verification_evidence = ev.evidenceText;
      values.verified_by = check.staff.userId;
      values.verified_at = new Date().toISOString();
      verifyRef = ev.referenceText;
      verificationAction = 'verify_listing';
    }
  }

  let { data: updated, error: updateErr } = await client
    .from('opportunities')
    .update(values)
    .eq('id', id)
    .select('id, slug, status')
    .single();

  if (updateErr && isMissingImageColumnError(updateErr)) {
    if (values.image_url) {
      return {
        ok: false,
        status: 409,
        code: 'MIGRATION_REQUIRED',
        message: 'Run migration 013_opportunity_images.sql in Supabase before saving listing images.',
      };
    }
    const retryUpdate = await client
      .from('opportunities')
      .update(stripImageFields(values))
      .eq('id', id)
      .select('id, slug, status')
      .single();
    updated = retryUpdate.data;
    updateErr = retryUpdate.error;
  }

  if (updateErr || !updated) {
    const isDuplicateSlug = updateErr?.code === '23505';
    const isDateCheck = updateErr?.code === '23514';
    const isMissingOpens =
      (updateErr?.code === '42703' || updateErr?.code === 'PGRST204') &&
      /opens_at/i.test(updateErr?.message ?? '');
    return {
      ok: false,
      status: isDuplicateSlug ? 409 : 400,
      code: isDuplicateSlug
        ? 'DUPLICATE_SLUG'
        : isDateCheck
          ? 'INVALID_DATES'
          : isMissingOpens
            ? 'MIGRATION_REQUIRED'
            : 'LISTING_UPDATE_FAILED',
      message: isDuplicateSlug
        ? 'Another listing already uses that URL slug.'
        : isDateCheck
          ? 'Applications open date must be before the deadline.'
          : isMissingOpens
            ? 'Run migration 009_add_opens_at.sql in Supabase before saving an opening date.'
            : 'Could not update the listing. Please check all fields and try again.',
    };
  }

  // Clean up replaced/removed Storage image best-effort
  const oldImgUrl =
    'image_url' in existing && typeof existing.image_url === 'string'
      ? existing.image_url
      : null;
  if (oldImgUrl && oldImgUrl !== values.image_url) {
    const oldPath = extractOpportunityImageStoragePath(oldImgUrl);
    if (oldPath) {
      await client.storage.from(OPPORTUNITY_IMAGES_BUCKET).remove([oldPath]).catch(() => {});
    }
  }

  // Replace tags cleanly
  await client.from('opportunity_tags').delete().eq('opportunity_id', id);
  if (parsed.tagIds.length > 0) {
    await client.from('opportunity_tags').insert(
      parsed.tagIds.map((tagId) => ({
        opportunity_id: id,
        tag_id: tagId,
      }))
    );
  }

  // Log status change or edit
  if (prevStatus !== nextStatus) {
    const actionMap: Record<string, string> = {
      published: 'publish_listing',
      rejected: 'reject_listing',
      expired: 'expire_listing',
      archived: 'archive_listing',
      under_review: 'review_listing',
      submitted: 'submit_listing',
      draft: 'move_to_draft',
    };
    await writeModerationLog(check.staff.accessToken, {
      actorId: check.staff.userId,
      action: actionMap[nextStatus] ?? `status_${nextStatus}`,
      targetType: 'opportunity',
      targetId: id,
      reason:
        parsed.moderationReason || `Status changed from ${prevStatus} to ${nextStatus}`,
    });
  } else {
    await writeModerationLog(check.staff.accessToken, {
      actorId: check.staff.userId,
      action: 'edit_listing',
      targetType: 'opportunity',
      targetId: id,
      reason: parsed.moderationReason || 'Updated listing details',
    });
  }

  if (verificationAction) {
    await writeModerationLog(check.staff.accessToken, {
      actorId: check.staff.userId,
      action: verificationAction,
      targetType: 'opportunity',
      targetId: id,
      reason:
        parsed.moderationReason ||
        (verificationAction === 'verify_listing'
          ? 'Verified listing after evidence review'
          : 'Removed Verified status'),
      evidenceReference: verifyRef,
    });
  }

  if (prevStatus !== 'published' && nextStatus === 'published') {
    await dispatchPublishedOpportunityNotifications(
      id,
      getAdminRequestOrigin(req)
    ).catch(() => {});
  }

  return {
    ok: true,
    data: { id: String(updated.id), slug: String(updated.slug) },
  };
}

export async function updateAdminOpportunityStatus(
  req: Request,
  id: string
): Promise<ApiResult<{ id: string; status: OpportunityStatus }>> {
  const check = await requireStaff(req);
  if (!check.ok) return check;

  if (!UUID_PATTERN.test(id)) {
    return { ok: false, status: 400, code: 'INVALID_ID', message: 'Invalid listing ID.' };
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const status =
    typeof body.status === 'string'
      ? (body.status.trim().toLowerCase() as OpportunityStatus)
      : ('' as OpportunityStatus);
  const reason =
    typeof body.reason === 'string' ? body.reason.trim().slice(0, 500) : '';

  if (!VALID_STATUSES.has(status)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_STATUS',
      message: 'Please choose a valid listing status.',
    };
  }

  const client = createSupabaseUserClient(check.staff.accessToken);
  if (!client) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Service temporarily unavailable.',
    };
  }

  const { data: existing } = await client
    .from('opportunities')
    .select('id, status, published_at')
    .eq('id', id)
    .maybeSingle();

  if (!existing) {
    return { ok: false, status: 404, code: 'NOT_FOUND', message: 'Listing not found.' };
  }

  const patch: Record<string, unknown> = { status };
  if (status === 'published' && !existing.published_at) {
    patch.published_at = new Date().toISOString();
  }

  const { error } = await client.from('opportunities').update(patch).eq('id', id);
  if (error) {
    return {
      ok: false,
      status: 400,
      code: 'STATUS_UPDATE_FAILED',
      message: 'Could not update listing status right now.',
    };
  }

  const actionMap: Record<string, string> = {
    published: 'publish_listing',
    rejected: 'reject_listing',
    expired: 'expire_listing',
    archived: 'archive_listing',
    under_review: 'review_listing',
    submitted: 'submit_listing',
    draft: 'move_to_draft',
  };

  await writeModerationLog(check.staff.accessToken, {
    actorId: check.staff.userId,
    action: actionMap[status] ?? `status_${status}`,
    targetType: 'opportunity',
    targetId: id,
    reason: reason || `Changed status from ${String(existing.status)} to ${status}`,
  });

  if (String(existing.status) !== 'published' && status === 'published') {
    await dispatchPublishedOpportunityNotifications(
      id,
      getAdminRequestOrigin(req)
    ).catch(() => {});
  }

  return { ok: true, data: { id, status } };
}

export async function listAdminReports(
  req: Request
): Promise<ApiResult<{ items: AdminReportRow[] }>> {
  const check = await requireStaff(req);
  if (!check.ok) return check;

  const client = createSupabaseUserClient(check.staff.accessToken);
  if (!client) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Service temporarily unavailable.',
    };
  }

  const statusFilter =
    typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : '';

  const buildQuery = (withDeletedFields: boolean) => {
    const selectFields = withDeletedFields
      ? `
        id, opportunity_id, reporter_id, reason, details, status, outcome, created_at,
        deleted_opportunity_title, deleted_opportunity_slug, listing_deleted, listing_deleted_at,
        opportunities ( title, slug, status )
      `
      : `
        id, opportunity_id, reporter_id, reason, details, status, outcome, created_at,
        opportunities ( title, slug, status )
      `;
    let q = client
      .from('reports')
      .select(selectFields)
      .order('created_at', { ascending: false })
      .limit(200);
    if (statusFilter && VALID_REPORT_STATUSES.has(statusFilter as ReportStatus)) {
      q = q.eq('status', statusFilter);
    }
    return q;
  };

  let { data, error } = await buildQuery(true);
  if (
    error &&
    (isMissingColumnError(error, 'listing_deleted') ||
      isMissingColumnError(error, 'deleted_opportunity_title'))
  ) {
    const fallback = await buildQuery(false);
    data = fallback.data;
    error = fallback.error;
  }

  if (error) {
    return {
      ok: false,
      status: 503,
      code: 'REPORTS_LOAD_FAILED',
      message: 'Unable to load reports right now.',
    };
  }

  const items: AdminReportRow[] = ((data ?? []) as unknown as Array<Record<string, unknown>>).map(
    (r) => {
      const opp = Array.isArray(r.opportunities) ? r.opportunities[0] : r.opportunities;
      const liveTitle =
        opp && typeof opp === 'object' && 'title' in opp
          ? String((opp as { title: unknown }).title)
          : null;
      const liveSlug =
        opp && typeof opp === 'object' && 'slug' in opp
          ? String((opp as { slug: unknown }).slug)
          : null;
      const liveStatus =
        opp && typeof opp === 'object' && 'status' in opp
          ? ((opp as { status: unknown }).status as OpportunityStatus)
          : null;
      const deletedTitle = r.deleted_opportunity_title
        ? String(r.deleted_opportunity_title)
        : null;
      const deletedSlug = r.deleted_opportunity_slug
        ? String(r.deleted_opportunity_slug)
        : null;
      const isDeleted =
        r.listing_deleted === true || (!r.opportunity_id && Boolean(deletedTitle));

      return {
        id: String(r.id),
        opportunity_id: r.opportunity_id ? String(r.opportunity_id) : null,
        reporter_id: r.reporter_id ? String(r.reporter_id) : null,
        reason: String(r.reason ?? ''),
        details: String(r.details ?? ''),
        status: r.status as ReportStatus,
        outcome: r.outcome ? String(r.outcome) : null,
        created_at: String(r.created_at),
        opportunity_title: liveTitle ?? deletedTitle,
        opportunity_slug: isDeleted ? null : liveSlug,
        opportunity_status: isDeleted ? null : liveStatus,
        listing_deleted: isDeleted,
        deleted_opportunity_title: deletedTitle,
        deleted_opportunity_slug: deletedSlug,
        listing_deleted_at: r.listing_deleted_at ? String(r.listing_deleted_at) : null,
      };
    }
  );

  return { ok: true, data: { items } };
}

export async function updateAdminReport(
  req: Request,
  id: string
): Promise<ApiResult<{ report: { id: string; status: ReportStatus; outcome: string | null } }>> {
  const check = await requireStaff(req);
  if (!check.ok) return check;

  if (!UUID_PATTERN.test(id)) {
    return { ok: false, status: 400, code: 'INVALID_ID', message: 'Invalid report ID.' };
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const status =
    typeof body.status === 'string'
      ? (body.status.trim().toLowerCase() as ReportStatus)
      : ('' as ReportStatus);
  const note =
    typeof body.note === 'string' ? body.note.trim().slice(0, 1000) : '';

  if (!VALID_REPORT_STATUSES.has(status)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_REPORT_STATUS',
      message: 'Please select a valid report outcome.',
    };
  }

  const client = createSupabaseUserClient(check.staff.accessToken);
  if (!client) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Service temporarily unavailable.',
    };
  }

  const { data, error } = await client
    .from('reports')
    .update({ status, outcome: note || null })
    .eq('id', id)
    .select('id, status, outcome')
    .maybeSingle();

  if (error || !data) {
    return {
      ok: false,
      status: 404,
      code: 'REPORT_NOT_FOUND',
      message: 'Report could not be found or updated.',
    };
  }

  const labelMap: Record<ReportStatus, string> = {
    open: 'reopen_report',
    reviewing: 'review_report',
    resolved: 'act_on_report',
    dismissed: 'dismiss_report',
  };

  await writeModerationLog(check.staff.accessToken, {
    actorId: check.staff.userId,
    action: labelMap[status],
    targetType: 'report',
    targetId: id,
    reason: note || `Marked report as ${status}`,
  });

  return {
    ok: true,
    data: {
      report: {
        id: String(data.id),
        status: data.status as ReportStatus,
        outcome: data.outcome ? String(data.outcome) : null,
      },
    },
  };
}

export async function listAdminTaxonomy(
  req: Request
): Promise<ApiResult<{ categories: AdminCategory[]; tags: AdminTag[] }>> {
  const check = await requireStaff(req);
  if (!check.ok) return check;

  const client = createSupabaseUserClient(check.staff.accessToken);
  if (!client) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Service temporarily unavailable.',
    };
  }

  const [catsRes, tagsRes] = await Promise.all([
    client
      .from('categories')
      .select('id, name, slug, description, parent_id, sort_order, is_active, created_at')
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true }),
    client
      .from('tags')
      .select('id, name, slug, tag_type, created_at')
      .order('name', { ascending: true }),
  ]);

  if (catsRes.error || tagsRes.error) {
    return {
      ok: false,
      status: 503,
      code: 'TAXONOMY_LOAD_FAILED',
      message: 'Unable to load categories and tags right now.',
    };
  }

  return {
    ok: true,
    data: {
      categories: (catsRes.data ?? []) as AdminCategory[],
      tags: (tagsRes.data ?? []) as AdminTag[],
    },
  };
}

export async function createAdminCategory(
  req: Request
): Promise<ApiResult<{ category: AdminCategory }>> {
  const check = await requireStaff(req, true);
  if (!check.ok) return check;

  const body = (req.body ?? {}) as Record<string, unknown>;
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
  const slug =
    typeof body.slug === 'string' && body.slug.trim()
      ? slugify(body.slug)
      : slugify(name);
  const description =
    typeof body.description === 'string' ? body.description.trim().slice(0, 320) : '';
  const sortOrder =
    typeof body.sort_order === 'number' && Number.isFinite(body.sort_order)
      ? Math.max(0, Math.round(body.sort_order))
      : 99;

  if (!name || !slug) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_CATEGORY',
      message: 'Category name and slug are required.',
    };
  }

  const client = createSupabaseUserClient(check.staff.accessToken);
  if (!client) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Service temporarily unavailable.',
    };
  }

  const { data, error } = await client
    .from('categories')
    .insert({
      name,
      slug,
      description,
      sort_order: sortOrder,
      is_active: body.is_active === false ? false : true,
    })
    .select('id, name, slug, description, parent_id, sort_order, is_active, created_at')
    .single();

  if (error || !data) {
    const isDup = error?.code === '23505';
    return {
      ok: false,
      status: isDup ? 409 : 400,
      code: isDup ? 'DUPLICATE_CATEGORY' : 'CATEGORY_CREATE_FAILED',
      message: isDup
        ? 'A category with that slug already exists.'
        : 'Could not add this category. Please check the fields and try again.',
    };
  }

  await writeModerationLog(check.staff.accessToken, {
    actorId: check.staff.userId,
    action: 'create_category',
    targetType: 'category',
    targetId: String(data.id),
    reason: `Added category: ${name}`,
  });

  return { ok: true, status: 201, data: { category: data as AdminCategory } };
}

export async function updateAdminCategory(
  req: Request,
  id: string
): Promise<ApiResult<{ category: AdminCategory }>> {
  const check = await requireStaff(req, true);
  if (!check.ok) return check;

  if (!UUID_PATTERN.test(id)) {
    return { ok: false, status: 400, code: 'INVALID_ID', message: 'Invalid category ID.' };
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const patch: Record<string, unknown> = {};
  const changes: string[] = [];

  if (typeof body.name === 'string') {
    const name = body.name.trim().slice(0, 80);
    if (!name) {
      return { ok: false, status: 400, code: 'INVALID_NAME', message: 'Category name cannot be empty.' };
    }
    patch.name = name;
    changes.push(`name="${name}"`);
  }

  if (typeof body.slug === 'string') {
    const slug = slugify(body.slug);
    if (!slug) {
      return { ok: false, status: 400, code: 'INVALID_SLUG', message: 'Category slug is invalid.' };
    }
    patch.slug = slug;
    changes.push(`slug="${slug}"`);
  }

  if (typeof body.description === 'string') {
    patch.description = body.description.trim().slice(0, 320);
    changes.push('description');
  }

  if (typeof body.sort_order === 'number' && Number.isFinite(body.sort_order)) {
    patch.sort_order = Math.max(0, Math.round(body.sort_order));
    changes.push(`order=${patch.sort_order}`);
  }

  if (typeof body.is_active === 'boolean') {
    patch.is_active = body.is_active;
    changes.push(body.is_active ? 'activated' : 'deactivated');
  }

  if (Object.keys(patch).length === 0) {
    return { ok: false, status: 400, code: 'NO_CHANGES', message: 'No changes provided.' };
  }

  const client = createSupabaseUserClient(check.staff.accessToken);
  if (!client) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Service temporarily unavailable.',
    };
  }

  const { data, error } = await client
    .from('categories')
    .update(patch)
    .eq('id', id)
    .select('id, name, slug, description, parent_id, sort_order, is_active, created_at')
    .maybeSingle();

  if (error || !data) {
    const isDup = error?.code === '23505';
    return {
      ok: false,
      status: isDup ? 409 : 404,
      code: isDup ? 'DUPLICATE_CATEGORY' : 'CATEGORY_UPDATE_FAILED',
      message: isDup
        ? 'Another category already uses that slug.'
        : 'Category could not be updated.',
    };
  }

  await writeModerationLog(check.staff.accessToken, {
    actorId: check.staff.userId,
    action:
      typeof body.is_active === 'boolean' && Object.keys(patch).length === 1
        ? body.is_active
          ? 'activate_category'
          : 'deactivate_category'
        : 'update_category',
    targetType: 'category',
    targetId: id,
    reason: `Updated category (${changes.join(', ')})`,
  });

  return { ok: true, data: { category: data as AdminCategory } };
}

export async function reorderAdminCategories(
  req: Request
): Promise<ApiResult<{ ok: true }>> {
  const check = await requireStaff(req, true);
  if (!check.ok) return check;

  const body = (req.body ?? {}) as { orderedIds?: unknown };
  const orderedIds = parseUuidArray(body.orderedIds);
  if (orderedIds.length === 0) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_ORDER',
      message: 'Please provide a valid list of categories to reorder.',
    };
  }

  const client = createSupabaseUserClient(check.staff.accessToken);
  if (!client) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Service temporarily unavailable.',
    };
  }

  for (let i = 0; i < orderedIds.length; i += 1) {
    const { error } = await client
      .from('categories')
      .update({ sort_order: i + 1 })
      .eq('id', orderedIds[i]);
    if (error) {
      return {
        ok: false,
        status: 400,
        code: 'REORDER_FAILED',
        message: 'Could not save the new category order.',
      };
    }
  }

  await writeModerationLog(check.staff.accessToken, {
    actorId: check.staff.userId,
    action: 'reorder_categories',
    targetType: 'category',
    targetId: orderedIds[0],
    reason: `Reordered ${orderedIds.length} categories`,
  });

  return { ok: true, data: { ok: true } };
}

export async function createAdminTag(
  req: Request
): Promise<ApiResult<{ tag: AdminTag }>> {
  const check = await requireStaff(req);
  if (!check.ok) return check;

  const body = (req.body ?? {}) as Record<string, unknown>;
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 60) : '';
  const slug =
    typeof body.slug === 'string' && body.slug.trim()
      ? slugify(body.slug)
      : slugify(name);
  const tagType =
    typeof body.tag_type === 'string' && VALID_TAG_TYPES.has(body.tag_type)
      ? body.tag_type
      : 'audience';

  if (!name || !slug) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_TAG',
      message: 'Tag name is required.',
    };
  }

  const client = createSupabaseUserClient(check.staff.accessToken);
  if (!client) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Service temporarily unavailable.',
    };
  }

  const { data, error } = await client
    .from('tags')
    .insert({ name, slug, tag_type: tagType })
    .select('id, name, slug, tag_type, created_at')
    .single();

  if (error || !data) {
    const isDup = error?.code === '23505';
    return {
      ok: false,
      status: isDup ? 409 : 400,
      code: isDup ? 'DUPLICATE_TAG' : 'TAG_CREATE_FAILED',
      message: isDup
        ? 'A tag with that slug already exists.'
        : 'Could not add this tag.',
    };
  }

  await writeModerationLog(check.staff.accessToken, {
    actorId: check.staff.userId,
    action: 'create_tag',
    targetType: 'tag',
    targetId: String(data.id),
    reason: `Added tag: ${name}`,
  });

  return { ok: true, status: 201, data: { tag: data as AdminTag } };
}

export async function updateAdminTag(
  req: Request,
  id: string
): Promise<ApiResult<{ tag: AdminTag }>> {
  const check = await requireStaff(req);
  if (!check.ok) return check;

  if (!UUID_PATTERN.test(id)) {
    return { ok: false, status: 400, code: 'INVALID_ID', message: 'Invalid tag ID.' };
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const patch: Record<string, unknown> = {};
  if (typeof body.name === 'string' && body.name.trim()) {
    patch.name = body.name.trim().slice(0, 60);
  }
  if (typeof body.tag_type === 'string' && VALID_TAG_TYPES.has(body.tag_type)) {
    patch.tag_type = body.tag_type;
  }

  if (Object.keys(patch).length === 0) {
    return { ok: false, status: 400, code: 'NO_CHANGES', message: 'No changes provided.' };
  }

  const client = createSupabaseUserClient(check.staff.accessToken);
  if (!client) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Service temporarily unavailable.',
    };
  }

  const { data, error } = await client
    .from('tags')
    .update(patch)
    .eq('id', id)
    .select('id, name, slug, tag_type, created_at')
    .maybeSingle();

  if (error || !data) {
    return { ok: false, status: 404, code: 'TAG_UPDATE_FAILED', message: 'Tag not found.' };
  }

  await writeModerationLog(check.staff.accessToken, {
    actorId: check.staff.userId,
    action: 'update_tag',
    targetType: 'tag',
    targetId: id,
    reason: `Updated tag: ${String(data.name)}`,
  });

  return { ok: true, data: { tag: data as AdminTag } };
}

export async function deleteAdminTag(
  req: Request,
  id: string
): Promise<ApiResult<{ ok: true }>> {
  const check = await requireStaff(req, true);
  if (!check.ok) return check;

  if (!UUID_PATTERN.test(id)) {
    return { ok: false, status: 400, code: 'INVALID_ID', message: 'Invalid tag ID.' };
  }

  const client = createSupabaseUserClient(check.staff.accessToken);
  if (!client) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Service temporarily unavailable.',
    };
  }

  const { error } = await client.from('tags').delete().eq('id', id);
  if (error) {
    return { ok: false, status: 400, code: 'TAG_DELETE_FAILED', message: 'Could not delete tag.' };
  }

  await writeModerationLog(check.staff.accessToken, {
    actorId: check.staff.userId,
    action: 'delete_tag',
    targetType: 'tag',
    targetId: id,
    reason: 'Deleted tag',
  });

  return { ok: true, data: { ok: true } };
}

export async function listModerationLog(
  req: Request
): Promise<ApiResult<{ items: AdminModerationLogRow[] }>> {
  // Strictly admin-only audit log view
  const check = await requireStaff(req, true);
  if (!check.ok) return check;

  const client = createSupabaseUserClient(check.staff.accessToken);
  const admin = createSupabaseAdminClient();
  if (!client || !admin) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Service temporarily unavailable.',
    };
  }

  await expireOverdueOpportunitiesIfNeeded();

  let { data, error } = await client
    .from('moderation_log')
    .select('id, actor_id, action, target_type, target_id, reason, evidence_reference, metadata, created_at')
    .order('created_at', { ascending: false })
    .limit(150);

  if (error && isMissingColumnError(error, 'metadata')) {
    const fallback = await client
      .from('moderation_log')
      .select('id, actor_id, action, target_type, target_id, reason, evidence_reference, created_at')
      .order('created_at', { ascending: false })
      .limit(150);
    data = fallback.data as typeof data;
    error = fallback.error;
  }

  if (error) {
    return {
      ok: false,
      status: 503,
      code: 'LOG_LOAD_FAILED',
      message: 'Unable to load the moderation log right now.',
    };
  }

  const rows = (data ?? []) as unknown as Array<Record<string, unknown>>;
  const actorIds = Array.from(
    new Set(rows.map((r) => (r.actor_id ? String(r.actor_id) : '')).filter(Boolean))
  );

  const profileMap = new Map<string, string>();
  const emailMap = new Map<string, string>();

  if (actorIds.length > 0) {
    const { data: profiles } = await admin
      .from('profiles')
      .select('id, display_name')
      .in('id', actorIds);

    for (const p of (profiles ?? []) as Array<{ id: string; display_name: string }>) {
      if (p.display_name?.trim()) {
        profileMap.set(p.id, p.display_name.trim());
      }
    }

    await Promise.all(
      actorIds.map(async (uid) => {
        const { data: uData } = await admin.auth.admin.getUserById(uid);
        if (uData?.user?.email) {
          emailMap.set(uid, uData.user.email);
        }
      })
    );
  }

  const items: AdminModerationLogRow[] = rows.map((r) => {
    const actorId = r.actor_id ? String(r.actor_id) : null;
    const email = actorId ? (emailMap.get(actorId) ?? null) : null;
    const displayName = actorId
      ? profileMap.get(actorId) || email || 'Staff member'
      : 'System';

    return {
      id: String(r.id),
      actor_id: actorId,
      actor_name: displayName,
      actor_email: email,
      action: String(r.action),
      target_type: String(r.target_type),
      target_id: String(r.target_id),
      reason: r.reason ? String(r.reason) : null,
      evidence_reference: r.evidence_reference ? String(r.evidence_reference) : null,
      metadata:
        r.metadata && typeof r.metadata === 'object' && !Array.isArray(r.metadata)
          ? (r.metadata as Record<string, unknown>)
          : null,
      created_at: String(r.created_at),
    };
  });

  return { ok: true, data: { items } };
}

export async function getSampleDataStatus(
  req: Request
): Promise<ApiResult<SampleDataStatus>> {
  const check = await requireStaff(req, true);
  if (!check.ok) return check;

  const client = createSupabaseUserClient(check.staff.accessToken);
  if (!client) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Service temporarily unavailable.',
    };
  }

  const { data, error } = await client
    .from('opportunities')
    .select('id, status')
    .eq('is_sample', true);

  if (error) {
    return {
      ok: false,
      status: 503,
      code: 'SAMPLE_STATUS_FAILED',
      message: 'Unable to count sample listings right now.',
    };
  }

  const rows = (data ?? []) as Array<{ id: string; status: string }>;
  const publishedSample = rows.filter((r) => r.status === 'published').length;
  const archivedSample = rows.filter((r) => r.status === 'archived').length;

  return {
    ok: true,
    data: {
      totalSample: rows.length,
      publishedSample,
      archivedSample,
      otherSample: Math.max(0, rows.length - publishedSample - archivedSample),
    },
  };
}

export async function hideAllSampleListings(
  req: Request
): Promise<ApiResult<{ affectedCount: number }>> {
  const check = await requireStaff(req, true);
  if (!check.ok) return check;

  const body = (req.body ?? {}) as { confirmText?: unknown };
  if (typeof body.confirmText !== 'string' || body.confirmText.trim() !== 'HIDE SAMPLE') {
    return {
      ok: false,
      status: 400,
      code: 'CONFIRMATION_REQUIRED',
      message: 'Please type HIDE SAMPLE to confirm hiding all sample listings.',
    };
  }

  const client = createSupabaseUserClient(check.staff.accessToken);
  if (!client) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Service temporarily unavailable.',
    };
  }

  const { data, error } = await client
    .from('opportunities')
    .update({ status: 'archived' })
    .eq('is_sample', true)
    .neq('status', 'archived')
    .select('id');

  if (error) {
    return {
      ok: false,
      status: 500,
      code: 'HIDE_SAMPLE_FAILED',
      message: 'Could not hide sample listings right now.',
    };
  }

  const affectedCount = (data ?? []).length;
  await writeModerationLog(check.staff.accessToken, {
    actorId: check.staff.userId,
    action: 'hide_sample_data',
    targetType: 'sample_batch',
    targetId: SAMPLE_BATCH_TARGET_ID,
    reason: `Archived ${affectedCount} sample listings`,
  });

  return { ok: true, data: { affectedCount } };
}

export async function deleteAllSampleListings(
  req: Request
): Promise<ApiResult<{ affectedCount: number }>> {
  const check = await requireStaff(req, true);
  if (!check.ok) return check;

  const body = (req.body ?? {}) as { confirmText?: unknown };
  if (typeof body.confirmText !== 'string' || body.confirmText.trim() !== 'DELETE SAMPLE') {
    return {
      ok: false,
      status: 400,
      code: 'CONFIRMATION_REQUIRED',
      message: 'Please type DELETE SAMPLE to confirm permanently deleting all sample listings.',
    };
  }

  const client = createSupabaseUserClient(check.staff.accessToken);
  if (!client) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Service temporarily unavailable.',
    };
  }

  const { data, error } = await client
    .from('opportunities')
    .delete()
    .eq('is_sample', true)
    .select('id');

  if (error) {
    return {
      ok: false,
      status: 500,
      code: 'DELETE_SAMPLE_FAILED',
      message: 'Could not delete sample listings right now.',
    };
  }

  const affectedCount = (data ?? []).length;
  await writeModerationLog(check.staff.accessToken, {
    actorId: check.staff.userId,
    action: 'delete_sample_data',
    targetType: 'sample_batch',
    targetId: SAMPLE_BATCH_TARGET_ID,
    reason: `Permanently deleted ${affectedCount} sample listings`,
  });

  return { ok: true, data: { affectedCount } };
}

interface OpportunityDeleteSnapshot {
  id: string;
  title: string;
  slug: string;
  status: string;
  organisationName: string;
}

function extractOrgName(raw: unknown): string {
  const org = Array.isArray(raw) ? raw[0] : raw;
  if (org && typeof org === 'object' && 'name' in org) {
    return String((org as { name: unknown }).name);
  }
  return 'Unknown organisation';
}

function buildDeleteLogReason(
  snap: OpportunityDeleteSnapshot,
  userReason: string
): string {
  const base = `Deleted “${snap.title}” (slug: ${snap.slug}, organisation: ${snap.organisationName}, status: ${snap.status})`;
  return userReason ? `${base}. Reason: ${userReason}` : base;
}

/**
 * Ensures any reports referencing listings about to be deleted keep their
 * original title and are flagged as "listing deleted" before deletion runs.
 * If reports exist and migration 010 has not been applied yet, abort with 409
 * so reports are never silently cascade-deleted.
 */
async function ensureReportsPreservedBeforeDelete(
  userClient: NonNullable<ReturnType<typeof createSupabaseUserClient>>,
  snapshots: OpportunityDeleteSnapshot[]
): Promise<{ ok: true } | { ok: false; status: number; code: string; message: string }> {
  const ids = snapshots.map((s) => s.id);
  if (ids.length === 0) return { ok: true };

  const { data: linkedReports, error: checkError } = await userClient
    .from('reports')
    .select('id, opportunity_id')
    .in('opportunity_id', ids);

  if (checkError) {
    return {
      ok: false,
      status: 503,
      code: 'REPORTS_CHECK_FAILED',
      message: 'Could not verify linked reports before deleting. Please try again.',
    };
  }

  if (!linkedReports || linkedReports.length === 0) {
    return { ok: true };
  }

  const nowIso = new Date().toISOString();
  for (const snap of snapshots) {
    const hasReports = linkedReports.some(
      (rep) => String((rep as { opportunity_id: unknown }).opportunity_id) === snap.id
    );
    if (!hasReports) continue;

    const { error: preserveError } = await userClient
      .from('reports')
      .update({
        deleted_opportunity_title: snap.title,
        deleted_opportunity_slug: snap.slug,
        listing_deleted: true,
        listing_deleted_at: nowIso,
      })
      .eq('opportunity_id', snap.id);

    if (preserveError) {
      if (
        isMissingColumnError(preserveError, 'listing_deleted') ||
        isMissingColumnError(preserveError, 'deleted_opportunity_title')
      ) {
        return {
          ok: false,
          status: 409,
          code: 'MIGRATION_REQUIRED',
          message:
            'This listing has reports attached. Please run migration 010_permanent_delete_support.sql first so reports are kept and marked “listing deleted”.',
        };
      }
      return {
        ok: false,
        status: 500,
        code: 'REPORT_PRESERVE_FAILED',
        message: 'Could not update linked reports before deleting this listing.',
      };
    }
  }

  return { ok: true };
}

export async function deleteAdminOpportunity(
  req: Request,
  id: string
): Promise<ApiResult<{ deletedId: string; title: string }>> {
  const check = await requireStaff(req, true);
  if (!check.ok) return check;

  if (!UUID_PATTERN.test(id)) {
    return { ok: false, status: 400, code: 'INVALID_ID', message: 'Invalid listing ID.' };
  }

  const body = (req.body ?? {}) as { confirmText?: unknown; reason?: unknown };
  if (typeof body.confirmText !== 'string' || body.confirmText.trim() !== 'DELETE') {
    return {
      ok: false,
      status: 400,
      code: 'CONFIRMATION_REQUIRED',
      message: 'Please type DELETE to confirm permanent deletion.',
    };
  }
  const userReason =
    typeof body.reason === 'string' ? body.reason.trim().slice(0, 300) : '';

  const client = createSupabaseUserClient(check.staff.accessToken);
  if (!client) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Service temporarily unavailable.',
    };
  }

  const { data: existing, error: fetchError } = await client
    .from('opportunities')
    .select('id, title, slug, status, organisations ( name )')
    .eq('id', id)
    .maybeSingle();

  if (fetchError) {
    return {
      ok: false,
      status: 503,
      code: 'FETCH_FAILED',
      message: 'Could not load this listing right now.',
    };
  }
  if (!existing) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Listing not found or already deleted.',
    };
  }

  const snap: OpportunityDeleteSnapshot = {
    id: String(existing.id),
    title: String(existing.title),
    slug: String(existing.slug),
    status: String(existing.status),
    organisationName: extractOrgName(existing.organisations),
  };

  const preserved = await ensureReportsPreservedBeforeDelete(client, [snap]);
  if (!preserved.ok) return preserved;

  // Delete using the caller's JWT client so database RLS enforces admin-only delete too
  const { data: deletedRows, error: deleteError } = await client
    .from('opportunities')
    .delete()
    .eq('id', id)
    .select('id');

  if (deleteError) {
    return {
      ok: false,
      status: deleteError.code === '42501' ? 403 : 500,
      code: deleteError.code === '42501' ? 'ADMIN_REQUIRED' : 'DELETE_FAILED',
      message:
        deleteError.code === '42501'
          ? 'Only administrators can permanently delete listings.'
          : 'Could not delete this listing right now.',
    };
  }

  if (!deletedRows || deletedRows.length === 0) {
    return {
      ok: false,
      status: 403,
      code: 'DELETE_DENIED',
      message: 'This listing could not be deleted. Check that you have administrator access.',
    };
  }

  await writeModerationLog(check.staff.accessToken, {
    actorId: check.staff.userId,
    action: 'delete_listing',
    targetType: 'opportunity',
    targetId: snap.id,
    reason: buildDeleteLogReason(snap, userReason),
    metadata: {
      title: snap.title,
      slug: snap.slug,
      organisation: snap.organisationName,
      status: snap.status,
      user_reason: userReason || null,
    },
  });

  return { ok: true, data: { deletedId: snap.id, title: snap.title } };
}

export async function bulkDeleteAdminOpportunities(
  req: Request
): Promise<ApiResult<{ deletedCount: number; deletedIds: string[] }>> {
  const check = await requireStaff(req, true);
  if (!check.ok) return check;

  const body = (req.body ?? {}) as {
    ids?: unknown;
    confirmText?: unknown;
    reason?: unknown;
  };
  if (typeof body.confirmText !== 'string' || body.confirmText.trim() !== 'DELETE') {
    return {
      ok: false,
      status: 400,
      code: 'CONFIRMATION_REQUIRED',
      message: 'Please type DELETE to confirm permanent deletion.',
    };
  }

  const ids = parseUuidArray(body.ids);
  if (ids.length === 0) {
    return {
      ok: false,
      status: 400,
      code: 'NO_LISTINGS_SELECTED',
      message: 'Please select at least one listing to delete.',
    };
  }
  if (ids.length > 100) {
    return {
      ok: false,
      status: 400,
      code: 'TOO_MANY_SELECTED',
      message: 'Please delete no more than 100 listings at a time.',
    };
  }

  const userReason =
    typeof body.reason === 'string' ? body.reason.trim().slice(0, 300) : '';

  const client = createSupabaseUserClient(check.staff.accessToken);
  if (!client) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Service temporarily unavailable.',
    };
  }

  const { data: existingRows, error: fetchError } = await client
    .from('opportunities')
    .select('id, title, slug, status, organisations ( name )')
    .in('id', ids);

  if (fetchError) {
    return {
      ok: false,
      status: 503,
      code: 'FETCH_FAILED',
      message: 'Could not load the selected listings right now.',
    };
  }

  const snapshots: OpportunityDeleteSnapshot[] = (
    (existingRows ?? []) as Array<Record<string, unknown>>
  ).map((row) => ({
    id: String(row.id),
    title: String(row.title),
    slug: String(row.slug),
    status: String(row.status),
    organisationName: extractOrgName(row.organisations),
  }));

  if (snapshots.length === 0) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'None of the selected listings could be found.',
    };
  }

  const preserved = await ensureReportsPreservedBeforeDelete(client, snapshots);
  if (!preserved.ok) return preserved;

  const targetIds = snapshots.map((s) => s.id);
  const { data: deletedRows, error: deleteError } = await client
    .from('opportunities')
    .delete()
    .in('id', targetIds)
    .select('id');

  if (deleteError) {
    return {
      ok: false,
      status: deleteError.code === '42501' ? 403 : 500,
      code: deleteError.code === '42501' ? 'ADMIN_REQUIRED' : 'DELETE_FAILED',
      message:
        deleteError.code === '42501'
          ? 'Only administrators can permanently delete listings.'
          : 'Could not delete the selected listings right now.',
    };
  }

  const deletedIdSet = new Set(
    (deletedRows ?? []).map((row) => String((row as { id: unknown }).id))
  );
  const deletedSnapshots = snapshots.filter((s) => deletedIdSet.has(s.id));

  for (const snap of deletedSnapshots) {
    await writeModerationLog(check.staff.accessToken, {
      actorId: check.staff.userId,
      action: 'delete_listing',
      targetType: 'opportunity',
      targetId: snap.id,
      reason: buildDeleteLogReason(snap, userReason),
      metadata: {
        title: snap.title,
        slug: snap.slug,
        organisation: snap.organisationName,
        status: snap.status,
        user_reason: userReason || null,
        bulk_delete: true,
        bulk_count: deletedSnapshots.length,
      },
    });
  }

  return {
    ok: true,
    data: {
      deletedCount: deletedSnapshots.length,
      deletedIds: deletedSnapshots.map((s) => s.id),
    },
  };
}

export async function deleteAdminOrganisation(
  req: Request,
  id: string
): Promise<ApiResult<{ deletedId: string; name: string }>> {
  const check = await requireStaff(req, true);
  if (!check.ok) return check;

  if (!UUID_PATTERN.test(id)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_ID',
      message: 'Invalid organisation ID.',
    };
  }

  const body = (req.body ?? {}) as { confirmText?: unknown; reason?: unknown };
  if (typeof body.confirmText !== 'string' || body.confirmText.trim() !== 'DELETE') {
    return {
      ok: false,
      status: 400,
      code: 'CONFIRMATION_REQUIRED',
      message: 'Please type DELETE to confirm permanent deletion.',
    };
  }
  const userReason =
    typeof body.reason === 'string' ? body.reason.trim().slice(0, 300) : '';

  const client = createSupabaseUserClient(check.staff.accessToken);
  if (!client) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Service temporarily unavailable.',
    };
  }

  const { data: org, error: orgError } = await client
    .from('organisations')
    .select('id, name, country, website')
    .eq('id', id)
    .maybeSingle();

  if (orgError) {
    return {
      ok: false,
      status: 503,
      code: 'FETCH_FAILED',
      message: 'Could not load this organisation right now.',
    };
  }
  if (!org) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Organisation not found or already deleted.',
    };
  }

  const orgName = String(org.name);

  const { count: listingCount, error: countError } = await client
    .from('opportunities')
    .select('id', { count: 'exact', head: true })
    .eq('organisation_id', id);

  if (countError) {
    return {
      ok: false,
      status: 503,
      code: 'COUNT_FAILED',
      message: 'Could not check whether this organisation has listings.',
    };
  }

  if ((listingCount ?? 0) > 0) {
    const n = listingCount ?? 0;
    return {
      ok: false,
      status: 409,
      code: 'ORGANISATION_HAS_LISTINGS',
      message: `Cannot delete “${orgName}” because it still has ${n} ${
        n === 1 ? 'listing' : 'listings'
      }. Delete or reassign those listings first.`,
    };
  }

  const { data: deletedRows, error: deleteError } = await client
    .from('organisations')
    .delete()
    .eq('id', id)
    .select('id');

  if (deleteError) {
    if (deleteError.code === '23503') {
      return {
        ok: false,
        status: 409,
        code: 'ORGANISATION_HAS_LISTINGS',
        message: `Cannot delete “${orgName}” because it still has listings linked to it. Delete or reassign those listings first.`,
      };
    }
    return {
      ok: false,
      status: deleteError.code === '42501' ? 403 : 500,
      code: deleteError.code === '42501' ? 'ADMIN_REQUIRED' : 'DELETE_FAILED',
      message:
        deleteError.code === '42501'
          ? 'Only administrators can delete organisations.'
          : 'Could not delete this organisation right now.',
    };
  }

  if (!deletedRows || deletedRows.length === 0) {
    return {
      ok: false,
      status: 403,
      code: 'DELETE_DENIED',
      message: 'This organisation could not be deleted. Check that you have administrator access.',
    };
  }

  const logBase = `Deleted organisation “${orgName}”`;
  await writeModerationLog(check.staff.accessToken, {
    actorId: check.staff.userId,
    action: 'delete_organisation',
    targetType: 'organisation',
    targetId: String(org.id),
    reason: userReason ? `${logBase}. Reason: ${userReason}` : logBase,
    metadata: {
      name: orgName,
      country: org.country ? String(org.country) : null,
      website: org.website ? String(org.website) : null,
      user_reason: userReason || null,
    },
  });

  return { ok: true, data: { deletedId: String(org.id), name: orgName } };
}

