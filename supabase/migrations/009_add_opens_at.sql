-- OpportunityForUs (OFU) — Migration 009: Add Applications Open Date (opens_at)
--
-- SAFETY & RULES:
-- - Does not edit any older migrations.
-- - Adds nullable opens_at (timestamptz) to public.opportunities.
-- - Adds check constraint ensuring opens_at < deadline_at whenever both are set.
-- - Safe to run multiple times (idempotent column, constraint, index, and updates).
-- - Back-fills ONLY the exact dates supplied:
--   * Caine Prize for African Writing 2027: 23 November 2026, 00:01 GMT (Europe/London).
--   * Tony Elumelu Foundation Entrepreneurship Programme 2027: 1 January 2027 (date only; kept as draft).
--   * Acumen Green RISE West Africa Fellowship 2027: left empty (null).
--   * FarmerMoni interest-free loan (GEEP 3.0): left empty (null).

begin;

-- 1. Add nullable opens_at column if missing
alter table public.opportunities
  add column if not exists opens_at timestamptz;

-- 2. Enforce opens_at < deadline_at whenever both dates are set
alter table public.opportunities
  drop constraint if exists chk_opportunities_opens_before_deadline;

alter table public.opportunities
  add constraint chk_opportunities_opens_before_deadline
  check (opens_at is null or deadline_at is null or opens_at < deadline_at);

-- 3. Index for fast sorting/filtering by opening date
create index if not exists idx_opportunities_status_opens
  on public.opportunities (status, opens_at asc);

-- 4. Back-fill supplied opening dates only (never touches status, is_verified, or other rows)

-- Caine Prize for African Writing 2027: 23 November 2026, 00:01 GMT (Europe/London)
update public.opportunities
set opens_at = timestamp '2026-11-23 00:01:00' at time zone 'Europe/London'
where slug = 'caine-prize-for-african-writing-2027';

-- Tony Elumelu Foundation Entrepreneurship Programme 2027: 1 January 2027 (date only; stays draft)
update public.opportunities
set opens_at = timestamp '2027-01-01 00:00:00' at time zone 'UTC'
where slug = 'tony-elumelu-foundation-entrepreneurship-programme-2027';

-- Acumen Green RISE and FarmerMoni are intentionally left empty (opens_at = null).

commit;
