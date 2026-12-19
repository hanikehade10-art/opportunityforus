-- OpportunityForUs (OFU) — Step 3 Migration 001: Core Schema, Indexes, Full-Text Search & Verification Enforcement
-- Run this first in your new Supabase project's SQL Editor.

create extension if not exists pgcrypto;

-- 1. Profiles (1:1 with auth.users; education fields strictly optional)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  country text,
  interests text[] not null default '{}',
  skills text[] not null default '{}',
  professions text[] not null default '{}',
  preferred_locations text[] not null default '{}',
  -- Optional education fields (never required anywhere)
  education_level text,
  field_of_study text,
  institution text,
  notification_preferences jsonb not null default '{"email_updates": false, "deadline_reminders": false}'::jsonb,
  created_at timestamptz not null default now()
);

-- 2. User roles (strictly separated from profiles so users cannot self-edit roles)
create table if not exists public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'user' check (role in ('user', 'moderator', 'admin')),
  created_at timestamptz not null default now()
);

-- 3. Organisations
create table if not exists public.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  website text,
  contact_email text,
  country text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

-- 4. Categories (admin-editable; seeded with all 12 core categories)
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null default '',
  parent_id uuid references public.categories(id) on delete set null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 5. Tags (subcategories and audience tags)
create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  tag_type text not null default 'audience' check (tag_type in ('audience', 'subcategory', 'topic')),
  created_at timestamptz not null default now()
);

-- 6. Opportunities
create table if not exists public.opportunities (
  -- Identity
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  summary text not null,
  description text not null,

  -- Links
  category_id uuid not null references public.categories(id) on delete restrict,
  organisation_id uuid not null references public.organisations(id) on delete restrict,
  source_url text not null,
  apply_url text not null,

  -- Who and what
  eligibility_text text not null,
  benefits_text text not null default '',
  required_documents text not null default '',
  who_can_apply text not null,

  -- Where
  eligible_countries text[] not null default '{}',
  is_worldwide boolean not null default false,
  location_text text not null,
  format text not null check (format in ('online', 'physical', 'hybrid')),

  -- Money
  funding_type text not null default 'unpaid',
  amount_min numeric,
  amount_max numeric,
  currency text,

  -- Dates
  deadline_at timestamptz,
  deadline_timezone text,
  is_rolling boolean not null default false,
  last_checked_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Status
  status text not null default 'draft' check (
    status in ('draft', 'submitted', 'under_review', 'published', 'rejected', 'expired', 'archived')
  ),

  -- Verification (strictly separate from published; admin + evidence only)
  is_verified boolean not null default false,
  verified_by uuid references auth.users(id) on delete set null,
  verified_at timestamptz,
  verification_evidence text,

  -- Development / sample flag
  is_sample boolean not null default false,

  -- Full-text search vector
  search_vector tsvector generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(summary, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(who_can_apply, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(location_text, '')), 'C') ||
    setweight(to_tsvector('english', coalesce(description, '')), 'C') ||
    setweight(to_tsvector('english', coalesce(eligibility_text, '')), 'D')
  ) stored
);

-- 7. Opportunity tags (many-to-many)
create table if not exists public.opportunity_tags (
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  primary key (opportunity_id, tag_id)
);

-- 8. Saved opportunities (bookmarks)
create table if not exists public.saved_opportunities (
  user_id uuid not null references auth.users(id) on delete cascade,
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  saved_at timestamptz not null default now(),
  primary key (user_id, opportunity_id)
);

-- 9. Reports
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  reporter_id uuid references auth.users(id) on delete set null,
  reason text not null,
  details text not null default '',
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  outcome text,
  created_at timestamptz not null default now()
);

-- 10. Moderation log (append-only audit trail)
create table if not exists public.moderation_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id uuid not null,
  reason text,
  evidence_reference text,
  created_at timestamptz not null default now()
);

-- Indexes for fast filtering, sorting, and full-text search
create index if not exists idx_opportunities_search_vector on public.opportunities using gin (search_vector);
create index if not exists idx_opportunities_eligible_countries on public.opportunities using gin (eligible_countries);
create index if not exists idx_opportunities_status_published on public.opportunities (status, published_at desc);
create index if not exists idx_opportunities_status_deadline on public.opportunities (status, deadline_at asc);
create index if not exists idx_opportunities_category on public.opportunities (category_id);
create index if not exists idx_opportunities_organisation on public.opportunities (organisation_id);
create index if not exists idx_opportunities_format on public.opportunities (format);
create index if not exists idx_opportunities_verified on public.opportunities (is_verified);
create index if not exists idx_opportunities_sample on public.opportunities (is_sample);

create index if not exists idx_categories_sort on public.categories (is_active, sort_order asc);
create index if not exists idx_saved_opportunities_user on public.saved_opportunities (user_id, saved_at desc);
create index if not exists idx_reports_opportunity on public.reports (opportunity_id);
create index if not exists idx_reports_status on public.reports (status, created_at desc);
create index if not exists idx_moderation_log_target on public.moderation_log (target_type, target_id, created_at desc);

-- Keep updated_at current on opportunities
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_opportunities_updated_at on public.opportunities;
create trigger trg_opportunities_updated_at
before update on public.opportunities
for each row
execute function public.set_updated_at();

-- Auto-create profile + default 'user' role when a new auth user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', '')
  )
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role)
  values (new.id, 'user')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();

-- Enforce verification rules at database level:
-- 1. Only an admin can set or modify verification fields.
-- 2. Setting is_verified = true requires verified_by (must be admin) and verification_evidence.
create or replace function public.enforce_opportunity_verification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  acting_uid uuid;
  actor_is_admin boolean := false;
begin
  acting_uid := auth.uid();

  if (tg_op = 'INSERT' and new.is_verified = true)
     or (tg_op = 'UPDATE' and (
       new.is_verified is distinct from old.is_verified
       or new.verified_by is distinct from old.verified_by
       or new.verified_at is distinct from old.verified_at
       or new.verification_evidence is distinct from old.verification_evidence
     )) then

    if acting_uid is not null then
      select exists (
        select 1 from public.user_roles ur
        where ur.user_id = acting_uid and ur.role = 'admin'
      ) into actor_is_admin;

      if not actor_is_admin then
        raise exception 'Only an admin can modify verification status.';
      end if;
    end if;

    if new.is_verified = true then
      if new.verified_by is null then
        raise exception 'verified_by is required when setting is_verified = true.';
      end if;

      if not exists (
        select 1 from public.user_roles ur
        where ur.user_id = new.verified_by and ur.role = 'admin'
      ) then
        raise exception 'verified_by must belong to a user with the admin role.';
      end if;

      if new.verified_at is null then
        new.verified_at := now();
      end if;

      if length(trim(coalesce(new.verification_evidence, ''))) < 5 then
        raise exception 'verification_evidence must be recorded when setting is_verified = true.';
      end if;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_opportunity_verification on public.opportunities;
create trigger trg_enforce_opportunity_verification
before insert or update on public.opportunities
for each row
execute function public.enforce_opportunity_verification();

-- Seed the 12 core categories (idempotent)
insert into public.categories (name, slug, description, sort_order, is_active)
values
  ('Education', 'education', 'Scholarships, bursaries, grants for study, educational support, and exchange programmes.', 1, true),
  ('Funding', 'funding', 'Personal development support, business grants, startup funding, fellowships, and financial assistance.', 2, true),
  ('Work', 'work', 'Jobs, internships, apprenticeships, freelance work, gigs, and graduate opportunities.', 3, true),
  ('Learning', 'learning', 'Free or paid courses, skills training, bootcamps, workshops, and certifications.', 4, true),
  ('Competitions', 'competitions', 'Hackathons, innovation challenges, writing contests, creative competitions, awards, and prize programmes.', 5, true),
  ('Business', 'business', 'Contracts, tenders, procurement opportunities, supplier registration, market access, and business development.', 6, true),
  ('Entrepreneurship', 'entrepreneurship', 'Incubators, accelerators, mentorship, pitch events, and business support.', 7, true),
  ('Trades and services', 'trades-and-services', 'Clients, gigs, work leads, tools support, and opportunities for artisans and service providers.', 8, true),
  ('Agriculture', 'agriculture', 'Farmer support, agricultural funding, equipment support, training, and market opportunities.', 9, true),
  ('Creative industries', 'creative-industries', 'Fashion, beauty, design, media, arts, entertainment, and creator programmes.', 10, true),
  ('Community and social impact', 'community-and-social-impact', 'Volunteering, empowerment, grants, local initiatives, and development programmes.', 11, true),
  ('Other', 'other', 'Emerging professions, cross-sector programmes, and opportunities outside traditional labels.', 12, true)
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;
