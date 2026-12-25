-- OpportunityForUs (OFU) — Migration 011: Sign-up Consent Tracking
-- Run this in your Supabase project's SQL Editor. Does not modify 001–010.
-- Stores when a person accepted the Terms of Use and Privacy Policy and which version they accepted.

alter table public.profiles
  add column if not exists terms_accepted_at timestamptz,
  add column if not exists privacy_accepted_at timestamptz,
  add column if not exists terms_version text;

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

  if jsonb_typeof(new.raw_user_meta_data -> 'interests') = 'array' then
    select coalesce(array_agg(trim(elem)), '{}')
    into meta_interests
    from jsonb_array_elements_text(new.raw_user_meta_data -> 'interests') as elem
    where length(trim(elem)) > 0;
  else
    meta_interests := '{}';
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
    terms_accepted_at,
    privacy_accepted_at,
    terms_version
  )
  values (
    new.id,
    meta_display_name,
    meta_country,
    coalesce(meta_interests, '{}'),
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
    terms_accepted_at = coalesce(public.profiles.terms_accepted_at, excluded.terms_accepted_at),
    privacy_accepted_at = coalesce(public.profiles.privacy_accepted_at, excluded.privacy_accepted_at),
    terms_version = coalesce(public.profiles.terms_version, excluded.terms_version);

  -- Strictly force the normal 'user' role; never trust client metadata for roles
  insert into public.user_roles (user_id, role)
  values (new.id, 'user')
  on conflict (user_id) do nothing;

  return new;
end;
$$;
