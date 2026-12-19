import { createClient } from '@supabase/supabase-js';

export interface RlsTestResult {
  name: string;
  passed: boolean;
  detail: string;
}

function getEnv(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value && !value.startsWith('YOUR_') ? value : undefined;
}

export async function runLiveRlsVerification(): Promise<RlsTestResult[]> {
  const url = getEnv('SUPABASE_URL') ?? getEnv('VITE_SUPABASE_URL');
  const anonKey =
    getEnv('SUPABASE_ANON_KEY') ?? getEnv('VITE_SUPABASE_ANON_KEY');
  const serviceRoleKey = getEnv('SUPABASE_SERVICE_ROLE_KEY');

  if (!url || !anonKey || !serviceRoleKey) {
    throw new Error(
      'Supabase environment secrets are not configured in this process.'
    );
  }

  const adminClient = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const createUserClient = () =>
    createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

  const results: RlsTestResult[] = [];
  const createdUserIds: string[] = [];
  let testDraftId: string | null = null;
  let testPublishedId: string | null = null;

  const stamp = Date.now();
  const pw = `OfuTest!${stamp}_99`;
  const userAEmail = `ofu.test.usera.${stamp}@example.invalid`;
  const userBEmail = `ofu.test.userb.${stamp}@example.invalid`;
  const modEmail = `ofu.test.mod.${stamp}@example.invalid`;
  const adminEmail = `ofu.test.admin.${stamp}@example.invalid`;

  try {
    const [uA, uB, uMod, uAdm] = await Promise.all([
      adminClient.auth.admin.createUser({
        email: userAEmail,
        password: pw,
        email_confirm: true,
      }),
      adminClient.auth.admin.createUser({
        email: userBEmail,
        password: pw,
        email_confirm: true,
      }),
      adminClient.auth.admin.createUser({
        email: modEmail,
        password: pw,
        email_confirm: true,
      }),
      adminClient.auth.admin.createUser({
        email: adminEmail,
        password: pw,
        email_confirm: true,
      }),
    ]);

    if (uA.error || uB.error || uMod.error || uAdm.error) {
      throw new Error('Failed to provision temporary test users.');
    }

    const userAId = uA.data.user.id;
    const userBId = uB.data.user.id;
    const modId = uMod.data.user.id;
    const adminId = uAdm.data.user.id;
    createdUserIds.push(userAId, userBId, modId, adminId);

    await adminClient.from('user_roles').upsert([
      { user_id: userAId, role: 'user' },
      { user_id: userBId, role: 'user' },
      { user_id: modId, role: 'moderator' },
      { user_id: adminId, role: 'admin' },
    ]);

    const [{ data: cat }, { data: org }] = await Promise.all([
      adminClient.from('categories').select('id').limit(1).single(),
      adminClient
        .from('organisations')
        .select('id')
        .eq('is_sample', true)
        .limit(1)
        .single(),
    ]);

    if (!cat || !org) {
      throw new Error('Missing seeded categories or sample organisations.');
    }

    const { data: insertedOpps, error: insertOppErr } = await adminClient
      .from('opportunities')
      .insert([
        {
          slug: `rls-test-draft-${stamp}`,
          title: 'SAMPLE DRAFT: RLS Isolation Check',
          summary: 'Draft summary',
          description: 'Draft description',
          category_id: cat.id,
          organisation_id: org.id,
          source_url: 'https://sample.invalid/rls-draft',
          apply_url: 'https://sample.invalid/rls-draft-apply',
          eligibility_text: 'Test only',
          who_can_apply: 'Test only',
          location_text: 'Test',
          format: 'online',
          status: 'draft',
          is_verified: false,
          is_sample: true,
        },
        {
          slug: `rls-test-published-${stamp}`,
          title: 'SAMPLE PUBLISHED: RLS Isolation Check',
          summary: 'Published summary',
          description: 'Published description',
          category_id: cat.id,
          organisation_id: org.id,
          source_url: 'https://sample.invalid/rls-pub',
          apply_url: 'https://sample.invalid/rls-pub-apply',
          eligibility_text: 'Test only',
          who_can_apply: 'Test only',
          location_text: 'Test',
          format: 'online',
          status: 'published',
          published_at: new Date().toISOString(),
          is_verified: false,
          is_sample: true,
        },
      ])
      .select('id, status');

    if (insertOppErr || !insertedOpps || insertedOpps.length < 2) {
      throw new Error('Failed to create test opportunities.');
    }

    testDraftId = insertedOpps.find((o) => o.status === 'draft')!.id;
    testPublishedId = insertedOpps.find((o) => o.status === 'published')!.id;

    const clientAnon = createUserClient();
    const clientA = createUserClient();
    const clientB = createUserClient();
    const clientMod = createUserClient();
    const clientAdmin = createUserClient();

    await Promise.all([
      clientA.auth.signInWithPassword({ email: userAEmail, password: pw }),
      clientB.auth.signInWithPassword({ email: userBEmail, password: pw }),
      clientMod.auth.signInWithPassword({ email: modEmail, password: pw }),
      clientAdmin.auth.signInWithPassword({ email: adminEmail, password: pw }),
    ]);

    // 1. Public (not signed in) cannot read drafts or private tables
    const anonDraft = await clientAnon
      .from('opportunities')
      .select('id')
      .eq('id', testDraftId);
    const anonProfiles = await clientAnon.from('profiles').select('id');
    results.push({
      name: 'Public (not signed in) cannot read drafts or private profiles',
      passed:
        (anonDraft.data?.length ?? 0) === 0 &&
        (anonProfiles.data?.length ?? 0) === 0,
      detail: `draftRows=${anonDraft.data?.length ?? 0}, profileRows=${anonProfiles.data?.length ?? 0}`,
    });

    // 2. Normal user cannot read drafts
    const userADraft = await clientA
      .from('opportunities')
      .select('id')
      .eq('id', testDraftId);
    results.push({
      name: 'Normal user cannot read draft opportunities',
      passed: (userADraft.data?.length ?? 0) === 0,
      detail: `draftRowsVisible=${userADraft.data?.length ?? 0}`,
    });

    // 3. Normal user cannot read or edit another person's profile, saved items, or reports
    await clientB
      .from('profiles')
      .update({ display_name: 'User B Original' })
      .eq('id', userBId);
    await clientB
      .from('saved_opportunities')
      .insert({ user_id: userBId, opportunity_id: testPublishedId });
    await clientB.from('reports').insert({
      opportunity_id: testPublishedId,
      reporter_id: userBId,
      reason: 'expired',
      details: 'User B private report',
    });

    const aReadBProfile = await clientA
      .from('profiles')
      .select('id')
      .eq('id', userBId);
    await clientA
      .from('profiles')
      .update({ display_name: 'Hacked Name' })
      .eq('id', userBId);
    const verifyBProfile = await adminClient
      .from('profiles')
      .select('display_name')
      .eq('id', userBId)
      .single();

    const aReadBSaved = await clientA
      .from('saved_opportunities')
      .select('opportunity_id')
      .eq('user_id', userBId);
    const aInsertBSaved = await clientA
      .from('saved_opportunities')
      .insert({ user_id: userBId, opportunity_id: testPublishedId });

    const aReadBReports = await clientA
      .from('reports')
      .select('id')
      .eq('reporter_id', userBId);

    results.push({
      name: "Normal user cannot read or edit another person's profile, saved items, or reports",
      passed:
        (aReadBProfile.data?.length ?? 0) === 0 &&
        verifyBProfile.data?.display_name === 'User B Original' &&
        (aReadBSaved.data?.length ?? 0) === 0 &&
        Boolean(aInsertBSaved.error) &&
        (aReadBReports.data?.length ?? 0) === 0,
      detail: `bProfileVisible=${aReadBProfile.data?.length ?? 0}, bName=${verifyBProfile.data?.display_name}, bSavedVisible=${aReadBSaved.data?.length ?? 0}, insertBSavedBlocked=${Boolean(aInsertBSaved.error)}, bReportsVisible=${aReadBReports.data?.length ?? 0}`,
    });

    // 4. Normal user cannot make themselves admin
    const aUpdateRole = await clientA
      .from('user_roles')
      .update({ role: 'admin' })
      .eq('user_id', userAId);
    const aInsertRole = await clientA
      .from('user_roles')
      .insert({ user_id: userAId, role: 'admin' });
    const verifyARole = await adminClient
      .from('user_roles')
      .select('role')
      .eq('user_id', userAId)
      .single();
    results.push({
      name: 'Normal user cannot make themselves admin in user_roles',
      passed: verifyARole.data?.role === 'user' && Boolean(aInsertRole.error),
      detail: `role=${verifyARole.data?.role}, updateErr=${Boolean(aUpdateRole.error)}, insertErr=${Boolean(aInsertRole.error)}`,
    });

    // 5. Normal user and Moderator cannot set is_verified = true
    await clientA
      .from('opportunities')
      .update({
        is_verified: true,
        verified_by: userAId,
        verification_evidence: 'fake evidence',
      })
      .eq('id', testPublishedId);

    const modVerifyAttempt = await clientMod
      .from('opportunities')
      .update({
        is_verified: true,
        verified_by: modId,
        verification_evidence: 'moderator attempt',
      })
      .eq('id', testPublishedId);

    const checkVerifiedAfterNonAdmin = await adminClient
      .from('opportunities')
      .select('is_verified')
      .eq('id', testPublishedId)
      .single();

    results.push({
      name: 'Normal user and Moderator cannot set is_verified = true',
      passed:
        checkVerifiedAfterNonAdmin.data?.is_verified === false &&
        Boolean(modVerifyAttempt.error),
      detail: `is_verified=${checkVerifiedAfterNonAdmin.data?.is_verified}, modBlocked=${Boolean(modVerifyAttempt.error)}`,
    });

    // 6. Admin cannot set is_verified = true without evidence
    const adminNoEvidence = await clientAdmin
      .from('opportunities')
      .update({
        is_verified: true,
        verified_by: adminId,
        verification_evidence: '  ',
      })
      .eq('id', testPublishedId);

    results.push({
      name: 'Admin cannot set is_verified = true without verification_evidence',
      passed: Boolean(adminNoEvidence.error),
      detail: `blockedWithoutEvidence=${Boolean(adminNoEvidence.error)}`,
    });

    // 7. Admin can set is_verified = true with evidence recorded
    const adminWithEvidence = await clientAdmin
      .from('opportunities')
      .update({
        is_verified: true,
        verified_by: adminId,
        verified_at: new Date().toISOString(),
        verification_evidence: 'Verified against official sample source URL.',
      })
      .eq('id', testPublishedId)
      .select('is_verified')
      .single();

    results.push({
      name: 'Admin can set is_verified = true with evidence recorded',
      passed:
        !adminWithEvidence.error &&
        adminWithEvidence.data?.is_verified === true,
      detail: `is_verified=${adminWithEvidence.data?.is_verified ?? false}`,
    });
  } finally {
    if (testDraftId || testPublishedId) {
      const ids = [testDraftId, testPublishedId].filter(Boolean) as string[];
      await adminClient.from('opportunities').delete().in('id', ids);
    }
    for (const uid of createdUserIds) {
      await adminClient.auth.admin.deleteUser(uid);
    }
  }

  return results;
}
