-- OpportunityForUs (OFU) — Migration 012: Automatic Expiry & Scheduled Job
--
-- SAFETY & RULES:
-- - Does not edit any older migrations.
-- - Safe to run multiple times (idempotent function, policies, and cron schedule).
-- - Expires ONLY published listings where is_rolling = false and deadline_at <= now().
-- - Rolling listings (is_rolling = true) and listings without a deadline_at NEVER expire.
-- - Writes a permanent System entry to moderation_log whenever a listing auto-expires.
-- - Allows public read access to expired listings so visitors who ask to see expired
--   listings in Explore (or open an older link) still see them clearly badged as Expired,
--   while preventing new saves on expired listings.
-- - Schedules pg_cron (when available on the database project) to run every 15 minutes
--   even when the web service is asleep.

begin;

-- 1. Ensure moderation_log has metadata jsonb column (safe if 010 was already applied)
alter table public.moderation_log
  add column if not exists metadata jsonb not null default '{}'::jsonb;

-- 2. Keep index helpful for auto-expiry scans
create index if not exists idx_opportunities_auto_expiry
  on public.opportunities (status, is_rolling, deadline_at)
  where status = 'published' and is_rolling = false and deadline_at is not null;

-- 3. Update public RLS SELECT policies so 'expired' listings can be viewed ONLY when
--    explicitly requested (e.g. Explore Expired filter or older shared links),
--    while draft/submitted/under_review/rejected/archived stay strictly hidden.
alter table public.opportunities enable row level security;
alter table public.organisations enable row level security;
alter table public.opportunity_tags enable row level security;
alter table public.saved_opportunities enable row level security;

drop policy if exists "opportunities_public_published_select" on public.opportunities;
create policy "opportunities_public_published_select"
  on public.opportunities for select
  using (status in ('published', 'expired') or public.is_moderator_or_admin());

drop policy if exists "organisations_public_published_select" on public.organisations;
create policy "organisations_public_published_select"
  on public.organisations for select
  using (
    public.is_moderator_or_admin()
    or exists (
      select 1
      from public.opportunities o
      where o.organisation_id = organisations.id
        and o.status in ('published', 'expired')
    )
  );

drop policy if exists "opportunity_tags_public_select" on public.opportunity_tags;
create policy "opportunity_tags_public_select"
  on public.opportunity_tags for select
  using (
    public.is_moderator_or_admin()
    or exists (
      select 1
      from public.opportunities o
      where o.id = opportunity_tags.opportunity_id
        and o.status in ('published', 'expired')
    )
  );

-- Prevent users from saving newly expired listings (already-saved items remain readable/removable)
drop policy if exists "saved_opportunities_insert_own" on public.saved_opportunities;
create policy "saved_opportunities_insert_own"
  on public.saved_opportunities for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.opportunities o
      where o.id = saved_opportunities.opportunity_id
        and o.status = 'published'
        and (o.is_rolling = true or o.deadline_at is null or o.deadline_at > now())
    )
  );

-- 4. Database function: expire overdue non-rolling published listings + record System log entries
create or replace function public.expire_past_deadline_opportunities()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  expired_count integer := 0;
begin
  with expired_rows as (
    update public.opportunities o
    set status = 'expired'
    where o.status = 'published'
      and o.is_rolling = false
      and o.deadline_at is not null
      and o.deadline_at <= now()
    returning o.id, o.title, o.slug, o.deadline_at, o.organisation_id
  ),
  inserted_logs as (
    insert into public.moderation_log (
      actor_id,
      action,
      target_type,
      target_id,
      reason,
      metadata
    )
    select
      null,
      'auto_expired',
      'opportunity',
      e.id,
      'Deadline passed automatically for “' || e.title || '”',
      jsonb_build_object(
        'title', e.title,
        'slug', e.slug,
        'organisation', coalesce(org.name, 'Unknown organisation'),
        'status', 'expired',
        'previous_status', 'published',
        'deadline_at', e.deadline_at,
        'auto_expired', true
      )
    from expired_rows e
    left join public.organisations org on org.id = e.organisation_id
    returning id
  )
  select count(*) into expired_count from expired_rows;

  return coalesce(expired_count, 0);
end;
$$;

revoke all on function public.expire_past_deadline_opportunities() from public;
grant execute on function public.expire_past_deadline_opportunities() to service_role, postgres;

commit;

-- 5. Schedule pg_cron job (runs every 15 minutes in Supabase even when Render is asleep).
--    Wrapped safely so migration still completes if pg_cron is not yet enabled on the project.
do $$
declare
  existing_job_id bigint;
begin
  begin
    create extension if not exists pg_cron;
  exception when others then
    raise notice 'pg_cron extension could not be enabled automatically: %', sqlerrm;
  end;

  if exists (select 1 from pg_namespace where nspname = 'cron') then
    for existing_job_id in
      select jobid
      from cron.job
      where jobname = 'ofu-auto-expire-opportunities'
    loop
      perform cron.unschedule(existing_job_id);
    end loop;

    perform cron.schedule(
      'ofu-auto-expire-opportunities',
      '*/15 * * * *',
      'select public.expire_past_deadline_opportunities();'
    );
  end if;
exception when others then
  raise notice 'Skipping pg_cron schedule setup (%). App-level queries will still enforce auto-expiry.', sqlerrm;
end;
$$;

-- 6. Run once immediately to expire any listings whose deadline has already passed
select public.expire_past_deadline_opportunities();
