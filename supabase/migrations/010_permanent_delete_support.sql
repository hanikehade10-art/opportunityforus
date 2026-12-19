-- OpportunityForUs (OFU) — Migration 010: Permanent Delete Support, Report Preservation & Admin-Only RLS
--
-- SAFETY & RULES:
-- - Does not edit any older migrations.
-- - Safe to run multiple times (idempotent columns, constraints, trigger, and policies).
-- - Preserves reports when an opportunity is permanently deleted (marks them "listing deleted"
--   and keeps the listing title and slug so staff can still read them).
-- - Keeps saved_opportunities cleanup automatic (ON DELETE CASCADE).
-- - Adds optional metadata jsonb column to moderation_log so delete audit records stay complete.
-- - Enforces admin-only DELETE rules at the database level for opportunities and organisations.

begin;

-- 1. Keep reports when an opportunity is deleted (set opportunity_id to null instead of cascading)
alter table public.reports
  add column if not exists deleted_opportunity_title text,
  add column if not exists deleted_opportunity_slug text,
  add column if not exists listing_deleted boolean not null default false,
  add column if not exists listing_deleted_at timestamptz;

alter table public.reports
  alter column opportunity_id drop not null;

-- Replace the foreign key on reports.opportunity_id with ON DELETE SET NULL
do $$
declare
  fk_record record;
begin
  for fk_record in
    select conname
    from pg_constraint
    where conrelid = 'public.reports'::regclass
      and contype = 'f'
      and conkey = array[
        (
          select attnum
          from pg_attribute
          where attrelid = 'public.reports'::regclass
            and attname = 'opportunity_id'
        )
      ]
  loop
    execute format('alter table public.reports drop constraint if exists %I', fk_record.conname);
  end loop;
end;
$$;

alter table public.reports
  add constraint reports_opportunity_id_fkey
  foreign key (opportunity_id)
  references public.opportunities(id)
  on delete set null;

create index if not exists idx_reports_listing_deleted
  on public.reports (listing_deleted, created_at desc);

-- 2. Automatically snapshot title/slug and mark reports "listing deleted" BEFORE any opportunity delete
create or replace function public.preserve_reports_before_opportunity_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.reports
  set
    deleted_opportunity_title = old.title,
    deleted_opportunity_slug = old.slug,
    listing_deleted = true,
    listing_deleted_at = now()
  where opportunity_id = old.id;

  return old;
end;
$$;

drop trigger if exists trg_preserve_reports_before_opportunity_delete on public.opportunities;
create trigger trg_preserve_reports_before_opportunity_delete
before delete on public.opportunities
for each row
execute function public.preserve_reports_before_opportunity_delete();

-- 3. Add structured metadata column on moderation_log for permanent delete snapshots
alter table public.moderation_log
  add column if not exists metadata jsonb not null default '{}'::jsonb;

-- 4. Re-assert admin-only DELETE enforcement at the database level
alter table public.opportunities enable row level security;
alter table public.organisations enable row level security;
alter table public.reports enable row level security;
alter table public.moderation_log enable row level security;

drop policy if exists "opportunities_admin_delete" on public.opportunities;
create policy "opportunities_admin_delete"
  on public.opportunities for delete
  using (public.is_admin());

drop policy if exists "organisations_admin_delete" on public.organisations;
create policy "organisations_admin_delete"
  on public.organisations for delete
  using (public.is_admin());

-- Ensure organisations cannot be deleted while any opportunity still references them
do $$
declare
  fk_record record;
begin
  for fk_record in
    select conname
    from pg_constraint
    where conrelid = 'public.opportunities'::regclass
      and contype = 'f'
      and conkey = array[
        (
          select attnum
          from pg_attribute
          where attrelid = 'public.opportunities'::regclass
            and attname = 'organisation_id'
        )
      ]
  loop
    execute format('alter table public.opportunities drop constraint if exists %I', fk_record.conname);
  end loop;
end;
$$;

alter table public.opportunities
  add constraint opportunities_organisation_id_fkey
  foreign key (organisation_id)
  references public.organisations(id)
  on delete restrict;

-- Ensure saved_opportunities rows are always removed when a listing is deleted
do $$
declare
  fk_record record;
begin
  for fk_record in
    select conname
    from pg_constraint
    where conrelid = 'public.saved_opportunities'::regclass
      and contype = 'f'
      and conkey = array[
        (
          select attnum
          from pg_attribute
          where attrelid = 'public.saved_opportunities'::regclass
            and attname = 'opportunity_id'
        )
      ]
  loop
    execute format('alter table public.saved_opportunities drop constraint if exists %I', fk_record.conname);
  end loop;
end;
$$;

alter table public.saved_opportunities
  add constraint saved_opportunities_opportunity_id_fkey
  foreign key (opportunity_id)
  references public.opportunities(id)
  on delete cascade;

commit;
