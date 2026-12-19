-- OpportunityForUs (OFU) — Migration 008: Import 4 Real Listings as Unverified Drafts
--
-- SAFETY & RULES:
-- - All organisations and opportunities use is_sample = false.
-- - All opportunities are imported with status = 'draft' and is_verified = false.
-- - Nothing is published and nothing is marked verified.
-- - All "TO CHECK" notes are kept out of public text fields and listed in comments below
--   so you can review and update each listing in Admin before publishing.
-- - Safe to run multiple times: organisations are reused by name (non-sample) and
--   opportunities skip existing slugs (on conflict (slug) do nothing).
-- - Do not edit older migrations. Run this file in the Supabase SQL Editor.

begin;

-- ============================================================================
-- 1. Organisations (create if missing with is_sample = false; reuse if present)
-- ============================================================================

insert into public.organisations (name, description, website, contact_email, country, is_sample)
select
  'Acumen Academy (with the Mastercard Foundation)',
  '',
  null,
  null,
  null,
  false
where not exists (
  select 1
  from public.organisations o
  where lower(trim(o.name)) = lower(trim('Acumen Academy (with the Mastercard Foundation)'))
    and o.is_sample = false
);

insert into public.organisations (name, description, website, contact_email, country, is_sample)
select
  'The Caine Prize for African Writing',
  '',
  null,
  'submissions@caineprize.com',
  null,
  false
where not exists (
  select 1
  from public.organisations o
  where lower(trim(o.name)) = lower(trim('The Caine Prize for African Writing'))
    and o.is_sample = false
);

insert into public.organisations (name, description, website, contact_email, country, is_sample)
select
  'National Social Investment Programme Agency (NSIPA)',
  '',
  null,
  null,
  null,
  false
where not exists (
  select 1
  from public.organisations o
  where lower(trim(o.name)) = lower(trim('National Social Investment Programme Agency (NSIPA)'))
    and o.is_sample = false
);

insert into public.organisations (name, description, website, contact_email, country, is_sample)
select
  'The Tony Elumelu Foundation',
  '',
  null,
  null,
  null,
  false
where not exists (
  select 1
  from public.organisations o
  where lower(trim(o.name)) = lower(trim('The Tony Elumelu Foundation'))
    and o.is_sample = false
);

-- ============================================================================
-- 2. Opportunities (all draft, unverified, is_sample = false)
-- ============================================================================

insert into public.opportunities (
  slug,
  title,
  summary,
  description,
  category_id,
  organisation_id,
  source_url,
  apply_url,
  eligibility_text,
  benefits_text,
  required_documents,
  who_can_apply,
  eligible_countries,
  is_worldwide,
  location_text,
  format,
  funding_type,
  amount_min,
  amount_max,
  currency,
  deadline_at,
  deadline_timezone,
  is_rolling,
  last_checked_at,
  published_at,
  status,
  is_verified,
  is_sample
)
values
  -- 1. Acumen Green RISE West Africa Fellowship 2027
  -- INTERNAL REVIEW NOTES (not in public text):
  -- - Verify: who_can_apply, eligibility (copy from official page), benefits, countries (NG, GH, LR, SL, GM), format (hybrid).
  -- - Deadline reported as 22 December 2026 (date only; no cutoff time or time zone published) -> deadline_at left null until confirmed.
  -- - Note: source URL contains "2026" while title says "2027"; verify this is the right cohort page.
  -- - Required documents: not stated -> left empty.
  (
    'acumen-green-rise-west-africa-fellowship-2027',
    'Acumen Green RISE West Africa Fellowship 2027',
    'A six-month leadership programme for entrepreneurs building Africa''s green economy.',
    'A six-month leadership programme for entrepreneurs building Africa''s green economy.',
    (select id from public.categories where slug = 'entrepreneurship'),
    (select id from public.organisations where lower(trim(name)) = lower(trim('Acumen Academy (with the Mastercard Foundation)')) and is_sample = false order by created_at asc limit 1),
    'https://fellowship.acumenacademy.org/green-rise-west-africa-fellowship-2026',
    'https://fellowship.acumenacademy.org/green-rise-west-africa-fellowship-2026',
    'Reported: at least 5 full-time staff, 12 months of trading, 5 years'' experience, age 18+, good English, no degree needed.',
    'Six-month fellowship, not a cash grant. Reported: programme costs covered, no stipend; fellows can later apply for follow-on funding.',
    '',
    'Entrepreneurs running green businesses in West Africa.',
    array['NG', 'GH', 'LR', 'SL', 'GM'],
    false,
    'West Africa (NG, GH, LR, SL, GM)',
    'hybrid',
    'unpaid',
    null,
    null,
    null,
    null,
    null,
    false,
    null,
    null,
    'draft',
    false,
    false
  ),

  -- 2. Caine Prize for African Writing 2027
  -- INTERNAL REVIEW NOTES (not in public text):
  -- - Verify: eligibility (over 18 and African or African parent), prize amount (£10,000 GBP), format (online).
  -- - Submissions reported opened 23 November 2026 (no separate opens_at column in schema).
  -- - Deadline: Monday 25 January 2027, 12:00 GMT (Europe/London) -> converted using Europe/London.
  -- - eligible_countries left empty rather than guessing ISO codes for all African countries.
  -- - Required documents: not stated -> left empty.
  (
    'caine-prize-for-african-writing-2027',
    'Caine Prize for African Writing 2027',
    'An annual prize for a short story by an African writer. Entries are made by publishers, not by writers.',
    'An annual prize for a short story by an African writer. Entries are made by publishers, not by writers.',
    (select id from public.categories where slug = 'creative-industries'),
    (select id from public.organisations where lower(trim(name)) = lower(trim('The Caine Prize for African Writing')) and is_sample = false order by created_at asc limit 1),
    'https://caineprize.com/submissions/',
    'https://caineprize.com/submissions/',
    'Stories by African writers published in the three years before the deadline. Reported: writer must be over 18 and African or have an African parent.',
    'Prize of £10,000 (GBP).',
    '',
    'Publishers, or an independent third-party institution, submitting short stories by African writers. Writers cannot enter themselves.',
    array[]::text[],
    false,
    'African countries',
    'online',
    'prize',
    10000,
    10000,
    'GBP',
    timestamp '2027-01-25 12:00:00' at time zone 'Europe/London',
    'Europe/London',
    false,
    null,
    null,
    'draft',
    false,
    false
  ),

  -- 3. FarmerMoni interest-free loan (GEEP 3.0)
  -- INTERNAL REVIEW NOTES (not in public text):
  -- - Verify: reported eligibility requirements on the official page.
  -- - Reports conflict on whether a national online portal is open (hybrid: portal + local GEEP desk officers in some states).
  -- - Funding type recorded as 'loan' (repayable, not a grant).
  -- - Required documents: not stated -> left empty.
  (
    'farmermoni-interest-free-loan-geep-3-0',
    'FarmerMoni interest-free loan (GEEP 3.0)',
    'Interest-free, collateral-free loans of up to ₦300,000 for eligible smallholder farmers. It is a loan that must be repaid, not a grant.',
    'Interest-free, collateral-free loans of up to ₦300,000 for eligible smallholder farmers. It is a loan that must be repaid, not a grant.',
    (select id from public.categories where slug = 'agriculture'),
    (select id from public.organisations where lower(trim(name)) = lower(trim('National Social Investment Programme Agency (NSIPA)')) and is_sample = false order by created_at asc limit 1),
    'https://geep.nsipa.gov.ng/',
    'https://geep.nsipa.gov.ng/',
    'Reported: Nigerian citizen, 18 or older, evidence of farming (owned or rented land), bank account, NIN, membership of a recognised farming cooperative or association.',
    'Up to ₦300,000 (NGN), interest-free, no collateral, repayable. No application fee reported.',
    '',
    'Smallholder farmers in Nigeria.',
    array['NG'],
    false,
    'Nigeria',
    'hybrid',
    'loan',
    null,
    300000,
    'NGN',
    null,
    null,
    true,
    null,
    null,
    'draft',
    false,
    false
  ),

  -- 4. Tony Elumelu Foundation Entrepreneurship Programme 2027
  -- INTERNAL REVIEW NOTES (not in public text):
  -- - Keep as draft until the official 2027 page is live and official deadline is confirmed.
  -- - Verify: 2027 rules for who_can_apply, eligibility (left empty), 2027 benefits (US$5,000 was reported for 2026), countries (all African countries).
  -- - amount_min / amount_max / currency left null until 2027 amount is confirmed.
  -- - Applications reported to open 1 January 2027; deadline not confirmed -> deadline_at left null.
  -- - Required documents: not stated -> left empty.
  (
    'tony-elumelu-foundation-entrepreneurship-programme-2027',
    'Tony Elumelu Foundation Entrepreneurship Programme 2027',
    'A pan-African programme offering seed capital, training and mentorship to entrepreneurs.',
    'A pan-African programme offering seed capital, training and mentorship to entrepreneurs.',
    (select id from public.categories where slug = 'entrepreneurship'),
    (select id from public.organisations where lower(trim(name)) = lower(trim('The Tony Elumelu Foundation')) and is_sample = false order by created_at asc limit 1),
    'https://www.tefconnect.com/',
    'https://www.tefconnect.com/',
    '',
    'Reported for 2026: US$5,000 non-refundable seed capital, training and mentorship.',
    '',
    'African entrepreneurs.',
    array[]::text[],
    false,
    'All African countries',
    'online',
    'grant',
    null,
    null,
    null,
    null,
    null,
    false,
    null,
    null,
    'draft',
    false,
    false
  )
on conflict (slug) do nothing;

commit;
