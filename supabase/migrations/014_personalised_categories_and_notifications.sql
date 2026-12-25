-- OpportunityForUs (OFU) — Migration 014: Personalised Category Access & Notifications
-- Run this in your Supabase project's SQL Editor. Never modifies earlier migrations.
-- 1. Adds selected_categories (strictly max 5) to profiles and backfills existing users from interests.
-- 2. Enforces per-user category visibility at the PostgreSQL Row-Level Security (RLS) layer.
-- 3. Adds push_subscriptions and notification_deliveries tables for Chrome Web Push & deduplicated email alerts.

-- 1. Profiles: store canonical category slugs (max 5) and push_updates preference
alter table public.profiles
  add column if not exists selected_categories text[] not null default '{}';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'chk_profiles_selected_categories_max5'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint chk_profiles_selected_categories_max5
      check (cardinality(selected_categories) <= 5);
  end if;
end $$;

alter table public.profiles
  alter column notification_preferences
  set default '{"email_updates": false, "deadline_reminders": false, "push_updates": false}'::jsonb;

update public.profiles
set notification_preferences =
  coalesce(notification_preferences, '{}'::jsonb)
  || case
    when coalesce(notification_preferences, '{}'::jsonb) ? 'push_updates' then '{}'::jsonb
    else '{"push_updates": false}'::jsonb
  end;

-- Preserve existing user accounts: backfill selected_categories (up to 5) from saved interests where empty
update public.profiles p
set selected_categories = coalesce((
  select array_agg(sub.slug order by sub.first_idx)
  from (
    select c.slug, min(u.ord) as first_idx
    from unnest(p.interests) with ordinality as u(val, ord)
    join public.categories c
      on lower(trim(u.val)) = lower(c.slug)
      or lower(trim(u.val)) = lower(c.name)
    group by c.slug
    order by min(u.ord)
    limit 5
  ) sub
), '{}')
where cardinality(p.selected_categories) = 0
  and cardinality(p.interests) > 0;

-- 2. Signup trigger: extract and sanitize selected_categories (strictly <= 5 valid slugs) & interests
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta_display_name text;
  meta_country text;
  meta_interests text[];
  meta_selected_categories text[];
  auth_provider text;
  meta_terms_accepted boolean;
  meta_terms_accepted_at timestamptz;
  meta_privacy_accepted_at timestamptz;
  meta_terms_version text;
begin
  meta_display_name := trim(coalesce(
    nullif(new.raw_user_meta_data ->> 'display_name', ''),
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'name', ''),
    nullif(new.raw_user_meta_data ->> 'user_name', ''),
    ''
  ));
  meta_country := nullif(trim(coalesce(new.raw_user_meta_data ->> 'country', '')), '');

  if jsonb_typeof(new.raw_user_meta_data -> 'selected_categories') = 'array' then
    select coalesce(array_agg(sub.slug order by sub.first_idx), '{}')
    into meta_selected_categories
    from (
      select c.slug, min(elems.ord) as first_idx
      from jsonb_array_elements_text(new.raw_user_meta_data -> 'selected_categories') with ordinality as elems(val, ord)
      join public.categories c
        on lower(trim(elems.val)) = lower(c.slug)
        or lower(trim(elems.val)) = lower(c.name)
      group by c.slug
      order by min(elems.ord)
      limit 5
    ) sub;
  else
    meta_selected_categories := '{}';
  end if;

  if jsonb_typeof(new.raw_user_meta_data -> 'interests') = 'array' then
    select coalesce(array_agg(trim(elem)), '{}')
    into meta_interests
    from jsonb_array_elements_text(new.raw_user_meta_data -> 'interests') as elem
    where length(trim(elem)) > 0;
  else
    meta_interests := '{}';
  end if;

  -- Fallback backfill if only interests were supplied in metadata
  if cardinality(meta_selected_categories) = 0 and cardinality(meta_interests) > 0 then
    select coalesce(array_agg(sub.slug order by sub.first_idx), '{}')
    into meta_selected_categories
    from (
      select c.slug, min(u.ord) as first_idx
      from unnest(meta_interests) with ordinality as u(val, ord)
      join public.categories c
        on lower(trim(u.val)) = lower(c.slug)
        or lower(trim(u.val)) = lower(c.name)
      group by c.slug
      order by min(u.ord)
      limit 5
    ) sub;
  end if;

  if cardinality(meta_interests) = 0 and cardinality(meta_selected_categories) > 0 then
    select coalesce(array_agg(c.name order by u.ord), '{}')
    into meta_interests
    from unnest(meta_selected_categories) with ordinality as u(slug, ord)
    join public.categories c on c.slug = u.slug;
  end if;

  auth_provider := lower(coalesce(new.raw_app_meta_data ->> 'provider', 'email'));
  meta_terms_accepted :=
    (coalesce(new.raw_user_meta_data ->> 'terms_accepted', '') = 'true')
    or (auth_provider <> 'email');

  if meta_terms_accepted then
    begin
      meta_terms_accepted_at := coalesce(
        nullif(trim(new.raw_user_meta_data ->> 'terms_accepted_at'), '')::timestamptz,
        now()
      );
    exception when others then
      meta_terms_accepted_at := now();
    end;

    begin
      meta_privacy_accepted_at := coalesce(
        nullif(trim(new.raw_user_meta_data ->> 'privacy_accepted_at'), '')::timestamptz,
        meta_terms_accepted_at
      );
    exception when others then
      meta_privacy_accepted_at := meta_terms_accepted_at;
    end;

    meta_terms_version := coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'terms_version'), ''),
      '2026-12'
    );
  else
    meta_terms_accepted_at := null;
    meta_privacy_accepted_at := null;
    meta_terms_version := null;
  end if;

  insert into public.profiles (
    id,
    display_name,
    country,
    interests,
    selected_categories,
    terms_accepted_at,
    privacy_accepted_at,
    terms_version
  )
  values (
    new.id,
    meta_display_name,
    meta_country,
    coalesce(meta_interests, '{}'),
    coalesce(meta_selected_categories, '{}'),
    meta_terms_accepted_at,
    meta_privacy_accepted_at,
    meta_terms_version
  )
  on conflict (id) do update set
    display_name = case
      when length(trim(coalesce(public.profiles.display_name, ''))) = 0 then excluded.display_name
      else public.profiles.display_name
    end,
    country = coalesce(public.profiles.country, excluded.country),
    interests = case
      when cardinality(public.profiles.interests) = 0 then excluded.interests
      else public.profiles.interests
    end,
    selected_categories = case
      when cardinality(public.profiles.selected_categories) = 0 then excluded.selected_categories
      else public.profiles.selected_categories
    end,
    terms_accepted_at = coalesce(public.profiles.terms_accepted_at, excluded.terms_accepted_at),
    privacy_accepted_at = coalesce(public.profiles.privacy_accepted_at, excluded.privacy_accepted_at),
    terms_version = coalesce(public.profiles.terms_version, excluded.terms_version);

  insert into public.user_roles (user_id, role)
  values (new.id, 'user')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

-- 3. RLS helper for per-user category visibility
--    - Anonymous visitors (auth.uid() is null) can browse all published opportunities.
--    - Moderators and admins retain full directory access.
--    - Signed-in standard users ONLY see published opportunities in their selected_categories.
create or replace function public.current_user_can_view_opportunity_category(target_category_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    auth.uid() is null
    or public.is_moderator_or_admin()
    or exists (
      select 1
      from public.profiles p
      join public.categories c on c.id = target_category_id
      where p.id = auth.uid()
        and c.slug = any(p.selected_categories)
    );
$$;

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (
    auth.uid() = id
    and cardinality(selected_categories) <= 5
  );

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and cardinality(selected_categories) <= 5
  );

drop policy if exists "opportunities_public_published_select" on public.opportunities;
create policy "opportunities_public_published_select"
  on public.opportunities for select
  using (
    public.is_moderator_or_admin()
    or (
      status = 'published'
      and public.current_user_can_view_opportunity_category(category_id)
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
        and o.status = 'published'
        and public.current_user_can_view_opportunity_category(o.category_id)
    )
  );

drop policy if exists "organisations_public_published_select" on public.organisations;
create policy "organisations_public_published_select"
  on public.organisations for select
  using (
    public.is_moderator_or_admin()
    or exists (
      select 1
      from public.opportunities o
      where o.organisation_id = organisations.id
        and o.status = 'published'
        and public.current_user_can_view_opportunity_category(o.category_id)
    )
  );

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
        and public.current_user_can_view_opportunity_category(o.category_id)
    )
  );

-- 4. Chrome / Browser Web Push subscriptions (per-user, strict RLS)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth_secret text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_push_subscriptions_user_id
  on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

drop policy if exists "push_subscriptions_select_own" on public.push_subscriptions;
create policy "push_subscriptions_select_own"
  on public.push_subscriptions for select
  using (auth.uid() = user_id);

drop policy if exists "push_subscriptions_insert_own" on public.push_subscriptions;
create policy "push_subscriptions_insert_own"
  on public.push_subscriptions for insert
  with check (auth.uid() = user_id);

drop policy if exists "push_subscriptions_update_own" on public.push_subscriptions;
create policy "push_subscriptions_update_own"
  on public.push_subscriptions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "push_subscriptions_delete_own" on public.push_subscriptions;
create policy "push_subscriptions_delete_own"
  on public.push_subscriptions for delete
  using (auth.uid() = user_id);

drop trigger if exists trg_push_subscriptions_updated_at on public.push_subscriptions;
create trigger trg_push_subscriptions_updated_at
  before update on public.push_subscriptions
  for each row execute function public.set_updated_at();

-- 5. Notification deliveries log (prevents duplicate emails and push alerts per opportunity/user/channel)
create table if not exists public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  channel text not null check (channel in ('email', 'push')),
  status text not null check (status in ('sent', 'failed', 'skipped')),
  error_message text,
  sent_at timestamptz not null default now(),
  constraint uq_notification_deliveries_opp_user_channel unique (opportunity_id, user_id, channel)
);

create index if not exists idx_notification_deliveries_opp_channel
  on public.notification_deliveries (opportunity_id, channel);

create index if not exists idx_notification_deliveries_user_sent
  on public.notification_deliveries (user_id, sent_at desc);

alter table public.notification_deliveries enable row level security;

drop policy if exists "notification_deliveries_admin_select" on public.notification_deliveries;
create policy "notification_deliveries_admin_select"
  on public.notification_deliveries for select
  using (public.is_admin());
