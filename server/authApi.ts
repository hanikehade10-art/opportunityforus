import { Request } from 'express';
import {
  createSupabaseAdminClient,
  createSupabaseAnonClient,
} from './supabaseAdmin';
import { toFriendlyAuthError } from '../src/lib/authErrors';
import {
  DirectoryViewerContext,
  extractValidCategorySlugsBestEffort,
  normalizeCategorySelection,
} from './categoryPersonalisation';

export const CURRENT_TERMS_VERSION = '2026-12';

export interface NotificationPreferences {
  email_updates: boolean;
  deadline_reminders: boolean;
  push_updates: boolean;
}

export interface AuthenticatedAccountPayload {
  user: {
    id: string;
    email: string;
    emailConfirmedAt: string;
  };
  profile: {
    display_name: string;
    country: string | null;
    interests: string[];
    selected_categories: string[];
    notification_preferences: NotificationPreferences;
    skills: string[];
    professions: string[];
    preferred_locations: string[];
    education_level: string | null;
    field_of_study: string | null;
    institution: string | null;
    created_at: string | null;
    terms_accepted_at: string | null;
    privacy_accepted_at: string | null;
    terms_version: string | null;
  };
  role: 'user' | 'moderator' | 'admin';
}

export type AuthCheckResult =
  | { ok: true; data: AuthenticatedAccountPayload; accessToken: string }
  | { ok: false; status: number; code: string; message: string };

const PROFILE_SELECT_FIELDS_BASE =
  'id, display_name, country, interests, notification_preferences, skills, professions, preferred_locations, education_level, field_of_study, institution, created_at';

const PROFILE_SELECT_FIELDS_WITH_CONSENT = `${PROFILE_SELECT_FIELDS_BASE}, selected_categories, terms_accepted_at, privacy_accepted_at, terms_version`;

function isMissingOptionalProfileColumnsError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  return (
    (err.code === '42703' || err.code === 'PGRST204') &&
    /(selected_categories|terms_accepted_at|privacy_accepted_at|terms_version)/i.test(
      err.message ?? ''
    )
  );
}

function parseNotificationPreferences(raw: unknown): NotificationPreferences {
  const obj =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    email_updates: obj.email_updates === true,
    deadline_reminders: obj.deadline_reminders === true,
    push_updates: obj.push_updates === true,
  };
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    .map((x) => x.trim());
}

export type SignUpApiResult =
  | {
      ok: true;
      status: number;
      data: {
        needsVerification: boolean;
        session: { access_token: string; refresh_token: string } | null;
      };
    }
  | {
      ok: false;
      status: number;
      code: string;
      message: string;
      duplicateAccount?: boolean;
    };

export async function signUpWithConsent(
  req: Request,
  siteOrigin: string
): Promise<SignUpApiResult> {
  const body = (req.body ?? {}) as Record<string, unknown>;

  if (body.acceptedTerms !== true) {
    return {
      ok: false,
      status: 400,
      code: 'CONSENT_REQUIRED',
      message:
        'Please tick the box to agree to the Terms of Use and Privacy Policy before creating an account.',
    };
  }

  const fullName =
    typeof body.fullName === 'string' ? body.fullName.trim().slice(0, 100) : '';
  const email =
    typeof body.email === 'string'
      ? body.email.trim().toLowerCase().slice(0, 254)
      : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const country =
    typeof body.country === 'string' ? body.country.trim().slice(0, 80) : '';
  const interest =
    typeof body.interest === 'string' ? body.interest.trim().slice(0, 60) : '';
  const rawCategoryInput =
    body.selectedCategories !== undefined
      ? body.selectedCategories
      : interest
        ? [interest]
        : [];

  const categoryCheck = normalizeCategorySelection(rawCategoryInput, {
    required: true,
  });
  if (!categoryCheck.ok) {
    return {
      ok: false,
      status: 400,
      code: categoryCheck.code,
      message: categoryCheck.message,
    };
  }

  if (!fullName || !email || !password || !country) {
    return {
      ok: false,
      status: 400,
      code: 'MISSING_FIELDS',
      message: 'Please complete your full name, email, password, and country.',
    };
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_EMAIL',
      message: 'Please enter a valid email address.',
    };
  }

  if (password.length < 8) {
    return {
      ok: false,
      status: 400,
      code: 'WEAK_PASSWORD',
      message: 'Please choose a password with at least 8 characters.',
    };
  }

  const anon = createSupabaseAnonClient();
  if (!anon) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message:
        'Account registration is temporarily unavailable. Please try again shortly.',
    };
  }

  const acceptedAt = new Date().toISOString();
  const cleanOrigin = siteOrigin.replace(/\/+$/, '');

  const { data, error } = await anon.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${cleanOrigin}/auth/callback`,
      data: {
        display_name: fullName,
        country,
        selected_categories: categoryCheck.slugs,
        interests: categoryCheck.names,
        terms_accepted: true,
        terms_accepted_at: acceptedAt,
        privacy_accepted_at: acceptedAt,
        terms_version: CURRENT_TERMS_VERSION,
      },
    },
  });

  if (error) {
    const friendly = toFriendlyAuthError(error);
    const msgLower = error.message.toLowerCase();
    const isDup =
      msgLower.includes('already') || msgLower.includes('exists');
    return {
      ok: false,
      status: isDup ? 409 : 400,
      code: isDup ? 'EMAIL_EXISTS' : 'SIGNUP_FAILED',
      message: friendly,
      duplicateAccount: isDup,
    };
  }

  if (
    data.user &&
    Array.isArray(data.user.identities) &&
    data.user.identities.length === 0
  ) {
    return {
      ok: false,
      status: 409,
      code: 'EMAIL_EXISTS',
      duplicateAccount: true,
      message:
        'An account with this email address already exists. Please log in or reset your password if you forgot it.',
    };
  }

  // Ensure consent timestamp + selected_categories are recorded on profiles even if trigger predates 014
  const admin = createSupabaseAdminClient();
  if (admin && data.user?.id) {
    const { error: consentErr } = await admin
      .from('profiles')
      .update({
        selected_categories: categoryCheck.slugs,
        interests: categoryCheck.names,
        terms_accepted_at: acceptedAt,
        privacy_accepted_at: acceptedAt,
        terms_version: CURRENT_TERMS_VERSION,
      })
      .eq('id', data.user.id);

    if (consentErr && isMissingOptionalProfileColumnsError(consentErr)) {
      await admin
        .from('profiles')
        .update({
          interests: categoryCheck.names,
        })
        .eq('id', data.user.id);
    }
  }

  const confirmed = Boolean(data.user?.email_confirmed_at);
  return {
    ok: true,
    status: 201,
    data: {
      needsVerification: !confirmed,
      session:
        confirmed && data.session
          ? {
              access_token: data.session.access_token,
              refresh_token: data.session.refresh_token,
            }
          : null,
    },
  };
}

export type LoginApiResult =
  | {
      ok: true;
      data: {
        session: { access_token: string; refresh_token: string };
      };
    }
  | {
      ok: false;
      status: number;
      code: string;
      message: string;
      needsVerification?: boolean;
    };

export async function loginWithPasswordServer(
  req: Request
): Promise<LoginApiResult> {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const email =
    typeof body.email === 'string'
      ? body.email.trim().toLowerCase().slice(0, 254)
      : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!email || !password) {
    return {
      ok: false,
      status: 400,
      code: 'MISSING_CREDENTIALS',
      message: 'Please enter both your email address and password.',
    };
  }

  const anon = createSupabaseAnonClient();
  if (!anon) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Sign-in is temporarily unavailable. Please try again shortly.',
    };
  }

  const { data, error } = await anon.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    const msgLower = error.message.toLowerCase();
    const needsVerif = msgLower.includes('email not confirmed');
    const isRateLimited =
      msgLower.includes('rate limit') ||
      msgLower.includes('too many requests') ||
      msgLower.includes('429');
    return {
      ok: false,
      status: isRateLimited ? 429 : needsVerif ? 403 : 401,
      code: isRateLimited
        ? 'RATE_LIMITED'
        : needsVerif
          ? 'EMAIL_NOT_VERIFIED'
          : 'INVALID_CREDENTIALS',
      needsVerification: needsVerif,
      message: toFriendlyAuthError(error),
    };
  }

  if (!data.user?.email_confirmed_at || !data.session) {
    return {
      ok: false,
      status: 403,
      code: 'EMAIL_NOT_VERIFIED',
      needsVerification: true,
      message:
        'Please verify your email address using the link sent to your inbox before logging in.',
    };
  }

  return {
    ok: true,
    data: {
      session: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
      },
    },
  };
}

export type PasswordResetApiResult =
  | { ok: true; data: { sent: true } }
  | { ok: false; status: number; code: string; message: string };

export async function requestPasswordResetServer(
  req: Request,
  siteOrigin: string
): Promise<PasswordResetApiResult> {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const email =
    typeof body.email === 'string'
      ? body.email.trim().toLowerCase().slice(0, 254)
      : '';

  if (!email) {
    return {
      ok: false,
      status: 400,
      code: 'MISSING_EMAIL',
      message: 'Please enter the email address for your account.',
    };
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_EMAIL',
      message: 'Please enter a valid email address.',
    };
  }

  const anon = createSupabaseAnonClient();
  if (!anon) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Password reset is temporarily unavailable right now.',
    };
  }

  const cleanOrigin = siteOrigin.replace(/\/+$/, '');
  const { error } = await anon.auth.resetPasswordForEmail(email, {
    redirectTo: `${cleanOrigin}/reset-password`,
  });

  if (error) {
    const msgLower = error.message.toLowerCase();
    const isRateLimited =
      msgLower.includes('rate limit') ||
      msgLower.includes('too many requests') ||
      msgLower.includes('429');
    return {
      ok: false,
      status: isRateLimited ? 429 : 400,
      code: isRateLimited ? 'RATE_LIMITED' : 'PASSWORD_RESET_FAILED',
      message: toFriendlyAuthError(error),
    };
  }

  return { ok: true, data: { sent: true } };
}

export async function verifyAuthenticatedAccount(
  req: Request
): Promise<AuthCheckResult> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return {
      ok: false,
      status: 401,
      code: 'SESSION_REQUIRED',
      message: 'Please log in to continue.',
    };
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return {
      ok: false,
      status: 401,
      code: 'SESSION_REQUIRED',
      message: 'Please log in to continue.',
    };
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Account service is temporarily unavailable. Please try again shortly.',
    };
  }

  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData?.user) {
    return {
      ok: false,
      status: 401,
      code: 'SESSION_EXPIRED',
      message: 'Your session has expired. Please log in again to continue.',
    };
  }

  const authUser = userData.user;
  if (!authUser.email_confirmed_at) {
    return {
      ok: false,
      status: 403,
      code: 'EMAIL_NOT_VERIFIED',
      message: 'Please verify your email address before accessing your account.',
    };
  }

  const meta = (authUser.user_metadata ?? {}) as Record<string, unknown>;
  const appMeta = (authUser.app_metadata ?? {}) as Record<string, unknown>;
  const provider =
    typeof appMeta.provider === 'string'
      ? appMeta.provider.trim().toLowerCase()
      : 'email';
  const isOAuthUser = provider !== 'email';

  const rawName =
    (typeof meta.display_name === 'string' && meta.display_name.trim()) ||
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    (typeof meta.name === 'string' && meta.name.trim()) ||
    (typeof meta.user_name === 'string' && meta.user_name.trim()) ||
    '';
  const metaName = rawName;
  const metaCountry =
    typeof meta.country === 'string' && meta.country.trim()
      ? meta.country.trim()
      : null;
  const metaInterests = toStringArray(meta.interests);
  const metaSelectedCategories =
    extractValidCategorySlugsBestEffort(meta.selected_categories).length > 0
      ? extractValidCategorySlugsBestEffort(meta.selected_categories)
      : extractValidCategorySlugsBestEffort(metaInterests);

  const metaTermsAcceptedAt =
    typeof meta.terms_accepted_at === 'string' && meta.terms_accepted_at.trim()
      ? meta.terms_accepted_at.trim()
      : isOAuthUser
        ? authUser.created_at ?? new Date().toISOString()
        : null;
  const metaPrivacyAcceptedAt =
    typeof meta.privacy_accepted_at === 'string' &&
    meta.privacy_accepted_at.trim()
      ? meta.privacy_accepted_at.trim()
      : metaTermsAcceptedAt;
  const metaTermsVersion =
    typeof meta.terms_version === 'string' && meta.terms_version.trim()
      ? meta.terms_version.trim()
      : metaTermsAcceptedAt
        ? CURRENT_TERMS_VERSION
        : null;

  let extendedProfileColumnsSupported = true;
  type ProfileRowShape = Record<string, unknown> & {
    display_name?: string | null;
    country?: string | null;
    interests?: unknown;
    selected_categories?: unknown;
    notification_preferences?: unknown;
    skills?: unknown;
    professions?: unknown;
    preferred_locations?: unknown;
    education_level?: string | null;
    field_of_study?: string | null;
    institution?: string | null;
    created_at?: string | null;
    terms_accepted_at?: string | null;
    privacy_accepted_at?: string | null;
    terms_version?: string | null;
  };

  let existingProfile: ProfileRowShape | null = null;
  let profFetchErr: { code?: string; message?: string } | null = null;

  const firstFetch = await admin
    .from('profiles')
    .select(PROFILE_SELECT_FIELDS_WITH_CONSENT)
    .eq('id', authUser.id)
    .maybeSingle();

  if (firstFetch.error && isMissingOptionalProfileColumnsError(firstFetch.error)) {
    extendedProfileColumnsSupported = false;
    const fallbackFetch = await admin
      .from('profiles')
      .select(PROFILE_SELECT_FIELDS_BASE)
      .eq('id', authUser.id)
      .maybeSingle();
    existingProfile = fallbackFetch.data as ProfileRowShape | null;
    profFetchErr = fallbackFetch.error;
  } else {
    existingProfile = firstFetch.data as ProfileRowShape | null;
    profFetchErr = firstFetch.error;
  }

  if (profFetchErr) {
    return {
      ok: false,
      status: 503,
      code: 'ACCOUNT_LOAD_FAILED',
      message: 'Unable to load your account details right now.',
    };
  }

  let profile = existingProfile;
  const selectFields = extendedProfileColumnsSupported
    ? PROFILE_SELECT_FIELDS_WITH_CONSENT
    : PROFILE_SELECT_FIELDS_BASE;

  if (!profile) {
    const insertPayload: Record<string, unknown> = {
      id: authUser.id,
      display_name: metaName,
      country: metaCountry,
      interests: metaInterests,
    };
    if (extendedProfileColumnsSupported) {
      insertPayload.selected_categories = metaSelectedCategories;
      if (metaTermsAcceptedAt) {
        insertPayload.terms_accepted_at = metaTermsAcceptedAt;
        insertPayload.privacy_accepted_at = metaPrivacyAcceptedAt;
        insertPayload.terms_version = metaTermsVersion;
      }
    }

    const { data: inserted, error: insertErr } = await admin
      .from('profiles')
      .insert(insertPayload)
      .select(selectFields)
      .single();

    if (insertErr) {
      return {
        ok: false,
        status: 503,
        code: 'ACCOUNT_LOAD_FAILED',
        message: 'Unable to prepare your account right now.',
      };
    }
    profile = inserted as unknown as ProfileRowShape;
  } else {
    const needsName = !profile.display_name?.trim() && Boolean(metaName);
    const needsCountry = !profile.country && Boolean(metaCountry);
    const needsInterests =
      (!Array.isArray(profile.interests) || profile.interests.length === 0) &&
      metaInterests.length > 0;
    const existingSelected = extractValidCategorySlugsBestEffort(
      profile.selected_categories
    );
    const needsSelectedCategories =
      extendedProfileColumnsSupported &&
      existingSelected.length === 0 &&
      metaSelectedCategories.length > 0;
    const needsConsent =
      extendedProfileColumnsSupported &&
      !profile.terms_accepted_at &&
      Boolean(metaTermsAcceptedAt);

    if (
      needsName ||
      needsCountry ||
      needsInterests ||
      needsSelectedCategories ||
      needsConsent
    ) {
      const updatePayload: Record<string, unknown> = {
        display_name: needsName ? metaName : profile.display_name,
        country: needsCountry ? metaCountry : profile.country,
        interests: needsInterests ? metaInterests : profile.interests,
      };
      if (needsSelectedCategories) {
        updatePayload.selected_categories = metaSelectedCategories;
      }
      if (needsConsent) {
        updatePayload.terms_accepted_at = metaTermsAcceptedAt;
        updatePayload.privacy_accepted_at = metaPrivacyAcceptedAt;
        updatePayload.terms_version = metaTermsVersion;
      }

      const { data: updated } = await admin
        .from('profiles')
        .update(updatePayload)
        .eq('id', authUser.id)
        .select(selectFields)
        .maybeSingle();

      if (updated) {
        profile = updated as unknown as ProfileRowShape;
      }
    }
  }

  // Ensure a role row exists; strictly force 'user' if missing (never admin)
  const { data: roleRow } = await admin
    .from('user_roles')
    .select('role')
    .eq('user_id', authUser.id)
    .maybeSingle();

  let role: 'user' | 'moderator' | 'admin' = 'user';
  if (!roleRow) {
    await admin
      .from('user_roles')
      .upsert(
        { user_id: authUser.id, role: 'user' },
        { onConflict: 'user_id', ignoreDuplicates: true }
      );
    role = 'user';
  } else if (
    roleRow.role === 'user' ||
    roleRow.role === 'moderator' ||
    roleRow.role === 'admin'
  ) {
    role = roleRow.role;
  }

  const finalInterests =
    toStringArray(profile?.interests).length > 0
      ? toStringArray(profile?.interests)
      : metaInterests;

  const dbSelectedCategories = extractValidCategorySlugsBestEffort(
    profile?.selected_categories
  );
  const finalSelectedCategories =
    dbSelectedCategories.length > 0
      ? dbSelectedCategories
      : extendedProfileColumnsSupported
        ? metaSelectedCategories
        : extractValidCategorySlugsBestEffort(finalInterests);

  return {
    ok: true,
    accessToken: token,
    data: {
      user: {
        id: authUser.id,
        email: authUser.email ?? '',
        emailConfirmedAt: authUser.email_confirmed_at,
      },
      profile: {
        display_name: profile?.display_name ?? metaName,
        country: profile?.country ?? metaCountry,
        interests: finalInterests,
        selected_categories: finalSelectedCategories,
        notification_preferences: parseNotificationPreferences(
          profile?.notification_preferences
        ),
        skills: toStringArray(profile?.skills),
        professions: toStringArray(profile?.professions),
        preferred_locations: toStringArray(profile?.preferred_locations),
        education_level:
          typeof profile?.education_level === 'string' &&
          profile.education_level.trim()
            ? profile.education_level.trim()
            : null,
        field_of_study:
          typeof profile?.field_of_study === 'string' &&
          profile.field_of_study.trim()
            ? profile.field_of_study.trim()
            : null,
        institution:
          typeof profile?.institution === 'string' &&
          profile.institution.trim()
            ? profile.institution.trim()
            : null,
        created_at: profile?.created_at ?? null,
        terms_accepted_at:
          typeof profile?.terms_accepted_at === 'string'
            ? profile.terms_accepted_at
            : metaTermsAcceptedAt,
        privacy_accepted_at:
          typeof profile?.privacy_accepted_at === 'string'
            ? profile.privacy_accepted_at
            : metaPrivacyAcceptedAt,
        terms_version:
          typeof profile?.terms_version === 'string'
            ? profile.terms_version
            : metaTermsVersion,
      },
      role,
    },
  };
}

/**
 * Resolves the authenticated caller on public/mixed directory endpoints
 * without blocking anonymous browsing when no Authorization header is sent.
 */
export async function resolveOptionalViewer(
  req: Request
): Promise<DirectoryViewerContext | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const result = await verifyAuthenticatedAccount(req);
  if (!result.ok) {
    return null;
  }
  return {
    userId: result.data.user.id,
    role: result.data.role,
    accessToken: result.accessToken,
    selectedCategories: result.data.profile.selected_categories,
  };
}
