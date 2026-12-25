-- OpportunityForUs (OFU) — Migration 013: Optional Listing Images & Secure Storage Bucket
-- Note: Migration 012 (012_auto_expiry.sql) already exists in supabase/migrations/,
-- so this new migration uses sequential number 013 without modifying any older migration.
--
-- SAFETY & RULES:
-- - Safe to run multiple times (idempotent columns, constraints, bucket, and policies).
-- - Adds optional image_url, image_alt, image_width, and image_height columns on opportunities.
-- - Rejects hotlinked external image URLs at the database level: any image_url must be a
--   .webp file inside this project's public 'opportunity-images' Supabase Storage bucket.
-- - Requires descriptive alt text whenever image_url is set.
-- - Creates the 'opportunity-images' bucket (100 KB limit, WebP only) with RLS policies
--   granting write/update/delete access strictly to admins and moderators.

begin;

-- 1. Add optional image fields to opportunities
alter table public.opportunities
  add column if not exists image_url text,
  add column if not exists image_alt text,
  add column if not exists image_width integer,
  add column if not exists image_height integer;

-- 2. Enforce non-hotlinked WebP storage URLs, alt text, and safe dimensions
alter table public.opportunities
  drop constraint if exists chk_opportunities_image_url_storage;
alter table public.opportunities
  add constraint chk_opportunities_image_url_storage check (
    image_url is null
    or image_url ~ '^https://[a-z0-9.-]+/storage/v1/object/public/opportunity-images/[a-zA-Z0-9._/-]+\.webp$'
  );

alter table public.opportunities
  drop constraint if exists chk_opportunities_image_alt_required;
alter table public.opportunities
  add constraint chk_opportunities_image_alt_required check (
    image_url is null
    or length(trim(coalesce(image_alt, ''))) >= 3
  );

alter table public.opportunities
  drop constraint if exists chk_opportunities_image_dimensions;
alter table public.opportunities
  add constraint chk_opportunities_image_dimensions check (
    (image_width is null or (image_width > 0 and image_width <= 800))
    and (image_height is null or (image_height > 0 and image_height <= 2400))
  );

-- 3. Create Supabase Storage bucket for optimised WebP listing images (target <= 80 KB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'opportunity-images',
  'opportunity-images',
  true,
  102400,
  array['image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 4. Storage RLS policies: public read for listing display; admin & moderator write only
drop policy if exists "opportunity_images_public_select" on storage.objects;
create policy "opportunity_images_public_select"
  on storage.objects for select
  using (bucket_id = 'opportunity-images');

drop policy if exists "opportunity_images_staff_insert" on storage.objects;
create policy "opportunity_images_staff_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'opportunity-images'
    and public.is_moderator_or_admin()
  );

drop policy if exists "opportunity_images_staff_update" on storage.objects;
create policy "opportunity_images_staff_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'opportunity-images'
    and public.is_moderator_or_admin()
  )
  with check (
    bucket_id = 'opportunity-images'
    and public.is_moderator_or_admin()
  );

drop policy if exists "opportunity_images_staff_delete" on storage.objects;
create policy "opportunity_images_staff_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'opportunity-images'
    and public.is_moderator_or_admin()
  );

commit;
