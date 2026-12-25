import {
  createSupabaseAdminClient,
  createSupabaseAnonClient,
  getSupabaseServerConfigStatus,
} from './supabaseAdmin';

export interface AuthVerificationCheck {
  name: string;
  passed: boolean;
  detail: string;
}

export async function runLiveAuthVerification(
  baseUrl = 'http://127.0.0.1:3000'
): Promise<AuthVerificationCheck[]> {
  const status = getSupabaseServerConfigStatus();
  if (!status.isConfigured) {
    throw new Error('Authentication server configuration is incomplete.');
  }

  const admin = createSupabaseAdminClient();
  const anon = createSupabaseAnonClient();
  if (!admin || !anon) {
    throw new Error('Unable to initialize auth clients.');
  }

  const checks: AuthVerificationCheck[] = [];
  const runSuffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  // Use a real-looking domain without triggering outbound bounces on built-in SMTP
  const testEmail = `ofu-verify-${runSuffix}@opportunityforus.tech`;
  const initialPassword = `OfuTest!${runSuffix}`;
  const updatedPassword = `OfuNewPass!${runSuffix}`;
  let createdUserId: string | null = null;

  try {
    // 1. Create unconfirmed signup user (fires handle_new_user DB trigger) with attempted admin metadata injection
    const createRes = await admin.auth.admin.createUser({
      email: testEmail,
      password: initialPassword,
      email_confirm: false,
      user_metadata: {
        display_name: 'Auth Test Member',
        country: 'Nigeria',
        interests: ['Trades and services'],
        role: 'admin', // Must never grant admin
      },
    });

    if (createRes.error || !createRes.data.user) {
      checks.push({
        name: '1. Signup creates profile + normal user role (never admin)',
        passed: false,
        detail: createRes.error?.message || 'User creation failed.',
      });
      return checks;
    }

    createdUserId = createRes.data.user.id;
    const isUnconfirmedInitially = !createRes.data.user.email_confirmed_at;

    const [{ data: profileRow }, { data: roleRow }] = await Promise.all([
      admin
        .from('profiles')
        .select('id, display_name, country, interests')
        .eq('id', createdUserId)
        .maybeSingle(),
      admin
        .from('user_roles')
        .select('user_id, role')
        .eq('user_id', createdUserId)
        .maybeSingle(),
    ]);

    const profileCreated = Boolean(profileRow && profileRow.id === createdUserId);
    const roleIsUserOnly = roleRow?.role === 'user';

    checks.push({
      name: '1. Signup creates profile + normal user role (never admin)',
      passed: profileCreated && roleIsUserOnly && isUnconfirmedInitially,
      detail: `profileCreated=${profileCreated}, role=${roleRow?.role ?? 'none'}, unconfirmedInitially=${isUnconfirmedInitially}`,
    });

    // 2. Unverified & unauthenticated blocking check
    const unverifiedSignIn = await anon.auth.signInWithPassword({
      email: testEmail,
      password: initialPassword,
    });
    const unauthMeRes = await fetch(`${baseUrl}/api/auth/me`);

    checks.push({
      name: '2. Unverified and logged-out users are blocked from protected features',
      passed: Boolean(unverifiedSignIn.error) && unauthMeRes.status === 401,
      detail: `unverifiedLoginBlocked=${Boolean(unverifiedSignIn.error)}, unauthMeStatus=${unauthMeRes.status}`,
    });

    // 3. Real email verification link generation + OTP verification + duplicate signup check
    const signupLinkRes = await admin.auth.admin.generateLink({
      type: 'signup',
      email: testEmail,
      password: initialPassword,
    });
    const signupTokenHash = signupLinkRes.data?.properties?.hashed_token;
    if (!signupTokenHash) {
      throw new Error('Could not generate verification token for test user.');
    }

    const verifyRes = await anon.auth.verifyOtp({
      token_hash: signupTokenHash,
      type: 'signup',
    });

    const verifiedConfirmedAt = Boolean(verifyRes.data.user?.email_confirmed_at);

    // Attempt duplicate signup for already-confirmed email
    const duplicateSignup = await anon.auth.signUp({
      email: testEmail,
      password: initialPassword,
    });
    const duplicateBlocked =
      Boolean(duplicateSignup.error) ||
      (Array.isArray(duplicateSignup.data.user?.identities) &&
        duplicateSignup.data.user.identities.length === 0);

    checks.push({
      name: '3. Real verification token confirms email and duplicate signup is blocked',
      passed: !verifyRes.error && verifiedConfirmedAt && duplicateBlocked,
      detail: `verified=${verifiedConfirmedAt}, duplicateBlocked=${duplicateBlocked}`,
    });

    await anon.auth.signOut();

    // 4. Verified login + wrong password rejection + protected /api/auth/me check
    const wrongPassRes = await anon.auth.signInWithPassword({
      email: testEmail,
      password: 'WrongPassword123!',
    });

    const loginRes = await anon.auth.signInWithPassword({
      email: testEmail,
      password: initialPassword,
    });

    const accessToken = loginRes.data.session?.access_token;
    let meStatus = 0;
    let meRole = '';
    let meName = '';
    if (accessToken) {
      const meResp = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      meStatus = meResp.status;
      if (meResp.ok) {
        const payload = (await meResp.json()) as {
          role: string;
          profile: { display_name: string };
        };
        meRole = payload.role;
        meName = payload.profile.display_name;
      }
    }

    checks.push({
      name: '4. Verified login works, invalid password fails, and /api/auth/me succeeds',
      passed:
        Boolean(wrongPassRes.error) &&
        !loginRes.error &&
        Boolean(accessToken) &&
        meStatus === 200 &&
        meRole === 'user',
      detail: `wrongPassRejected=${Boolean(wrongPassRes.error)}, loginOk=${!loginRes.error}, meStatus=${meStatus}, role=${meRole}, name="${meName}"`,
    });

    // 5. Logout + Password reset link verification + new password login
    await anon.auth.signOut();
    const { data: postLogoutSession } = await anon.auth.getSession();

    const recoveryLinkRes = await admin.auth.admin.generateLink({
      type: 'recovery',
      email: testEmail,
    });
    const recoveryTokenHash = recoveryLinkRes.data?.properties?.hashed_token;
    if (!recoveryTokenHash) {
      throw new Error('Could not generate recovery token for test user.');
    }

    const recoveryVerifyRes = await anon.auth.verifyOtp({
      token_hash: recoveryTokenHash,
      type: 'recovery',
    });

    const updatePassRes = await anon.auth.updateUser({
      password: updatedPassword,
    });

    await anon.auth.signOut();

    const oldPassLogin = await anon.auth.signInWithPassword({
      email: testEmail,
      password: initialPassword,
    });
    const newPassLogin = await anon.auth.signInWithPassword({
      email: testEmail,
      password: updatedPassword,
    });

    checks.push({
      name: '5. Logout clears session and password reset updates credentials cleanly',
      passed:
        !postLogoutSession.session &&
        !recoveryVerifyRes.error &&
        !updatePassRes.error &&
        Boolean(oldPassLogin.error) &&
        !newPassLogin.error,
      detail: `logoutCleared=${!postLogoutSession.session}, recoveryVerified=${!recoveryVerifyRes.error}, passwordUpdated=${!updatePassRes.error}, oldPassBlocked=${Boolean(oldPassLogin.error)}, newPassLogin=${!newPassLogin.error}`,
    });

    // 6. Server refuses sign-up without Terms & Privacy consent
    const consentRejectedRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'No Consent User',
        email: `noconsent-${runSuffix}@opportunityforus.tech`,
        password: initialPassword,
        country: 'Nigeria',
        acceptedTerms: false,
      }),
    });
    const consentRejectedJson = (await consentRejectedRes
      .json()
      .catch(() => ({}))) as { code?: string };

    checks.push({
      name: '6. Server refuses email sign-up without Terms & Privacy consent',
      passed:
        consentRejectedRes.status === 400 &&
        consentRejectedJson.code === 'CONSENT_REQUIRED',
      detail: `status=${consentRejectedRes.status}, code=${consentRejectedJson.code ?? 'none'}`,
    });

    await anon.auth.signOut();
    return checks;
  } finally {
    if (createdUserId) {
      await admin.auth.admin.deleteUser(createdUserId).catch(() => undefined);
    }
  }
}
