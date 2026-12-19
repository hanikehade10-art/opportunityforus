-- OpportunityForUs (OFU) — Step 5 Part B Migration 007: OAuth Name Fallback on Signup
-- Run this in your Supabase project's SQL Editor. Does not modify 001–006.
-- Ensures Google & GitHub OAuth signups save display_name automatically while forcing role = 'user'.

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

  insert into public.profiles (id, display_name, country, interests)
  values (
    new.id,
    meta_display_name,
    meta_country,
    coalesce(meta_interests, '{}')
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
    end;

  -- Strictly force the normal 'user' role; never trust client metadata for roles
  insert into public.user_roles (user_id, role)
  values (new.id, 'user')
  on conflict (user_id) do nothing;

  return new;
end;
$$;
