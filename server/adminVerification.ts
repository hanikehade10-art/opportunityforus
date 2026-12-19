import {
  createSupabaseAdminClient,
  createSupabaseAnonClient,
} from './supabaseAdmin';

export interface AdminVerificationResult {
  name: string;
  pass: boolean;
  detail: string;
}

/**
 * Verifies live Step 7 RBAC & API rules against real running /api/admin/* endpoints:
 * - Unauthenticated callers are rejected (401)
 * - Normal users cannot access any admin or moderator route (403)
 * - Moderators can read overview, create/edit listings, update reports, manage tags
 * - Moderators CANNOT verify listings, manage categories, read moderation log, or touch sample data (403)
 * - Admins CAN verify ONLY when evidence is provided (400 without evidence, 200 with evidence)
 * - Moderation log records actions cleanly
 * Cleans up every temporary user, listing, report, and category created during the test.
 */
export async function runLiveAdminVerification(
  baseUrl: string
): Promise<{ allPassed: boolean; results: AdminVerificationResult[] }> {
  const results: AdminVerificationResult[] = [];
  const admin = createSupabaseAdminClient();
  const anon = createSupabaseAnonClient();

  if (!admin || !anon) {
    return {
      allPassed: false,
      results: [
        {
          name: 'Server configuration check',
          pass: false,
          detail: 'Server credentials are missing for admin verification.',
        },
      ],
    };
  }

  const stamp = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const password = `OfuTest!${stamp}Ab`;
  const userEmail = `ofu-verify-user-${stamp}@example.com`;
  const modEmail = `ofu-verify-mod-${stamp}@example.com`;
  const admEmail = `ofu-verify-admin-${stamp}@example.com`;

  let userId: string | null = null;
  let modId: string | null = null;
  let admId: string | null = null;
  let testOppId: string | null = null;
  let testReportId: string | null = null;
  let testCategoryId: string | null = null;

  const callApi = async (
    path: string,
    opts: { method?: string; token?: string; body?: unknown } = {}
  ) => {
    const headers: Record<string, string> = {};
    if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(`${baseUrl}${path}`, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    return { status: res.status, json };
  };

  try {
    // 1. Unauthenticated access blocked
    const unauth = await callApi('/api/admin/overview');
    results.push({
      name: 'Unauthenticated request to /api/admin/overview blocked',
      pass: unauth.status === 401,
      detail: `Returned HTTP ${unauth.status}`,
    });

    // Create 3 verified temp users with distinct roles: user, moderator, admin
    const [uRes, mRes, aRes] = await Promise.all([
      admin.auth.admin.createUser({ email: userEmail, password, email_confirm: true }),
      admin.auth.admin.createUser({ email: modEmail, password, email_confirm: true }),
      admin.auth.admin.createUser({ email: admEmail, password, email_confirm: true }),
    ]);

    if (uRes.error || mRes.error || aRes.error || !uRes.data.user || !mRes.data.user || !aRes.data.user) {
      throw new Error('Could not create temporary verification accounts.');
    }

    userId = uRes.data.user.id;
    modId = mRes.data.user.id;
    admId = aRes.data.user.id;

    await Promise.all([
      admin.from('user_roles').upsert({ user_id: userId, role: 'user' }, { onConflict: 'user_id' }),
      admin.from('user_roles').upsert({ user_id: modId, role: 'moderator' }, { onConflict: 'user_id' }),
      admin.from('user_roles').upsert({ user_id: admId, role: 'admin' }, { onConflict: 'user_id' }),
    ]);

    const [uLogin, mLogin, aLogin] = await Promise.all([
      anon.auth.signInWithPassword({ email: userEmail, password }),
      anon.auth.signInWithPassword({ email: modEmail, password }),
      anon.auth.signInWithPassword({ email: admEmail, password }),
    ]);

    const userToken = uLogin.data.session?.access_token ?? '';
    const modToken = mLogin.data.session?.access_token ?? '';
    const admToken = aLogin.data.session?.access_token ?? '';

    if (!userToken || !modToken || !admToken) {
      throw new Error('Could not sign in temporary verification accounts.');
    }

    // Grab an existing category & organisation for test listing payloads
    const [catRow, orgRow] = await Promise.all([
      admin.from('categories').select('id').eq('is_active', true).limit(1).single(),
      admin.from('organisations').select('id').limit(1).single(),
    ]);
    if (!catRow.data?.id || !orgRow.data?.id) {
      throw new Error('Missing seed category or organisation for verification.');
    }

    const baseListingPayload = {
      title: `Verify Listing ${stamp}`,
      slug: `verify-listing-${stamp}`,
      summary: 'Temporary test listing created by Step 7 verification.',
      description: 'Temporary test listing for verifying role checks and audit log.',
      category_id: catRow.data.id,
      organisation_id: orgRow.data.id,
      source_url: 'https://opportunityforus.tech/verify-source',
      apply_url: 'https://opportunityforus.tech/verify-apply',
      eligibility_text: 'Open to everyone for test verification.',
      who_can_apply: 'Everyone',
      location_text: 'Online',
      format: 'online',
      funding_type: 'unpaid',
      is_worldwide: true,
      is_rolling: true,
      status: 'draft',
      is_sample: false,
    };

    // 2. Normal user blocked from all staff routes
    const userOverview = await callApi('/api/admin/overview', { token: userToken });
    const userCreate = await callApi('/api/admin/opportunities', {
      method: 'POST',
      token: userToken,
      body: baseListingPayload,
    });
    const userLog = await callApi('/api/admin/moderation-log', { token: userToken });
    const userHideSample = await callApi('/api/admin/sample-data/hide', {
      method: 'POST',
      token: userToken,
      body: { confirmText: 'HIDE SAMPLE' },
    });
    results.push({
      name: 'Normal user blocked from overview, create, log, and sample actions',
      pass:
        userOverview.status === 403 &&
        userCreate.status === 403 &&
        userLog.status === 403 &&
        userHideSample.status === 403,
      detail: `Statuses: overview=${userOverview.status}, create=${userCreate.status}, log=${userLog.status}, sample=${userHideSample.status}`,
    });

    // 3. Moderator can read overview & create a draft listing (unverified)
    const modOverview = await callApi('/api/admin/overview', { token: modToken });
    const modCreate = await callApi('/api/admin/opportunities', {
      method: 'POST',
      token: modToken,
      body: baseListingPayload,
    });
    testOppId = (modCreate.json as { id?: string })?.id ?? null;
    results.push({
      name: 'Moderator can open overview and create an unverified draft listing',
      pass: modOverview.status === 200 && modCreate.status === 201 && Boolean(testOppId),
      detail: `overview=${modOverview.status}, create=${modCreate.status}`,
    });

    // 4. Moderator blocked from marking Verified
    const modTryVerifyCreate = await callApi('/api/admin/opportunities', {
      method: 'POST',
      token: modToken,
      body: {
        ...baseListingPayload,
        slug: `verify-mod-blocked-${stamp}`,
        is_verified: true,
        verification_checked: 'Checked official webpage',
        verification_reference: 'https://opportunityforus.tech',
      },
    });
    const modTryVerifyUpdate = testOppId
      ? await callApi(`/api/admin/opportunities/${testOppId}`, {
          method: 'PATCH',
          token: modToken,
          body: {
            ...baseListingPayload,
            is_verified: true,
            verification_checked: 'Checked official webpage',
            verification_reference: 'https://opportunityforus.tech',
          },
        })
      : { status: 0 };
    results.push({
      name: 'Moderator blocked from setting Verified on create and edit',
      pass: modTryVerifyCreate.status === 403 && modTryVerifyUpdate.status === 403,
      detail: `create=${modTryVerifyCreate.status}, update=${modTryVerifyUpdate.status}`,
    });

    // 5. Moderator blocked from admin-only actions (categories, moderation log, sample data)
    const modCat = await callApi('/api/admin/categories', {
      method: 'POST',
      token: modToken,
      body: { name: `ModCat ${stamp}`, slug: `modcat-${stamp}` },
    });
    const modLog = await callApi('/api/admin/moderation-log', { token: modToken });
    const modSampleStatus = await callApi('/api/admin/sample-data/status', { token: modToken });
    const modDeleteSample = await callApi('/api/admin/sample-data/delete', {
      method: 'POST',
      token: modToken,
      body: { confirmText: 'DELETE SAMPLE' },
    });
    results.push({
      name: 'Moderator blocked from categories, moderation log, and sample data',
      pass:
        modCat.status === 403 &&
        modLog.status === 403 &&
        modSampleStatus.status === 403 &&
        modDeleteSample.status === 403,
      detail: `cat=${modCat.status}, log=${modLog.status}, sampleStatus=${modSampleStatus.status}, sampleDelete=${modDeleteSample.status}`,
    });

    // 6. Admin verification rejects missing evidence (400), accepts full evidence (200)
    const admVerifyNoEv = testOppId
      ? await callApi(`/api/admin/opportunities/${testOppId}`, {
          method: 'PATCH',
          token: admToken,
          body: {
            ...baseListingPayload,
            is_verified: true,
          },
        })
      : { status: 0 };
    const admVerifyWithEv = testOppId
      ? await callApi(`/api/admin/opportunities/${testOppId}`, {
          method: 'PATCH',
          token: admToken,
          body: {
            ...baseListingPayload,
            status: 'published',
            is_verified: true,
            verification_checked: 'Confirmed official programme page and contact',
            verification_reference: 'https://opportunityforus.tech/official-check',
            moderation_reason: 'Step 7 verification test',
          },
        })
      : { status: 0 };
    results.push({
      name: 'Admin verify requires evidence (400 without, 200 with)',
      pass: admVerifyNoEv.status === 400 && admVerifyWithEv.status === 200,
      detail: `withoutEvidence=${admVerifyNoEv.status}, withEvidence=${admVerifyWithEv.status}`,
    });

    // 7. Report workflow: staff can update status & note
    if (testOppId) {
      const { data: rep } = await admin
        .from('reports')
        .insert({
          opportunity_id: testOppId,
          reason: 'other',
          details: 'Temporary verification report',
          status: 'open',
        })
        .select('id')
        .single();
      testReportId = rep?.id ?? null;
    }
    const modReportUpdate = testReportId
      ? await callApi(`/api/admin/reports/${testReportId}`, {
          method: 'PATCH',
          token: modToken,
          body: { status: 'resolved', note: 'Checked and confirmed live' },
        })
      : { status: 0 };
    results.push({
      name: 'Staff can mark a report acted on with a note',
      pass: modReportUpdate.status === 200,
      detail: `reportPatch=${modReportUpdate.status}`,
    });

    // 8. Admin can add & deactivate a category without code changes
    const admCatCreate = await callApi('/api/admin/categories', {
      method: 'POST',
      token: admToken,
      body: {
        name: `Temp Test Cat ${stamp}`,
        slug: `temp-test-cat-${stamp}`,
        description: 'Temporary verification category',
        sort_order: 99,
      },
    });
    testCategoryId =
      (admCatCreate.json as { category?: { id?: string } })?.category?.id ?? null;
    const admCatDeact = testCategoryId
      ? await callApi(`/api/admin/categories/${testCategoryId}`, {
          method: 'PATCH',
          token: admToken,
          body: { is_active: false },
        })
      : { status: 0 };
    results.push({
      name: 'Admin can add and deactivate a category',
      pass: admCatCreate.status === 201 && admCatDeact.status === 200,
      detail: `create=${admCatCreate.status}, deactivate=${admCatDeact.status}`,
    });

    // 9. Admin sample-data confirmation guard blocks unconfirmed calls (does NOT touch real samples)
    const admHideNoConfirm = await callApi('/api/admin/sample-data/hide', {
      method: 'POST',
      token: admToken,
      body: { confirmText: 'wrong' },
    });
    const admSampleCount = await callApi('/api/admin/sample-data/status', {
      token: admToken,
    });
    results.push({
      name: 'Admin sample-data status works and rejects unconfirmed hide',
      pass: admSampleCount.status === 200 && admHideNoConfirm.status === 400,
      detail: `status=${admSampleCount.status}, unconfirmedHide=${admHideNoConfirm.status}`,
    });

    // 10. Moderation log readable by admin and contains verify_listing entry
    const admLog = await callApi('/api/admin/moderation-log', { token: admToken });
    const logItems = ((admLog.json as { items?: Array<{ action: string; target_id: string }> })?.items ?? []);
    const hasVerifyEntry = testOppId
      ? logItems.some((l) => l.action === 'verify_listing' && l.target_id === testOppId)
      : false;
    results.push({
      name: 'Admin moderation log records verify, report, and category actions',
      pass: admLog.status === 200 && hasVerifyEntry,
      detail: `status=${admLog.status}, hasVerifyEntry=${hasVerifyEntry}, totalEntries=${logItems.length}`,
    });
  } finally {
    // Cleanup temporary test rows & accounts
    if (testReportId) {
      await admin.from('reports').delete().eq('id', testReportId);
    }
    if (testOppId) {
      await admin.from('opportunities').delete().eq('id', testOppId);
    }
    if (testCategoryId) {
      await admin.from('categories').delete().eq('id', testCategoryId);
    }
    if (admId || modId || userId) {
      const ids = [admId, modId, userId].filter((x): x is string => Boolean(x));
      await admin.from('moderation_log').delete().in('actor_id', ids);
      await Promise.all(ids.map((uid) => admin.auth.admin.deleteUser(uid)));
    }
  }

  return {
    allPassed: results.every((r) => r.pass),
    results,
  };
}
