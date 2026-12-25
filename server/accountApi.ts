import { Request } from 'express';
import { verifyAuthenticatedAccount } from './authApi';
import {
  createSupabaseAdminClient,
  createSupabaseAnonClient,
  createSupabaseUserClient,
} from './supabaseAdmin';
import {
  RawOpportunityRow,
  SUMMARY_SELECT,
  SUMMARY_SELECT_BASE,
  isMissingOptionalSchemaColumnError,
  mapSummary,
} from './opportunitiesApi';

export type AccountApiResult<T> =
  | { ok: true; status?: number; data: T }
  | { ok: false; status: number; code: string; message: string };

export const FRESH_LOGIN_WINDOW_MS = 10 * 60 * 1000;

export function isRecentSignIn(
  lastSignInAt: string | null | undefined,
  nowMs = Date.now(),
  windowMs = FRESH_LOGIN_WINDOW_MS
): boolean {
  if (!lastSignInAt || typeof lastSignInAt !== 'string') return false;
  const parsed = Date.parse(lastSignInAt);
  if (Number.isNaN(parsed)) return false;
  const age = nowMs - parsed;
  return age >= -60_000 && age <= windowMs;
}

function getJwtIssuedAtMs(token: string): number | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const jsonStr = Buffer.from(base64, 'base64').toString('utf8');
    const payload = JSON.parse(jsonStr) as { iat?: unknown };
    if (typeof payload.iat === 'number' && Number.isFinite(payload.iat)) {
      return payload.iat * 1000;
    }
    return null;
  } catch {
    return null;
  }
}

export interface ExportedSavedItem {
  saved_at: string;
  opportunity_id: string;
  slug: string;
  title: string;
  summary: string;
  organisation: string | null;
  category: string | null;
  format: string;
  location_text: string;
  deadline_at: string | null;
  is_rolling: boolean;
  status: string;
  url: string;
  apply_url?: string;
  source_url?: string;
}

export interface AccountDataExportPayload {
  exported_at: string;
  platform: string;
  account: {
    id: string;
    email: string;
    email_confirmed_at: string;
    role: string;
    created_at: string | null;
  };
  profile: {
    display_name: string;
    country: string | null;
    education_level: string | null;
    field_of_study: string | null;
    institution: string | null;
    terms_accepted_at: string | null;
    privacy_accepted_at: string | null;
    terms_version: string | null;
  };
  interests_and_preferences: {
    selected_categories: string[];
    interests: string[];
    notification_preferences: {
      email_updates: boolean;
      deadline_reminders: boolean;
      push_updates: boolean;
    };
    skills: string[];
    professions: string[];
    preferred_locations: string[];
  };
  saved_items_count: number;
  saved_items: ExportedSavedItem[];
}

export async function exportMyAccountData(
  req: Request,
  siteOrigin: string
): Promise<
  AccountApiResult<{
    filename: string;
    payload: AccountDataExportPayload;
  }>
> {
  const auth = await verifyAuthenticatedAccount(req);
  if (!auth.ok) {
    return auth;
  }

  const userClient = createSupabaseUserClient(auth.accessToken);
  if (!userClient) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Unable to export your data right now. Please try again shortly.',
    };
  }

  const selectWithOpens = `saved_at, opportunities ( ${SUMMARY_SELECT}, apply_url, source_url )`;
  const selectBase = `saved_at, opportunities ( ${SUMMARY_SELECT_BASE}, apply_url, source_url )`;

  let { data: savedRows, error: savedErr } = await userClient
    .from('saved_opportunities')
    .select(selectWithOpens)
    .eq('user_id', auth.data.user.id)
    .order('saved_at', { ascending: false });

  if (savedErr && isMissingOptionalSchemaColumnError(savedErr)) {
    const fallback = await userClient
      .from('saved_opportunities')
      .select(selectBase)
      .eq('user_id', auth.data.user.id)
      .order('saved_at', { ascending: false });
    savedRows = fallback.data as typeof savedRows;
    savedErr = fallback.error;
  }

  if (savedErr) {
    return {
      ok: false,
      status: 503,
      code: 'EXPORT_FAILED',
      message: 'Could not load your saved items for export. Please try again.',
    };
  }

  const cleanOrigin = siteOrigin.replace(/\/+$/, '');
  const savedItems: ExportedSavedItem[] = [];

  for (const rawEntry of (savedRows ?? []) as unknown as Array<{
    saved_at: string;
    opportunities:
      | (RawOpportunityRow & { apply_url?: string; source_url?: string })
      | (RawOpportunityRow & { apply_url?: string; source_url?: string })[]
      | null;
  }>) {
    const oppRaw = Array.isArray(rawEntry.opportunities)
      ? rawEntry.opportunities[0]
      : rawEntry.opportunities;
    if (!oppRaw) continue;
    const summary = mapSummary(oppRaw);
    savedItems.push({
      saved_at: rawEntry.saved_at,
      opportunity_id: summary.id,
      slug: summary.slug,
      title: summary.title,
      summary: summary.summary,
      organisation: summary.organisation?.name ?? null,
      category: summary.category?.name ?? null,
      format: summary.format,
      location_text: summary.location_text,
      deadline_at: summary.deadline_at,
      is_rolling: summary.is_rolling,
      status: summary.labels.isExpired
        ? 'expired'
        : summary.status ?? 'published',
      url: `${cleanOrigin}/opportunities/${summary.slug}`,
      apply_url: oppRaw.apply_url,
      source_url: oppRaw.source_url,
    });
  }

  const nowIso = new Date().toISOString();
  const dateStamp = nowIso.slice(0, 10);

  return {
    ok: true,
    data: {
      filename: `opportunityforus-my-data-${dateStamp}.json`,
      payload: {
        exported_at: nowIso,
        platform: 'OpportunityForUs (OFU)',
        account: {
          id: auth.data.user.id,
          email: auth.data.user.email,
          email_confirmed_at: auth.data.user.emailConfirmedAt,
          role: auth.data.role,
          created_at: auth.data.profile.created_at,
        },
        profile: {
          display_name: auth.data.profile.display_name,
          country: auth.data.profile.country,
          education_level: auth.data.profile.education_level,
          field_of_study: auth.data.profile.field_of_study,
          institution: auth.data.profile.institution,
          terms_accepted_at: auth.data.profile.terms_accepted_at,
          privacy_accepted_at: auth.data.profile.privacy_accepted_at,
          terms_version: auth.data.profile.terms_version,
        },
        interests_and_preferences: {
          selected_categories: auth.data.profile.selected_categories,
          interests: auth.data.profile.interests,
          notification_preferences: auth.data.profile.notification_preferences,
          skills: auth.data.profile.skills,
          professions: auth.data.profile.professions,
          preferred_locations: auth.data.profile.preferred_locations,
        },
        saved_items_count: savedItems.length,
        saved_items: savedItems,
      },
    },
  };
}

export function validateDeleteAccountInput(input: {
  confirmText?: unknown;
  password?: unknown;
}): { ok: true; password: string } | { ok: false; code: string; message: string } {
  const confirmText =
    typeof input.confirmText === 'string' ? input.confirmText.trim() : '';
  if (confirmText !== 'DELETE') {
    return {
      ok: false,
      code: 'CONFIRMATION_REQUIRED',
      message: 'Please type DELETE to confirm permanent deletion of your account.',
    };
  }
  const password = typeof input.password === 'string' ? input.password : '';
  return { ok: true, password };
}

export function canAdminDeleteOwnAccount(
  role: string,
  otherAdminCount: number
): boolean {
  if (role !== 'admin') return true;
  return Number.isFinite(otherAdminCount) && otherAdminCount > 0;
}

function isMissingModerationLogMetadataError(
  error: { code?: string; message?: string; details?: string } | null | undefined
): boolean {
  if (!error) return false;
  const msg = `${error.message ?? ''} ${error.details ?? ''}`.toLowerCase();
  return (
    (error.code === '42703' || error.code === 'PGRST204') &&
    msg.includes('metadata')
  );
}

export async function deleteMyAccount(
  req: Request
): Promise<AccountApiResult<{ deleted: true }>> {
  const auth = await verifyAuthenticatedAccount(req);
  if (!auth.ok) {
    return auth;
  }

  const body = (req.body ?? {}) as {
    confirmText?: unknown;
    password?: unknown;
  };
  const validated = validateDeleteAccountInput(body);
  if (!validated.ok) {
    return {
      ok: false,
      status: 400,
      code: validated.code,
      message: validated.message,
    };
  }

  const admin = createSupabaseAdminClient();
  const anon = createSupabaseAnonClient();
  if (!admin || !anon) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Account deletion is temporarily unavailable. Please try again shortly.',
    };
  }

  const { data: userLookup, error: userLookupErr } = await admin.auth.getUser(
    auth.accessToken
  );
  if (userLookupErr || !userLookup?.user) {
    return {
      ok: false,
      status: 401,
      code: 'SESSION_EXPIRED',
      message: 'Your session has expired. Please log in again to continue.',
    };
  }

  const authUser = userLookup.user;
  const userId = authUser.id;
  const userEmail = (authUser.email ?? '').trim().toLowerCase();

  // Require either a verified password OR a fresh login within the last 10 minutes
  if (validated.password.length > 0) {
    if (!userEmail) {
      return {
        ok: false,
        status: 400,
        code: 'NO_EMAIL_FOR_PASSWORD',
        message: 'Could not verify password for this account. Please sign in again to continue.',
      };
    }

    const { data: pwCheck, error: pwErr } = await anon.auth.signInWithPassword({
      email: userEmail,
      password: validated.password,
    });

    if (pwErr || !pwCheck?.user || pwCheck.user.id !== userId) {
      return {
        ok: false,
        status: 403,
        code: 'INVALID_PASSWORD',
        message: 'The password you entered is incorrect. Please check it and try again.',
      };
    }
  } else {
    const nowMs = Date.now();
    const recentSignIn = isRecentSignIn(authUser.last_sign_in_at, nowMs);
    const tokenIatMs = getJwtIssuedAtMs(auth.accessToken);
    const freshToken =
      tokenIatMs !== null &&
      nowMs - tokenIatMs >= -60_000 &&
      nowMs - tokenIatMs <= FRESH_LOGIN_WINDOW_MS;

    if (!recentSignIn || !freshToken) {
      return {
        ok: false,
        status: 403,
        code: 'REAUTH_REQUIRED',
        message:
          'For your security, please enter your password or sign in again before deleting your account.',
      };
    }
  }

  // Prevent the last admin from deleting their own account
  if (auth.data.role === 'admin') {
    const { count: otherAdminCount, error: adminCountErr } = await admin
      .from('user_roles')
      .select('user_id', { count: 'exact', head: true })
      .eq('role', 'admin')
      .neq('user_id', userId);

    if (adminCountErr) {
      return {
        ok: false,
        status: 503,
        code: 'ADMIN_CHECK_FAILED',
        message:
          'Could not verify administrator accounts right now. Please try again.',
      };
    }

    if (!canAdminDeleteOwnAccount(auth.data.role, otherAdminCount ?? 0)) {
      return {
        ok: false,
        status: 409,
        code: 'LAST_ADMIN_CANNOT_DELETE',
        message:
          'You cannot delete your account because you are the last admin. Please assign another admin first.',
      };
    }
  }

  // Keep any reports submitted by this account while explicitly removing their identity
  const { data: anonymisedReports, error: reportAnonErr } = await admin
    .from('reports')
    .update({ reporter_id: null })
    .eq('reporter_id', userId)
    .select('id');
  if (reportAnonErr) {
    return {
      ok: false,
      status: 500,
      code: 'ANONYMISE_REPORTS_FAILED',
      message:
        'Could not clear your identity from submitted reports right now. Please try again.',
    };
  }
  const anonymisedReportCount = Array.isArray(anonymisedReports)
    ? anonymisedReports.length
    : 0;

  // Explicitly remove saved items, profile, and roles before deleting the auth sign-in user
  const { data: removedSavedRows, error: savedDelErr } = await admin
    .from('saved_opportunities')
    .delete()
    .eq('user_id', userId)
    .select('opportunity_id');
  if (savedDelErr) {
    return {
      ok: false,
      status: 500,
      code: 'DELETE_SAVED_FAILED',
      message: 'Could not remove your saved items right now. Please try again.',
    };
  }
  const savedRemovedCount = Array.isArray(removedSavedRows)
    ? removedSavedRows.length
    : 0;

  // Clean up push notification subscriptions if table exists (ignore 42P01 pre-014)
  await admin.from('push_subscriptions').delete().eq('user_id', userId);

  const { error: profileDelErr } = await admin
    .from('profiles')
    .delete()
    .eq('id', userId);
  if (profileDelErr) {
    return {
      ok: false,
      status: 500,
      code: 'DELETE_PROFILE_FAILED',
      message: 'Could not remove your profile right now. Please try again.',
    };
  }

  const { error: roleDelErr } = await admin
    .from('user_roles')
    .delete()
    .eq('user_id', userId);
  if (roleDelErr) {
    return {
      ok: false,
      status: 500,
      code: 'DELETE_ROLE_FAILED',
      message: 'Could not remove your account role right now. Please try again.',
    };
  }

  const { error: authDelErr } = await admin.auth.admin.deleteUser(userId);
  if (authDelErr) {
    return {
      ok: false,
      status: 500,
      code: 'DELETE_AUTH_FAILED',
      message: 'Could not delete your sign-in account right now. Please try again.',
    };
  }

  // Record a PII-free audit entry in moderation_log
  const logBase = {
    actor_id: null,
    action: 'account_deleted',
    target_type: 'account',
    target_id: userId,
    reason: `Account permanently deleted by its owner (previous role: ${auth.data.role}).`,
  };
  const { error: logErr } = await admin.from('moderation_log').insert({
    ...logBase,
    metadata: {
      self_deleted: true,
      previous_role: auth.data.role,
      saved_items_removed: savedRemovedCount,
      reports_anonymised: anonymisedReportCount,
    },
  });
  if (logErr && isMissingModerationLogMetadataError(logErr)) {
    await admin.from('moderation_log').insert(logBase);
  }

  return { ok: true, data: { deleted: true } };
}
