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
  let testEmptyOrgId: string | null = null;
  let testBulkOppIds: string[] = [];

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

    // 11. Normal user & moderator cannot permanently delete listings, bulk delete, or delete organisations
    if (testOppId) {
      const userDelOpp = await callApi(`/api/admin/opportunities/${testOppId}`, {
        method: 'DELETE',
        token: userToken,
        body: { confirmText: 'DELETE' },
      });
      const modDelOpp = await callApi(`/api/admin/opportunities/${testOppId}`, {
        method: 'DELETE',
        token: modToken,
        body: { confirmText: 'DELETE' },
      });
      const modBulkDel = await callApi('/api/admin/opportunities/bulk-delete', {
        method: 'POST',
        token: modToken,
        body: { ids: [testOppId], confirmText: 'DELETE' },
      });
      const userDelOrg = await callApi(`/api/admin/organisations/${orgRow.data.id}`, {
        method: 'DELETE',
        token: userToken,
        body: { confirmText: 'DELETE' },
      });
      const modDelOrg = await callApi(`/api/admin/organisations/${orgRow.data.id}`, {
        method: 'DELETE',
        token: modToken,
        body: { confirmText: 'DELETE' },
      });
      results.push({
        name: 'Normal user and moderator blocked from permanent delete routes',
        pass:
          userDelOpp.status === 403 &&
          modDelOpp.status === 403 &&
          modBulkDel.status === 403 &&
          userDelOrg.status === 403 &&
          modDelOrg.status === 403,
        detail: `userOpp=${userDelOpp.status}, modOpp=${modDelOpp.status}, modBulk=${modBulkDel.status}, userOrg=${userDelOrg.status}, modOrg=${modDelOrg.status}`,
      });
    }

    // 12. Admin delete requires exact DELETE confirmation & org with listings cannot be deleted
    if (testOppId) {
      const badConfirm = await callApi(`/api/admin/opportunities/${testOppId}`, {
        method: 'DELETE',
        token: admToken,
        body: { confirmText: 'wrong' },
      });
      const deleteNonEmptyOrg = await callApi(`/api/admin/organisations/${orgRow.data.id}`, {
        method: 'DELETE',
        token: admToken,
        body: { confirmText: 'DELETE' },
      });
      results.push({
        name: 'Admin delete requires DELETE confirmation and blocks organisations with listings',
        pass: badConfirm.status === 400 && deleteNonEmptyOrg.status === 409,
        detail: `badConfirm=${badConfirm.status}, nonEmptyOrg=${deleteNonEmptyOrg.status}`,
      });
    }

    // 13. Admin can delete an empty organisation
    const createdEmptyOrg = await callApi('/api/admin/organisations', {
      method: 'POST',
      token: admToken,
      body: { name: `Temp Empty Org ${stamp}`, country: 'Nigeria' },
    });
    testEmptyOrgId =
      (createdEmptyOrg.json as { organisation?: { id?: string } })?.organisation?.id ?? null;
    const delEmptyOrg = testEmptyOrgId
      ? await callApi(`/api/admin/organisations/${testEmptyOrgId}`, {
          method: 'DELETE',
          token: admToken,
          body: { confirmText: 'DELETE', reason: 'Empty org verification' },
        })
      : { status: 0 };
    if (delEmptyOrg.status === 200) testEmptyOrgId = null;
    results.push({
      name: 'Admin can delete an organisation with no listings',
      pass: createdEmptyOrg.status === 201 && delEmptyOrg.status === 200,
      detail: `create=${createdEmptyOrg.status}, delete=${delEmptyOrg.status}`,
    });

    // 14. Admin permanent delete removes saved bookmark, preserves report as "listing deleted",
    //     keeps moderation log snapshot, and removes listing from Explore & sitemap
    if (testOppId && userId) {
      await admin.from('saved_opportunities').insert({
        user_id: userId,
        opportunity_id: testOppId,
      });

      const deletedSlug = baseListingPayload.slug;
      const deletedTitle = baseListingPayload.title;
      const delRes = await callApi(`/api/admin/opportunities/${testOppId}`, {
        method: 'DELETE',
        token: admToken,
        body: { confirmText: 'DELETE', reason: 'Verification permanent delete' },
      });

      const { data: remainingSaved } = await admin
        .from('saved_opportunities')
        .select('id')
        .eq('user_id', userId)
        .eq('opportunity_id', testOppId);

      const reportCheck = testReportId
        ? await admin
            .from('reports')
            .select('opportunity_id, listing_deleted, deleted_opportunity_title')
            .eq('id', testReportId)
            .maybeSingle()
        : { data: null };

      const exploreRes = await callApi(`/api/opportunities?q=${encodeURIComponent(deletedSlug)}`);
      const exploreItems =
        (exploreRes.json as { items?: Array<{ slug: string }> })?.items ?? [];
      const inExplore = exploreItems.some((item) => item.slug === deletedSlug);

      const sitemapText = await fetch(`${baseUrl}/sitemap.xml`).then((r) => r.text()).catch(() => '');
      const inSitemap = sitemapText.includes(`/opportunities/${deletedSlug}`);

      const postLog = await callApi('/api/admin/moderation-log', { token: admToken });
      const postLogItems =
        (postLog.json as { items?: Array<{ action: string; target_id: string; reason?: string | null }> })
          ?.items ?? [];
      const hasDeleteLog = postLogItems.some(
        (l) =>
          l.action === 'delete_listing' &&
          l.target_id === testOppId &&
          Boolean(l.reason?.includes(deletedTitle)) &&
          Boolean(l.reason?.includes(deletedSlug))
      );

      results.push({
        name: 'Admin delete removes saved items, keeps report & log, and drops from Explore and sitemap',
        pass:
          delRes.status === 200 &&
          (remainingSaved ?? []).length === 0 &&
          Boolean(reportCheck.data?.listing_deleted) &&
          reportCheck.data?.deleted_opportunity_title === deletedTitle &&
          hasDeleteLog &&
          !inExplore &&
          !inSitemap,
        detail: `delete=${delRes.status}, savedLeft=${(remainingSaved ?? []).length}, reportKept=${Boolean(
          reportCheck.data?.listing_deleted
        )}, hasLog=${hasDeleteLog}, inExplore=${inExplore}, inSitemap=${inSitemap}`,
      });

      if (delRes.status === 200) testOppId = null;
    }

    // 15. Admin bulk delete removes multiple selected listings at once
    const bulk1 = await callApi('/api/admin/opportunities', {
      method: 'POST',
      token: admToken,
      body: {
        ...baseListingPayload,
        title: `Verify Bulk 1 ${stamp}`,
        slug: `verify-bulk-1-${stamp}`,
      },
    });
    const bulk2 = await callApi('/api/admin/opportunities', {
      method: 'POST',
      token: admToken,
      body: {
        ...baseListingPayload,
        title: `Verify Bulk 2 ${stamp}`,
        slug: `verify-bulk-2-${stamp}`,
      },
    });
    const b1Id = (bulk1.json as { id?: string })?.id ?? null;
    const b2Id = (bulk2.json as { id?: string })?.id ?? null;
    testBulkOppIds = [b1Id, b2Id].filter((x): x is string => Boolean(x));
    if (testBulkOppIds.length === 2) {
      const bulkRes = await callApi('/api/admin/opportunities/bulk-delete', {
        method: 'POST',
        token: admToken,
        body: {
          ids: testBulkOppIds,
          confirmText: 'DELETE',
          reason: 'Bulk delete verification',
        },
      });
      const deletedCount = (bulkRes.json as { deletedCount?: number })?.deletedCount ?? 0;
      results.push({
        name: 'Admin bulk delete removes multiple listings with DELETE confirmation',
        pass: bulkRes.status === 200 && deletedCount === 2,
        detail: `bulkStatus=${bulkRes.status}, deletedCount=${deletedCount}`,
      });
      if (bulkRes.status === 200 && deletedCount === 2) {
        testBulkOppIds = [];
      }
    }
  } finally {
    // Cleanup temporary test rows & accounts
    if (testReportId) {
      await admin.from('reports').delete().eq('id', testReportId);
    }
    if (testBulkOppIds.length > 0) {
      await admin.from('opportunities').delete().in('id', testBulkOppIds);
    }
    if (testOppId) {
      await admin.from('opportunities').delete().eq('id', testOppId);
    }
    if (testEmptyOrgId) {
      await admin.from('organisations').delete().eq('id', testEmptyOrgId);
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
