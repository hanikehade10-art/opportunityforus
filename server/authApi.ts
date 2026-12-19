import { Request } from 'express';
import { createSupabaseAdminClient } from './supabaseAdmin';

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
    skills: string[];
    professions: string[];
    preferred_locations: string[];
    education_level: string | null;
    field_of_study: string | null;
    institution: string | null;
    created_at: string | null;
  };
  role: 'user' | 'moderator' | 'admin';
}

export type AuthCheckResult =
  | { ok: true; data: AuthenticatedAccountPayload; accessToken: string }
  | { ok: false; status: number; code: string; message: string };

const PROFILE_SELECT_FIELDS =
  'id, display_name, country, interests, skills, professions, preferred_locations, education_level, field_of_study, institution, created_at';

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    .map((x) => x.trim());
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

  // Ensure profile exists & stays in sync if metadata was saved at signup
  const { data: existingProfile, error: profFetchErr } = await admin
    .from('profiles')
    .select(PROFILE_SELECT_FIELDS)
    .eq('id', authUser.id)
    .maybeSingle();

  if (profFetchErr) {
    return {
      ok: false,
      status: 503,
      code: 'ACCOUNT_LOAD_FAILED',
      message: 'Unable to load your account details right now.',
    };
  }

  let profile = existingProfile;
  if (!profile) {
    const { data: inserted, error: insertErr } = await admin
      .from('profiles')
      .insert({
        id: authUser.id,
        display_name: metaName,
        country: metaCountry,
        interests: metaInterests,
      })
      .select(PROFILE_SELECT_FIELDS)
      .single();

    if (insertErr) {
      return {
        ok: false,
        status: 503,
        code: 'ACCOUNT_LOAD_FAILED',
        message: 'Unable to prepare your account right now.',
      };
    }
    profile = inserted;
  } else {
    const needsName = !profile.display_name?.trim() && Boolean(metaName);
    const needsCountry = !profile.country && Boolean(metaCountry);
    const needsInterests =
      (!Array.isArray(profile.interests) || profile.interests.length === 0) &&
      metaInterests.length > 0;

    if (needsName || needsCountry || needsInterests) {
      const { data: updated } = await admin
        .from('profiles')
        .update({
          display_name: needsName ? metaName : profile.display_name,
          country: needsCountry ? metaCountry : profile.country,
          interests: needsInterests ? metaInterests : profile.interests,
        })
        .eq('id', authUser.id)
        .select(PROFILE_SELECT_FIELDS)
        .maybeSingle();

      if (updated) {
        profile = updated;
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
        interests: toStringArray(profile?.interests).length > 0
          ? toStringArray(profile?.interests)
          : metaInterests,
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
      },
      role,
    },
  };
}
