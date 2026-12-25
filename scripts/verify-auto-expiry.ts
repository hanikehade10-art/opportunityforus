import 'dotenv/config';
import assert from 'node:assert/strict';
import {
  ExploreFilterableEntry,
  filterAndSortExploreEntries,
  isRowDeadlineExpired,
  mapSummary,
  RawOpportunityRow,
} from '../server/opportunitiesApi';
import { computeOpportunityLabels } from '../src/types/opportunity';

function makeRawRow(
  overrides: Partial<RawOpportunityRow> & { id: string; slug: string; title: string }
): RawOpportunityRow {
  const nowIso = new Date().toISOString();
  return {
    summary: 'Summary',
    description: 'Description',
    source_url: 'https://example.invalid/source',
    apply_url: 'https://example.invalid/apply',
    eligibility_text: 'Open to eligible applicants',
    benefits_text: 'Support',
    required_documents: '',
    who_can_apply: 'Everyone',
    eligible_countries: ['NG'],
    is_worldwide: false,
    location_text: 'Lagos',
    format: 'online',
    funding_type: 'grant',
    amount_min: null,
    amount_max: null,
    currency: null,
    opens_at: null,
    deadline_at: null,
    deadline_timezone: 'UTC',
    is_rolling: false,
    last_checked_at: nowIso,
    published_at: nowIso,
    updated_at: nowIso,
    status: 'published',
    is_verified: false,
    verified_at: null,
    verification_evidence: null,
    is_sample: false,
    categories: {
      id: 'cat-1',
      name: 'Funding',
      slug: 'funding',
      description: 'Funding',
      sort_order: 1,
    },
    organisations: {
      id: 'org-1',
      name: 'Sample Org',
      description: '',
      website: null,
      contact_email: null,
      country: 'Nigeria',
      is_sample: false,
    },
    opportunity_tags: [],
    ...overrides,
  };
}

function runUnitTests() {
  const fixedNow = new Date('2026-06-15T12:00:00.000Z');
  const pastIso = '2026-06-01T12:00:00.000Z';
  const futureIso = '2026-07-10T12:00:00.000Z';

  // 1. Past non-rolling published deadline -> treated as expired
  const overdueLabels = computeOpportunityLabels(
    {
      status: 'published',
      deadline_at: pastIso,
      is_rolling: false,
      published_at: '2026-05-01T00:00:00.000Z',
    },
    fixedNow
  );
  assert.equal(overdueLabels.isExpired, true, 'Past non-rolling listing must be expired');
  assert.equal(overdueLabels.isClosingSoon, false);
  assert.equal(overdueLabels.isOpenNow, false);

  // 2. Rolling listing NEVER expires even if deadline_at is somehow in the past
  const rollingLabels = computeOpportunityLabels(
    {
      status: 'published',
      deadline_at: pastIso,
      is_rolling: true,
      published_at: '2026-05-01T00:00:00.000Z',
    },
    fixedNow
  );
  assert.equal(rollingLabels.isExpired, false, 'Rolling listings must never expire');

  // 3. Future non-rolling deadline -> active (not expired)
  const futureLabels = computeOpportunityLabels(
    {
      status: 'published',
      deadline_at: futureIso,
      is_rolling: false,
      published_at: '2026-05-01T00:00:00.000Z',
    },
    fixedNow
  );
  assert.equal(futureLabels.isExpired, false);

  // 4. DB status === 'expired' -> always expired
  const dbExpiredLabels = computeOpportunityLabels(
    {
      status: 'expired',
      deadline_at: futureIso,
      is_rolling: false,
      published_at: '2026-05-01T00:00:00.000Z',
    },
    fixedNow
  );
  assert.equal(dbExpiredLabels.isExpired, true);

  // 5. Row-level helper check
  assert.equal(
    isRowDeadlineExpired({ status: 'published', is_rolling: false, deadline_at: pastIso }, fixedNow.getTime()),
    true
  );
  assert.equal(
    isRowDeadlineExpired({ status: 'published', is_rolling: true, deadline_at: pastIso }, fixedNow.getTime()),
    false
  );
  assert.equal(
    isRowDeadlineExpired({ status: 'published', is_rolling: false, deadline_at: null }, fixedNow.getTime()),
    false
  );
  assert.equal(
    isRowDeadlineExpired({ status: 'expired', is_rolling: false, deadline_at: null }, fixedNow.getTime()),
    true
  );

  // 6. Explore query filtering: expired listings ONLY appear when deadline === 'expired'
  const realPast = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
  const realFuture = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString();

  const entries: ExploreFilterableEntry[] = [
    {
      summaryItem: mapSummary(
        makeRawRow({
          id: '1',
          slug: 'active-future',
          title: 'Active Future Grant',
          status: 'published',
          is_rolling: false,
          deadline_at: realFuture,
        })
      ),
    },
    {
      summaryItem: mapSummary(
        makeRawRow({
          id: '2',
          slug: 'rolling-open',
          title: 'Rolling Fellowship',
          status: 'published',
          is_rolling: true,
          deadline_at: null,
        })
      ),
    },
    {
      summaryItem: mapSummary(
        makeRawRow({
          id: '3',
          slug: 'published-past-unswept',
          title: 'Unswept Overdue Listing',
          status: 'published',
          is_rolling: false,
          deadline_at: realPast,
        })
      ),
    },
    {
      summaryItem: mapSummary(
        makeRawRow({
          id: '4',
          slug: 'db-expired',
          title: 'DB Expired Listing',
          status: 'expired',
          is_rolling: false,
          deadline_at: realPast,
        })
      ),
    },
  ];

  const defaultExplore = filterAndSortExploreEntries(entries, {});
  assert.deepEqual(
    defaultExplore.map((x) => x.slug).sort(),
    ['active-future', 'rolling-open'],
    'Default Explore must hide all expired and overdue listings'
  );

  const openExplore = filterAndSortExploreEntries(entries, { deadline: 'open' });
  assert.deepEqual(openExplore.map((x) => x.slug).sort(), ['active-future', 'rolling-open']);

  const rollingExplore = filterAndSortExploreEntries(entries, { deadline: 'rolling' });
  assert.deepEqual(rollingExplore.map((x) => x.slug), ['rolling-open']);

  const expiredExplore = filterAndSortExploreEntries(entries, { deadline: 'expired' });
  assert.deepEqual(
    expiredExplore.map((x) => x.slug).sort(),
    ['db-expired', 'published-past-unswept'],
    'Explore with deadline=expired must show only expired listings'
  );

  console.log('[PASS] All Part B auto-expiry unit & Explore filter checks passed.');
}

runUnitTests();
