import crypto from 'crypto';
import {
  createSupabaseAdminClient,
  createSupabaseAnonClient,
  createSupabaseUserClient,
} from './supabaseAdmin';
import { getExternalAuthProviders } from './dashboardApi';

export interface VerificationCheck {
  name: string;
  passed: boolean;
  detail: string;
}

function randomPassword(): string {
  return `OfuTest!${crypto.randomBytes(9).toString('hex')}9`;
}

export async function runLiveDashboardVerification(): Promise<
  VerificationCheck[]
> {
  const admin = createSupabaseAdminClient();
  const anon = createSupabaseAnonClient();
  if (!admin || !anon) {
    throw new Error('Server credentials are missing for dashboard verification.');
  }

  const results: VerificationCheck[] = [];
  const suffix = crypto.randomBytes(5).toString('hex');
  const emailA = `ofu-step6-a-${suffix}@opportunityforus.tech`;
  const emailB = `ofu-step6-b-${suffix}@opportunityforus.tech`;
  const passA = randomPassword();
  const passB = randomPassword();

  let userAId: string | null = null;
  let userBId: string | null = null;

  try {
    // 1. Check live OAuth provider availability (Google / GitHub)
    const providers = await getExternalAuthProviders();
    results.push({
      name: 'Auth providers status check',
      passed: true,
      detail: `google=${providers.google ? 'enabled' : 'disabled'}, github=${providers.github ? 'enabled' : 'disabled'}`,
    });

    // 2. Create two temporary verified users A & B
    const [createA, createB] = await Promise.all([
      admin.auth.admin.createUser({
        email: emailA,
        password: passA,
        email_confirm: true,
        user_metadata: { display_name: 'Step 6 Test A', country: 'Nigeria' },
      }),
      admin.auth.admin.createUser({
        email: emailB,
        password: passB,
        email_confirm: true,
        user_metadata: { display_name: 'Step 6 Test B', country: 'Ghana' },
      }),
    ]);

    if (createA.error || !createA.data.user || createB.error || !createB.data.user) {
      throw new Error('Could not create temporary test users.');
    }
    userAId = createA.data.user.id;
    userBId = createB.data.user.id;

    // Sign both in via anon client to obtain real user JWTs
    const anonB = createSupabaseAnonClient();
    if (!anonB) throw new Error('Anon client unavailable.');

    const [signInA, signInB] = await Promise.all([
      anon.auth.signInWithPassword({ email: emailA, password: passA }),
      anonB.auth.signInWithPassword({ email: emailB, password: passB }),
    ]);

    const tokenA = signInA.data.session?.access_token;
    const tokenB = signInB.data.session?.access_token;
    if (!tokenA || !tokenB) {
      throw new Error('Could not sign in temporary test users.');
    }

    const clientA = createSupabaseUserClient(tokenA);
    const clientB = createSupabaseUserClient(tokenB);
    if (!clientA || !clientB) {
      throw new Error('Could not initialize user-scoped clients.');
    }

    // 3. Profile editing without education (strictly optional)
    const { data: updatedProfA, error: profErrA } = await clientA
      .from('profiles')
      .update({
        display_name: 'Amina Test Updated',
        country: 'Nigeria',
        interests: ['Hackathons', 'Trades and services'],
        skills: ['Tailoring', 'Solar installation'],
        professions: ['Artisan'],
        preferred_locations: ['Lagos', 'Online'],
        education_level: null,
        field_of_study: null,
        institution: null,
      })
      .eq('id', userAId)
      .select('display_name, country, interests, skills, professions, preferred_locations, education_level')
      .single();

    const profUpdateOk =
      !profErrA &&
      updatedProfA?.display_name === 'Amina Test Updated' &&
      Array.isArray(updatedProfA?.skills) &&
      updatedProfA.skills.includes('Tailoring') &&
      updatedProfA.education_level === null;

    results.push({
      name: 'User A edits own profile (education optional / empty)',
      passed: profUpdateOk,
      detail: profUpdateOk
        ? 'Updated name, country, interests, skills, professions & preferred locations with empty education.'
        : profErrA?.message || 'Profile fields did not persist as expected.',
    });

    // 4. User B cannot read or edit User A's profile
    const { data: bReadsAProf } = await clientB
      .from('profiles')
      .select('id, display_name')
      .eq('id', userAId);

    await clientB
      .from('profiles')
      .update({ display_name: 'Hacked Name' })
      .eq('id', userAId);

    const { data: checkAProf } = await admin
      .from('profiles')
      .select('display_name')
      .eq('id', userAId)
      .single();

    const profIsolationOk =
      (bReadsAProf?.length ?? 0) === 0 &&
      checkAProf?.display_name === 'Amina Test Updated';

    results.push({
      name: 'User B cannot read or edit User A profile',
      passed: profIsolationOk,
      detail: profIsolationOk
        ? `User B saw ${bReadsAProf?.length ?? 0} rows; User A name unchanged.`
        : 'Profile isolation check failed.',
    });

    // 5. Grab 1 published opportunity and 1 unpublished (draft/under_review) opportunity
    const { data: pubOpp } = await admin
      .from('opportunities')
      .select('id, slug')
      .eq('status', 'published')
      .limit(1)
      .maybeSingle();

    if (!pubOpp) {
      throw new Error('No published opportunity found in database.');
    }

    const { data: draftOpp } = await admin
      .from('opportunities')
      .select('id')
      .neq('status', 'published')
      .limit(1)
      .maybeSingle();

    // 6. User A saves the published opportunity
    const { error: saveErrA } = await clientA
      .from('saved_opportunities')
      .insert({ user_id: userAId, opportunity_id: pubOpp.id });

    const { data: savedListA } = await clientA
      .from('saved_opportunities')
      .select('opportunity_id')
      .eq('user_id', userAId);

    const saveOk =
      !saveErrA &&
      Boolean(savedListA?.some((r) => r.opportunity_id === pubOpp.id));

    results.push({
      name: 'User A saves a published opportunity and sees it',
      passed: saveOk,
      detail: saveOk
        ? `Saved ${pubOpp.slug} (${savedListA?.length ?? 0} saved item).`
        : saveErrA?.message || 'Save failed.',
    });

    // 7. User B cannot see User A's saved items (including unfiltered select)
    const { data: bSeesAllSaved } = await clientB
      .from('saved_opportunities')
      .select('user_id, opportunity_id');

    const { data: bSeesASaved } = await clientB
      .from('saved_opportunities')
      .select('user_id, opportunity_id')
      .eq('user_id', userAId);

    const bCannotSeeA =
      (bSeesAllSaved?.length ?? 0) === 0 && (bSeesASaved?.length ?? 0) === 0;

    results.push({
      name: 'User B cannot see User A saved items',
      passed: bCannotSeeA,
      detail: bCannotSeeA
        ? 'Unfiltered query and targeted query both returned 0 rows for User B.'
        : `User B saw ${bSeesAllSaved?.length ?? 0} rows.`,
    });

    // 8. User B cannot insert a saved item as User A or delete User A's saved item
    const { error: bInsertForA } = await clientB
      .from('saved_opportunities')
      .insert({ user_id: userAId, opportunity_id: pubOpp.id });

    await clientB
      .from('saved_opportunities')
      .delete()
      .eq('user_id', userAId)
      .eq('opportunity_id', pubOpp.id);

    const { data: stillSavedA } = await admin
      .from('saved_opportunities')
      .select('opportunity_id')
      .eq('user_id', userAId)
      .eq('opportunity_id', pubOpp.id);

    const crossMutateBlocked =
      Boolean(bInsertForA) && (stillSavedA?.length ?? 0) === 1;

    results.push({
      name: 'User B cannot save on behalf of or delete User A saved item',
      passed: crossMutateBlocked,
      detail: crossMutateBlocked
        ? 'Cross-user insert blocked and User A saved item remained intact after User B delete attempt.'
        : 'Cross-user mutation guard failed.',
    });

    // 9. User A cannot save an unpublished/draft listing
    if (draftOpp) {
      const { error: saveDraftErr } = await clientA
        .from('saved_opportunities')
        .insert({ user_id: userAId, opportunity_id: draftOpp.id });

      results.push({
        name: 'Unpublished listings cannot be saved',
        passed: Boolean(saveDraftErr),
        detail: saveDraftErr
          ? 'Database blocked saving a non-published listing.'
          : 'Database unexpectedly allowed saving a non-published listing.',
      });
    }

    // 10. User A can remove their own saved item
    const { error: removeErrA } = await clientA
      .from('saved_opportunities')
      .delete()
      .eq('user_id', userAId)
      .eq('opportunity_id', pubOpp.id);

    const { data: afterRemoveA } = await clientA
      .from('saved_opportunities')
      .select('opportunity_id')
      .eq('user_id', userAId);

    const removeOk = !removeErrA && (afterRemoveA?.length ?? 0) === 0;
    results.push({
      name: 'User A removes their own saved opportunity',
      passed: removeOk,
      detail: removeOk
        ? 'Saved list returned to 0 items.'
        : removeErrA?.message || 'Remove failed.',
    });

    // 11. Dashboard summary API returns Closing soon, Matching your interests, New this week, and categories
    const dashRes = await fetch('http://127.0.0.1:3000/api/dashboard', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    const dashPayload = (await dashRes.json().catch(() => null)) as {
      closingSoon?: unknown[];
      recommended?: unknown[];
      hasProfilePreferences?: boolean;
      newThisWeek?: unknown[];
      categories?: unknown[];
      totalPublishedCount?: number;
    } | null;

    const dashShapeOk =
      dashRes.ok &&
      Array.isArray(dashPayload?.closingSoon) &&
      Array.isArray(dashPayload?.recommended) &&
      typeof dashPayload?.hasProfilePreferences === 'boolean' &&
      Array.isArray(dashPayload?.newThisWeek) &&
      Array.isArray(dashPayload?.categories) &&
      typeof dashPayload?.totalPublishedCount === 'number';

    results.push({
      name: 'Dashboard API returns Closing soon, Matching your interests, New this week, and categories',
      passed: dashShapeOk,
      detail: dashShapeOk
        ? `closingSoon=${dashPayload?.closingSoon?.length}, recommended=${dashPayload?.recommended?.length}, newThisWeek=${dashPayload?.newThisWeek?.length}, categories=${dashPayload?.categories?.length}`
        : `status=${dashRes.status}`,
    });

    return results;
  } finally {
    await Promise.all([
      userAId ? admin.auth.admin.deleteUser(userAId).catch(() => undefined) : Promise.resolve(),
      userBId ? admin.auth.admin.deleteUser(userBId).catch(() => undefined) : Promise.resolve(),
    ]);
  }
}
