-- OpportunityForUs (OFU) — Promote Your Account to Admin
-- Run this ONE TIME in your Supabase project's SQL Editor (Dashboard -> SQL Editor -> New query).
-- Replace REPLACE_WITH_YOUR_EMAIL below with the exact email address you signed up with.
-- Keep the single quotes around your email address.

do $$
declare
  target_email text := lower(trim('REPLACE_WITH_YOUR_EMAIL'));
  target_user_id uuid;
begin
  if target_email = '' or target_email = 'replace_with_your_email' then
    raise exception 'Please replace REPLACE_WITH_YOUR_EMAIL with your real email address before running this query.';
  end if;

  select id
  into target_user_id
  from auth.users
  where lower(email) = target_email
  limit 1;

  if target_user_id is null then
    raise exception 'No account found for email: %. Sign up on the app and verify your email first, then re-run this query.', target_email;
  end if;

  insert into public.user_roles (user_id, role)
  values (target_user_id, 'admin')
  on conflict (user_id)
  do update set role = 'admin';

  raise notice 'Success: % (%) is now an admin.', target_email, target_user_id;
end;
$$;

-- Quick confirmation check (shows your email and assigned role)
select
  u.email,
  r.role,
  r.created_at
from public.user_roles r
join auth.users u on u.id = r.user_id
where r.role in ('admin', 'moderator')
order by r.created_at asc;
