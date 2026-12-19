-- OpportunityForUs (OFU) — Step 3 Migration 004: Add "Hackathons" Subcategory Tag & Fictional SAMPLE Hackathon
-- Strictly fictional SAMPLE data with non-working .invalid URLs and is_sample = true.
-- Run this fourth in your Supabase project's SQL Editor.

insert into public.tags (name, slug, tag_type)
values ('Hackathons', 'hackathons', 'subcategory')
on conflict (slug) do update set
  name = excluded.name,
  tag_type = excluded.tag_type;

insert into public.opportunities (
  id, slug, title, summary, description,
  category_id, organisation_id, source_url, apply_url,
  eligibility_text, benefits_text, required_documents, who_can_apply,
  eligible_countries, is_worldwide, location_text, format,
  funding_type, amount_min, amount_max, currency,
  deadline_at, deadline_timezone, is_rolling, last_checked_at, published_at,
  status, is_verified, is_sample
)
values (
  '22222222-2222-4222-8222-222222222221',
  'sample-civic-solutions-low-data-hackathon',
  'SAMPLE: Everyday Solutions & Low-Data Community Hackathon',
  'SAMPLE listing: Team hackathon building simple offline-first tools for local traders, farmers, and community groups.',
  'SAMPLE FICTIONAL LISTING. Join a 48-hour weekend hackathon focused on practical ideas—from SMS/USSD market price alerts for farmers to simple booking tools for tailors and artisans. Beginners, non-coders, designers, and community organisers are welcome alongside developers.',
  (select id from public.categories where slug = 'competitions'),
  '11111111-1111-4111-8111-111111111104',
  'https://sample.invalid/ofu-demo/civic-hackathon-source',
  'https://sample.invalid/ofu-demo/civic-hackathon-apply',
  'Open to teams of 1–4 people of any background—skilled workers, community organisers, designers, learners, or programmers. No university degree required.',
  'NGN 750,000 shared project prize pool, data stipends, and mentorship.',
  'Short team sign-up form and 3-sentence idea summary.',
  'Mixed teams of community members, designers, tradespeople, and builders',
  array['NG', 'GH', 'KE'], false, 'Lagos & Online (Hybrid)', 'hybrid',
  'prize', 250000, 750000, 'NGN',
  now() + interval '32 days', 'Africa/Lagos', false, now(), now() - interval '1 day',
  'published', false, true
)
on conflict (id) do nothing;

insert into public.opportunity_tags (opportunity_id, tag_id)
select o.id, t.id
from public.opportunities o
join public.tags t on t.slug in ('hackathons', 'no-degree-required', 'community-members', 'remote-friendly')
where o.slug = 'sample-civic-solutions-low-data-hackathon'
on conflict do nothing;
