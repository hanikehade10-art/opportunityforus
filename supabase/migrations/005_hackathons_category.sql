-- OpportunityForUs (OFU) — Step 4 Migration 005: Promote "Hackathons" to Its Own Main Category
-- Run this fifth in your Supabase project's SQL Editor. Does not modify 001–004.

-- 1. Update Competitions description so it no longer mentions hackathons
update public.categories
set description = 'Innovation challenges, writing contests, creative competitions, awards, and prize programmes.'
where slug = 'competitions';

-- 2. Add Hackathons as its own main category (total active categories: 13)
insert into public.categories (name, slug, description, sort_order, is_active)
values (
  'Hackathons',
  'hackathons',
  'Collaborative build events, civic problem-solving sprints, team challenges, and prototype marathons.',
  6,
  true
)
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  is_active = true;

-- Ensure clean sequential sort order across all 13 categories
update public.categories set sort_order = 1 where slug = 'education';
update public.categories set sort_order = 2 where slug = 'funding';
update public.categories set sort_order = 3 where slug = 'work';
update public.categories set sort_order = 4 where slug = 'learning';
update public.categories set sort_order = 5 where slug = 'competitions';
update public.categories set sort_order = 6 where slug = 'hackathons';
update public.categories set sort_order = 7 where slug = 'business';
update public.categories set sort_order = 8 where slug = 'entrepreneurship';
update public.categories set sort_order = 9 where slug = 'trades-and-services';
update public.categories set sort_order = 10 where slug = 'agriculture';
update public.categories set sort_order = 11 where slug = 'creative-industries';
update public.categories set sort_order = 12 where slug = 'community-and-social-impact';
update public.categories set sort_order = 13 where slug = 'other';

-- 3. Move the SAMPLE hackathon listing into the new Hackathons category
update public.opportunities
set category_id = (select id from public.categories where slug = 'hackathons')
where slug = 'sample-civic-solutions-low-data-hackathon';

-- 4. Remove the old Hackathons tag/subcategory
delete from public.opportunity_tags
where tag_id in (select id from public.tags where slug = 'hackathons');

delete from public.tags
where slug = 'hackathons';
