-- OpportunityForUs (OFU) — Step 3 Migration 002: Row-Level Security (RLS) Policies
-- Run this second in your Supabase project's SQL Editor.

-- Role helper functions (security definer avoids recursive RLS lookups on user_roles)
create or replace function public.has_role(target_user_id uuid, required_role text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles ur
    where ur.user_id = target_user_id
      and ur.role = required_role
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.has_role(auth.uid(), 'admin'), false);
$$;

create or replace function public.is_moderator_or_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'moderator'),
    false
  );
$$;

-- Enable RLS on all tables
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.organisations enable row level security;
alter table public.categories enable row level security;
alter table public.tags enable row level security;
alter table public.opportunities enable row level security;
alter table public.opportunity_tags enable row level security;
alter table public.saved_opportunities enable row level security;
alter table public.reports enable row level security;
alter table public.moderation_log enable row level security;

-- 1. profiles: users read/write only their own profile; admins can read for support
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 2. user_roles: users can read their own role only; ONLY admins can insert/update/delete roles
drop policy if exists "user_roles_select_own_or_admin" on public.user_roles;
create policy "user_roles_select_own_or_admin"
  on public.user_roles for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "user_roles_admin_insert" on public.user_roles;
create policy "user_roles_admin_insert"
  on public.user_roles for insert
  with check (public.is_admin());

drop policy if exists "user_roles_admin_update" on public.user_roles;
create policy "user_roles_admin_update"
  on public.user_roles for update
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "user_roles_admin_delete" on public.user_roles;
create policy "user_roles_admin_delete"
  on public.user_roles for delete
  using (public.is_admin());

-- 3. categories: public reads active categories; ONLY admins manage categories
drop policy if exists "categories_public_select" on public.categories;
create policy "categories_public_select"
  on public.categories for select
  using (is_active = true or public.is_admin());

drop policy if exists "categories_admin_insert" on public.categories;
create policy "categories_admin_insert"
  on public.categories for insert
  with check (public.is_admin());

drop policy if exists "categories_admin_update" on public.categories;
create policy "categories_admin_update"
  on public.categories for update
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "categories_admin_delete" on public.categories;
create policy "categories_admin_delete"
  on public.categories for delete
  using (public.is_admin());

-- 4. tags: public reads all tags; moderators/admins manage tags
drop policy if exists "tags_public_select" on public.tags;
create policy "tags_public_select"
  on public.tags for select
  using (true);

drop policy if exists "tags_mod_admin_insert" on public.tags;
create policy "tags_mod_admin_insert"
  on public.tags for insert
  with check (public.is_moderator_or_admin());

drop policy if exists "tags_mod_admin_update" on public.tags;
create policy "tags_mod_admin_update"
  on public.tags for update
  using (public.is_moderator_or_admin())
  with check (public.is_moderator_or_admin());

drop policy if exists "tags_admin_delete" on public.tags;
create policy "tags_admin_delete"
  on public.tags for delete
  using (public.is_admin());

-- 5. organisations: public reads organisations that have at least one published opportunity; moderators/admins manage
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
    )
  );

drop policy if exists "organisations_mod_admin_insert" on public.organisations;
create policy "organisations_mod_admin_insert"
  on public.organisations for insert
  with check (public.is_moderator_or_admin());

drop policy if exists "organisations_mod_admin_update" on public.organisations;
create policy "organisations_mod_admin_update"
  on public.organisations for update
  using (public.is_moderator_or_admin())
  with check (public.is_moderator_or_admin());

drop policy if exists "organisations_admin_delete" on public.organisations;
create policy "organisations_admin_delete"
  on public.organisations for delete
  using (public.is_admin());

-- 6. opportunities:
--    - Public (and normal users) read ONLY published listings
--    - Moderators and admins read & manage all listings (trigger blocks non-admins from verifying)
drop policy if exists "opportunities_public_published_select" on public.opportunities;
create policy "opportunities_public_published_select"
  on public.opportunities for select
  using (status = 'published' or public.is_moderator_or_admin());

drop policy if exists "opportunities_mod_admin_insert" on public.opportunities;
create policy "opportunities_mod_admin_insert"
  on public.opportunities for insert
  with check (public.is_moderator_or_admin());

drop policy if exists "opportunities_mod_admin_update" on public.opportunities;
create policy "opportunities_mod_admin_update"
  on public.opportunities for update
  using (public.is_moderator_or_admin())
  with check (public.is_moderator_or_admin());

drop policy if exists "opportunities_admin_delete" on public.opportunities;
create policy "opportunities_admin_delete"
  on public.opportunities for delete
  using (public.is_admin());

-- 7. opportunity_tags: public reads tags on published opportunities; moderators/admins manage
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
    )
  );

drop policy if exists "opportunity_tags_mod_admin_insert" on public.opportunity_tags;
create policy "opportunity_tags_mod_admin_insert"
  on public.opportunity_tags for insert
  with check (public.is_moderator_or_admin());

drop policy if exists "opportunity_tags_mod_admin_delete" on public.opportunity_tags;
create policy "opportunity_tags_mod_admin_delete"
  on public.opportunity_tags for delete
  using (public.is_moderator_or_admin());

-- 8. saved_opportunities: users read/insert/delete only their own saved items (for published listings)
drop policy if exists "saved_opportunities_select_own" on public.saved_opportunities;
create policy "saved_opportunities_select_own"
  on public.saved_opportunities for select
  using (auth.uid() = user_id);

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
    )
  );

drop policy if exists "saved_opportunities_delete_own" on public.saved_opportunities;
create policy "saved_opportunities_delete_own"
  on public.saved_opportunities for delete
  using (auth.uid() = user_id);

-- 9. reports: users read/create only their own reports; moderators & admins manage all reports
drop policy if exists "reports_select_own_or_mod" on public.reports;
create policy "reports_select_own_or_mod"
  on public.reports for select
  using (auth.uid() = reporter_id or public.is_moderator_or_admin());

drop policy if exists "reports_insert_own" on public.reports;
create policy "reports_insert_own"
  on public.reports for insert
  with check (auth.uid() = reporter_id);

drop policy if exists "reports_mod_admin_update" on public.reports;
create policy "reports_mod_admin_update"
  on public.reports for update
  using (public.is_moderator_or_admin())
  with check (public.is_moderator_or_admin());

-- 10. moderation_log: moderators & admins can read and append; never editable or deletable
drop policy if exists "moderation_log_mod_admin_select" on public.moderation_log;
create policy "moderation_log_mod_admin_select"
  on public.moderation_log for select
  using (public.is_moderator_or_admin());

drop policy if exists "moderation_log_mod_admin_insert" on public.moderation_log;
create policy "moderation_log_mod_admin_insert"
  on public.moderation_log for insert
  with check (public.is_moderator_or_admin() and actor_id = auth.uid());
