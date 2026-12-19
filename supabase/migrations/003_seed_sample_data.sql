-- OpportunityForUs (OFU) — Step 3 Migration 003: Fictional SAMPLE Seed Data (20 Opportunities)
-- Every organisation and listing here is strictly FICTIONAL, clearly marked SAMPLE,
-- uses reserved non-working .invalid URLs, and carries is_sample = true so it can be removed before launch.
-- Run this third in your Supabase project's SQL Editor.

-- Seed tags covering audiences & subtopics
insert into public.tags (name, slug, tag_type)
values
  ('Skilled Workers', 'skilled-workers', 'audience'),
  ('Farmers & Agribusiness', 'farmers-agribusiness', 'audience'),
  ('Creatives', 'creatives', 'audience'),
  ('Community Members', 'community-members', 'audience'),
  ('Entrepreneurs', 'entrepreneurs', 'audience'),
  ('Students & Learners', 'students-learners', 'audience'),
  ('Graduates & Job Seekers', 'graduates-job-seekers', 'audience'),
  ('Organisations', 'organisations', 'audience'),
  ('No Degree Required', 'no-degree-required', 'topic'),
  ('Equipment Support', 'equipment-support', 'topic'),
  ('Remote Friendly', 'remote-friendly', 'topic')
on conflict (slug) do nothing;

-- Seed 8 fictional SAMPLE organisations
insert into public.organisations (id, name, description, website, contact_email, country, is_sample)
values
  ('11111111-1111-4111-8111-111111111101', 'Kano Craft & Trade Guild (SAMPLE)', 'Fictional sample association supporting tailors, mechanics, electricians, and independent artisans.', 'https://sample.invalid/kano-craft-guild', 'sample-kano-craft@example.invalid', 'NG', true),
  ('11111111-1111-4111-8111-111111111102', 'Savannah Harvest Cooperative (SAMPLE)', 'Fictional sample agricultural cooperative connecting smallholder farmers to inputs and training.', 'https://sample.invalid/savannah-harvest', 'sample-savannah@example.invalid', 'GH', true),
  ('11111111-1111-4111-8111-111111111103', 'Crestline Arts & Media Foundation (SAMPLE)', 'Fictional sample foundation supporting fashion designers, filmmakers, musicians, and visual artists.', 'https://sample.invalid/crestline-arts', 'sample-crestline@example.invalid', 'KE', true),
  ('11111111-1111-4111-8111-111111111104', 'Civic Neighbours Alliance (SAMPLE)', 'Fictional sample community network coordinating local volunteering and neighbourhood grants.', 'https://sample.invalid/civic-neighbours', 'sample-civic@example.invalid', 'NG', true),
  ('11111111-1111-4111-8111-111111111105', 'Horizon Market Enterprise Hub (SAMPLE)', 'Fictional sample business centre providing micro-enterprise coaching and supplier readiness.', 'https://sample.invalid/horizon-enterprise', 'sample-horizon@example.invalid', 'ZA', true),
  ('11111111-1111-4111-8111-111111111106', 'Meridian Open Learning Trust (SAMPLE)', 'Fictional sample educational trust offering study bursaries and free vocational courses.', 'https://sample.invalid/meridian-learning', 'sample-meridian@example.invalid', 'GB', true),
  ('11111111-1111-4111-8111-111111111107', 'Atlantic Logistics & Hospitality Group (SAMPLE)', 'Fictional sample employer running entry-level apprenticeships and graduate operations tracks.', 'https://sample.invalid/atlantic-logistics', 'sample-atlantic@example.invalid', 'NG', true),
  ('11111111-1111-4111-8111-111111111108', 'Global Grassroots Partnership (SAMPLE)', 'Fictional sample grantmaker supporting registered community organisations and local cooperatives.', 'https://sample.invalid/global-grassroots', 'sample-grassroots@example.invalid', 'US', true)
on conflict (id) do nothing;

-- Seed 20 fictional SAMPLE opportunities (18 published, 2 drafts for testing)
-- All start with is_verified = false (never auto-verified).
insert into public.opportunities (
  id, slug, title, summary, description,
  category_id, organisation_id, source_url, apply_url,
  eligibility_text, benefits_text, required_documents, who_can_apply,
  eligible_countries, is_worldwide, location_text, format,
  funding_type, amount_min, amount_max, currency,
  deadline_at, deadline_timezone, is_rolling, last_checked_at, published_at,
  status, is_verified, is_sample
)
values
  -- 1. Skilled Workers (Tailors / Fashion)
  (
    '22222222-2222-4222-8222-222222222201',
    'sample-tailoring-workshop-equipment-support',
    'SAMPLE: Tailoring & Garment Workshop Tool Support',
    'SAMPLE listing: Micro-grants and industrial sewing machine vouchers for independent tailors and seamstresses.',
    'SAMPLE FICTIONAL LISTING. Independent tailors, garment makers, and fashion apprentices running small workshops can apply for tool upgrades and pattern-making training. No formal school certificate is required.',
    (select id from public.categories where slug = 'trades-and-services'),
    '11111111-1111-4111-8111-111111111101',
    'https://sample.invalid/ofu-demo/tailoring-support-source',
    'https://sample.invalid/ofu-demo/tailoring-support-apply',
    'Open to practising tailors and garment workers aged 18+ with at least 6 months of hands-on sewing experience. No academic qualifications needed.',
    'Equipment voucher up to NGN 350,000 plus 2-week workshop safety session.',
    'Short workshop photo and basic ID.',
    'Tailors, seamstresses, and garment artisans',
    array['NG'], false, 'Kano & Kaduna, Nigeria', 'physical',
    'grant', 150000, 350000, 'NGN',
    now() + interval '21 days', 'Africa/Lagos', false, now(), now() - interval '2 days',
    'published', false, true
  ),
  -- 2. Skilled Workers (Mechanics & Electricians)
  (
    '22222222-2222-4222-8222-222222222202',
    'sample-solar-electrical-artisan-leads',
    'SAMPLE: Solar & Home Wiring Technician Work Leads',
    'SAMPLE listing: Paid installation contracts for independent electricians and solar technicians.',
    'SAMPLE FICTIONAL LISTING. Certified or experienced hands-on electricians and solar installers can register for regional residential wiring jobs and paid refresher training.',
    (select id from public.categories where slug = 'trades-and-services'),
    '11111111-1111-4111-8111-111111111101',
    'https://sample.invalid/ofu-demo/solar-artisan-source',
    'https://sample.invalid/ofu-demo/solar-artisan-apply',
    'Practising electricians, solar technicians, or apprentices with practical installation experience.',
    'Paid per-project installation fees plus protective safety kit.',
    'Basic contact details and 2 past job references.',
    'Electricians, solar technicians, and skilled tradespeople',
    array['NG', 'GH'], false, 'Lagos & Accra (Regional)', 'physical',
    'paid', 80000, 250000, 'NGN',
    null, 'Africa/Lagos', true, now(), now() - interval '5 days',
    'published', false, true
  ),
  -- 3. Skilled Workers (Hairdressers, Barbers & Caterers)
  (
    '22222222-2222-4222-8222-222222222203',
    'sample-salon-catering-hygiene-training',
    'SAMPLE: Free Hygiene & Bookkeeping Workshop for Hairdressers and Caterers',
    'SAMPLE listing: Practical weekend clinic for barbers, hairstylists, bakers, and street-food caterers.',
    'SAMPLE FICTIONAL LISTING. Learn simple daily cost tracking, customer service, and food/salon hygiene practices in plain language without needing prior business schooling.',
    (select id from public.categories where slug = 'learning'),
    '11111111-1111-4111-8111-111111111105',
    'https://sample.invalid/ofu-demo/salon-catering-source',
    'https://sample.invalid/ofu-demo/salon-catering-apply',
    'Open to barbers, hairdressers, make-up artists, bakers, and caterers. No prior formal qualification required.',
    'Free 2-day workshop, printed workbook, and completion certificate.',
    'Registration form only.',
    'Hairdressers, barbers, caterers, and service workers',
    array['ZA', 'NG', 'KE'], false, 'Johannesburg & Online', 'hybrid',
    'free', null, null, null,
    now() + interval '10 days', 'Africa/Johannesburg', false, now(), now() - interval '1 day',
    'published', false, true
  ),
  -- 4. Farmers (Smallholder Crop Support)
  (
    '22222222-2222-4222-8222-222222222204',
    'sample-smallholder-drip-irrigation-grant',
    'SAMPLE: Smallholder Dry-Season Irrigation Input Support',
    'SAMPLE listing: Seeds, drip-irrigation kits, and soil testing support for smallholder vegetable farmers.',
    'SAMPLE FICTIONAL LISTING. Small-scale farmers cultivating under 5 acres can apply for drought-resilient seed packs, simple drip kits, and field extension visits.',
    (select id from public.categories where slug = 'agriculture'),
    '11111111-1111-4111-8111-111111111102',
    'https://sample.invalid/ofu-demo/irrigation-grant-source',
    'https://sample.invalid/ofu-demo/irrigation-grant-apply',
    'Active smallholder farmers cultivating food crops on 0.5 to 5 acres. Written or voice-assisted applications accepted.',
    'Input package valued at GHS 4,500 plus agronomy guidance.',
    'Farm location description and local cooperative confirmation.',
    'Smallholder farmers and market gardeners',
    array['GH'], false, 'Tamale & Kumasi, Ghana', 'physical',
    'grant', 2000, 4500, 'GHS',
    now() + interval '14 days', 'Africa/Accra', false, now(), now() - interval '3 days',
    'published', false, true
  ),
  -- 5. Farmers (Poultry & Fishery Cooperative)
  (
    '22222222-2222-4222-8222-222222222205',
    'sample-fishery-poultry-feed-cooperative',
    'SAMPLE: Poultry & Aquaculture Cooperative Market Access Programme',
    'SAMPLE listing: Direct buyer contracts and feed-storage training for poultry and fish farmers.',
    'SAMPLE FICTIONAL LISTING. Connect small and medium poultry or catfish producers directly with regional cold-chain buyers and reduce post-harvest losses.',
    (select id from public.categories where slug = 'agriculture'),
    '11111111-1111-4111-8111-111111111102',
    'https://sample.invalid/ofu-demo/fishery-poultry-source',
    'https://sample.invalid/ofu-demo/fishery-poultry-apply',
    'Independent poultry or aquaculture farmers operating active ponds or coops.',
    'Guaranteed seasonal offtake agreement and shared cold-storage access.',
    'Farm registration note or cooperative letter.',
    'Poultry farmers, fish farmers, and agricultural workers',
    array['NG', 'GH'], false, 'Ogun, Nigeria & Volta, Ghana', 'physical',
    'paid', null, null, null,
    now() + interval '30 days', 'Africa/Lagos', false, now(), now() - interval '4 days',
    'published', false, true
  ),
  -- 6. Creatives (Photography & Documentary)
  (
    '22222222-2222-4222-8222-222222222206',
    'sample-community-documentary-photo-fund',
    'SAMPLE: Everyday Stories Documentary & Photography Micro-Fund',
    'SAMPLE listing: Production grants for emerging photographers, mobile storytellers, and short-film creators.',
    'SAMPLE FICTIONAL LISTING. Supporting local visual storytellers documenting craft, rural life, music, and everyday resilience. Phone photography and self-taught creators are welcome.',
    (select id from public.categories where slug = 'creative-industries'),
    '11111111-1111-4111-8111-111111111103',
    'https://sample.invalid/ofu-demo/doc-photo-fund-source',
    'https://sample.invalid/ofu-demo/doc-photo-fund-apply',
    'Photographers and short-film makers across Africa. No art school degree required; judged on story proposal and 5 sample images.',
    'KES 120,000 production grant and mentorship.',
    '5 sample photos or 2-minute clip plus brief project note.',
    'Photographers, filmmakers, and visual creatives',
    array['KE', 'NG', 'GH', 'ZA'], false, 'Nairobi & Remote', 'hybrid',
    'grant', 60000, 120000, 'KES',
    now() + interval '18 days', 'Africa/Nairobi', false, now(), now() - interval '2 days',
    'published', false, true
  ),
  -- 7. Creatives (Fashion, Textile & Beauty)
  (
    '22222222-2222-4222-8222-222222222207',
    'sample-heritage-textile-creative-residency',
    'SAMPLE: Heritage Dyeing & Contemporary Textile Residency',
    'SAMPLE listing: Paid 6-week studio residency for textile dyers, weavers, and fashion designers.',
    'SAMPLE FICTIONAL LISTING. A hands-on residency bringing traditional weavers, indigo dyers, and emerging fashion designers together to create sustainable collections.',
    (select id from public.categories where slug = 'creative-industries'),
    '11111111-1111-4111-8111-111111111103',
    'https://sample.invalid/ofu-demo/textile-residency-source',
    'https://sample.invalid/ofu-demo/textile-residency-apply',
    'Open to traditional textile artisans, fashion makers, and surface designers regardless of formal schooling.',
    'Studio space, materials stipend, travel support, and showcase.',
    '3 photos of finished fabric or garment work.',
    'Textile artists, weavers, dyers, and fashion creatives',
    array['NG', 'GH', 'SN'], false, 'Abeokuta, Nigeria', 'physical',
    'stipend', 250000, 400000, 'NGN',
    now() + interval '25 days', 'Africa/Lagos', false, now(), now() - interval '6 days',
    'published', false, true
  ),
  -- 8. Creatives (Music & Audio)
  (
    '22222222-2222-4222-8222-222222222208',
    'sample-independent-audio-music-challenge',
    'SAMPLE: Independent Sound & Spoken Word Prize',
    'SAMPLE listing: Recording studio hours and cash award for independent musicians, poets, and podcasters.',
    'SAMPLE FICTIONAL LISTING. Submit one original track, spoken-word piece, or community audio story in any language.',
    (select id from public.categories where slug = 'competitions'),
    '11111111-1111-4111-8111-111111111103',
    'https://sample.invalid/ofu-demo/audio-prize-source',
    'https://sample.invalid/ofu-demo/audio-prize-apply',
    'Open globally to unsigned musicians, poets, and audio creators aged 16+.',
    'USD 1,500 prize plus 20 hours of studio mastering.',
    'One audio upload (MP3) and brief description.',
    'Musicians, poets, spoken-word artists, and audio creators',
    array[]::text[], true, 'Worldwide (Online)', 'online',
    'prize', 500, 1500, 'USD',
    now() + interval '40 days', 'UTC', false, now(), now() - interval '3 days',
    'published', false, true
  ),
  -- 9. Entrepreneurs & Business Owners (Accelerator / Funding)
  (
    '22222222-2222-4222-8222-222222222209',
    'sample-neighbourhood-micro-business-grant',
    'SAMPLE: Micro-Retail & Market Trader Expansion Grant',
    'SAMPLE listing: Non-repayable working capital for small shopkeepers, food processors, and service businesses.',
    'SAMPLE FICTIONAL LISTING. Designed for micro-enterprises operating for at least 1 year that need stock, packaging, or refrigeration equipment.',
    (select id from public.categories where slug = 'funding'),
    '11111111-1111-4111-8111-111111111105',
    'https://sample.invalid/ofu-demo/micro-business-grant-source',
    'https://sample.invalid/ofu-demo/micro-business-grant-apply',
    'Small business owners operating an active trade or retail stall. Informal and registered micro-businesses are both eligible.',
    'ZAR 15,000 non-repayable grant and 3-month peer coaching.',
    'Simple 3-month sales notebook or mobile-money summary.',
    'Shopkeepers, market traders, and micro-entrepreneurs',
    array['ZA'], false, 'Durban & Cape Town, South Africa', 'hybrid',
    'grant', 8000, 15000, 'ZAR',
    now() + interval '12 days', 'Africa/Johannesburg', false, now(), now() - interval '1 day',
    'published', false, true
  ),
  -- 10. Entrepreneurs (Incubator)
  (
    '22222222-2222-4222-8222-222222222210',
    'sample-clean-water-waste-entrepreneurship-cohort',
    'SAMPLE: Local Recycling & Clean Water Venture Incubator',
    'SAMPLE listing: 10-week mentorship and seed prototyping support for practical community businesses.',
    'SAMPLE FICTIONAL LISTING. Supports founders building waste-collection, solar cold-storage, or clean-water delivery services in cities and towns.',
    (select id from public.categories where slug = 'entrepreneurship'),
    '11111111-1111-4111-8111-111111111105',
    'https://sample.invalid/ofu-demo/clean-venture-source',
    'https://sample.invalid/ofu-demo/clean-venture-apply',
    'Founders or two-person teams with an early working service or prototype. No university background required.',
    'USD 2,500 prototype grant and weekly mentor check-ins.',
    'Short plain-language description of the problem and local customers.',
    'Entrepreneurs and local problem-solvers',
    array['NG', 'KE', 'GH', 'RW'], false, 'Online across East & West Africa', 'online',
    'grant', 1000, 2500, 'USD',
    now() + interval '28 days', 'Africa/Lagos', false, now(), now() - interval '4 days',
    'published', false, true
  ),
  -- 11. Business (Contracts / Tenders)
  (
    '22222222-2222-4222-8222-222222222211',
    'sample-school-furniture-local-supplier-tender',
    'SAMPLE: Regional School Furniture & Maintenance Supplier Call',
    'SAMPLE listing: Open procurement registration for local carpenters, welders, and transport businesses.',
    'SAMPLE FICTIONAL LISTING. Registered small workshops and supply businesses can register to bid for classroom desks, metal gates, and local building maintenance.',
    (select id from public.categories where slug = 'business'),
    '11111111-1111-4111-8111-111111111105',
    'https://sample.invalid/ofu-demo/supplier-tender-source',
    'https://sample.invalid/ofu-demo/supplier-tender-apply',
    'Local workshops, carpentry firms, metalworkers, and maintenance suppliers able to deliver within listed districts.',
    'Multi-month supply contracts paid in milestones.',
    'Business registration certificate and workshop address.',
    'Carpenters, welders, small contractors, and local suppliers',
    array['NG'], false, 'Enugu & Anambra, Nigeria', 'physical',
    'contract', 500000, 2500000, 'NGN',
    now() + interval '16 days', 'Africa/Lagos', false, now(), now() - interval '2 days',
    'published', false, true
  ),
  -- 12. Students & Learners (Scholarship / Bursary)
  (
    '22222222-2222-4222-8222-222222222212',
    'sample-secondary-vocational-study-bursary',
    'SAMPLE: Meridian Secondary & Technical College Study Bursary',
    'SAMPLE listing: Tuition and book support for secondary, polytechnic, and technical college learners.',
    'SAMPLE FICTIONAL LISTING. Helps learners from low-income households cover tuition fees, exam registration, and workshop tools in technical and academic tracks.',
    (select id from public.categories where slug = 'education'),
    '11111111-1111-4111-8111-111111111106',
    'https://sample.invalid/ofu-demo/study-bursary-source',
    'https://sample.invalid/ofu-demo/study-bursary-apply',
    'Enrolled or incoming learners in public secondary schools, vocational colleges, or polytechnics.',
    'Annual bursary covering fees and required tools/textbooks.',
    'School admission letter or current term fee slip.',
    'Secondary, vocational, and college learners',
    array['NG', 'GH', 'KE'], false, 'Nigeria, Ghana & Kenya', 'physical',
    'bursary', 100000, 300000, 'NGN',
    now() + interval '35 days', 'Africa/Lagos', false, now(), now() - interval '7 days',
    'published', false, true
  ),
  -- 13. Students & Learners (Online Learning)
  (
    '22222222-2222-4222-8222-222222222213',
    'sample-low-data-digital-literacy-course',
    'SAMPLE: Low-Data Practical Digital & Spreadsheets Course',
    'SAMPLE listing: Free mobile-friendly course teaching spreadsheets, invoicing, and online safety.',
    'SAMPLE FICTIONAL LISTING. Built specifically for learners using basic smartphones on slow internet. Covers digital invoices, safe online payments, and simple spreadsheets.',
    (select id from public.categories where slug = 'learning'),
    '11111111-1111-4111-8111-111111111106',
    'https://sample.invalid/ofu-demo/digital-literacy-source',
    'https://sample.invalid/ofu-demo/digital-literacy-apply',
    'Open to anyone worldwide with a smartphone or computer. Zero prior experience required.',
    '100% free mobile lessons plus downloadable offline notes.',
    'Name and email address only.',
    'First-time learners, shop owners, and job seekers',
    array[]::text[], true, 'Worldwide (Online, Low-Bandwidth)', 'online',
    'free', null, null, null,
    null, 'UTC', true, now(), now() - interval '10 days',
    'published', false, true
  ),
  -- 14. Graduates & Job Seekers (Apprenticeship / Work)
  (
    '22222222-2222-4222-8222-222222222214',
    'sample-warehouse-logistics-paid-apprenticeship',
    'SAMPLE: Paid Supply Chain & Warehouse Operations Apprenticeship',
    'SAMPLE listing: 6-month paid apprenticeship for job seekers entering logistics and inventory coordination.',
    'SAMPLE FICTIONAL LISTING. Hands-on training in stock control, dispatch scheduling, and workplace safety with monthly stipend and permanent role pathway.',
    (select id from public.categories where slug = 'work'),
    '11111111-1111-4111-8111-111111111107',
    'https://sample.invalid/ofu-demo/logistics-apprenticeship-source',
    'https://sample.invalid/ofu-demo/logistics-apprenticeship-apply',
    'Job seekers aged 18–35 able to commute to warehouse hubs. Secondary school or equivalent preferred, not mandatory.',
    'Monthly stipend of NGN 95,000 plus meal allowance.',
    'Basic work history or personal statement.',
    'Job seekers and entry-level operations workers',
    array['NG'], false, 'Port Harcourt & Lagos, Nigeria', 'physical',
    'paid', 95000, 95000, 'NGN',
    now() + interval '19 days', 'Africa/Lagos', false, now(), now() - interval '3 days',
    'published', false, true
  ),
  -- 15. Graduates & Job Seekers (Remote / Hybrid Work)
  (
    '22222222-2222-4222-8222-222222222215',
    'sample-customer-support-graduate-fellowship',
    'SAMPLE: Multilingual Customer Operations Graduate Programme',
    'SAMPLE listing: Full-time paid rotational programme in client support and operations.',
    'SAMPLE FICTIONAL LISTING. Graduates and career changers spend 12 months rotating across customer care, onboarding, and quality assurance.',
    (select id from public.categories where slug = 'work'),
    '11111111-1111-4111-8111-111111111107',
    'https://sample.invalid/ofu-demo/customer-ops-source',
    'https://sample.invalid/ofu-demo/customer-ops-apply',
    'Recent graduates or candidates with 1+ year of customer-facing experience.',
    'Paid salary (GBP 24,000 pro-rata or local equivalent) and laptop loan.',
    'Short answers to 3 practical scenario questions.',
    'Recent graduates and customer service professionals',
    array['GB', 'NG', 'GH', 'KE'], false, 'London & Remote Hybrid', 'hybrid',
    'paid', 24000, 26000, 'GBP',
    now() + interval '22 days', 'Europe/London', false, now(), now() - interval '5 days',
    'published', false, true
  ),
  -- 16. Community Members (Volunteering / Social Impact)
  (
    '22222222-2222-4222-8222-222222222216',
    'sample-neighbourhood-reading-mentors-volunteering',
    'SAMPLE: Community Literacy & Youth Reading Volunteers',
    'SAMPLE listing: Weekend community volunteering with transport stipend in local neighbourhood centres.',
    'SAMPLE FICTIONAL LISTING. Spend 4 hours on Saturdays helping children and adult learners practice reading and everyday numeracy at community halls.',
    (select id from public.categories where slug = 'community-and-social-impact'),
    '11111111-1111-4111-8111-111111111104',
    'https://sample.invalid/ofu-demo/reading-volunteers-source',
    'https://sample.invalid/ofu-demo/reading-volunteers-apply',
    'Patient, reliable community members aged 18+. Fluent in English or local community languages.',
    'Local transport stipend, training, and reference letter.',
    'Two local character references.',
    'Community members, retired teachers, and volunteers',
    array['NG'], false, 'Abuja & Ibadan, Nigeria', 'physical',
    'stipend', 15000, 20000, 'NGN',
    null, 'Africa/Lagos', true, now(), now() - interval '8 days',
    'published', false, true
  ),
  -- 17. Community Members (Local Grant)
  (
    '22222222-2222-4222-8222-222222222217',
    'sample-clean-borehole-community-action-grant',
    'SAMPLE: Neighbourhood Clean Water & Sanitation Action Grant',
    'SAMPLE listing: Small community-led grants to repair local water pumps and public drainage.',
    'SAMPLE FICTIONAL LISTING. Resident associations, women’s groups, and youth clubs can apply for materials funding to repair shared community water points.',
    (select id from public.categories where slug = 'community-and-social-impact'),
    '11111111-1111-4111-8111-111111111104',
    'https://sample.invalid/ofu-demo/clean-water-grant-source',
    'https://sample.invalid/ofu-demo/clean-water-grant-apply',
    'Informal or registered resident groups of at least 5 community members.',
    'Up to NGN 800,000 paid directly for verified materials and artisan labour.',
    'Simple 1-page community budget and 3 group signatures.',
    'Community groups, resident associations, and local cooperatives',
    array['NG'], false, 'Nationwide, Nigeria', 'physical',
    'grant', 300000, 800000, 'NGN',
    now() + interval '27 days', 'Africa/Lagos', false, now(), now() - interval '3 days',
    'published', false, true
  ),
  -- 18. Organisations / Other (Global NGO / Cooperative Grant)
  (
    '22222222-2222-4222-8222-222222222218',
    'sample-grassroots-organisations-capacity-fund',
    'SAMPLE: Grassroots Organisations & Cooperatives Capacity Fund',
    'SAMPLE listing: Core operating grants for small non-profits, trade guilds, and farmer cooperatives.',
    'SAMPLE FICTIONAL LISTING. Supports locally led organisations building livelihoods, vocational training, or climate resilience in their communities.',
    (select id from public.categories where slug = 'other'),
    '11111111-1111-4111-8111-111111111108',
    'https://sample.invalid/ofu-demo/grassroots-capacity-source',
    'https://sample.invalid/ofu-demo/grassroots-capacity-apply',
    'Registered non-profits, community-based organisations, and trade/farmer cooperatives with annual budgets under USD 100,000.',
    'USD 5,000 to USD 15,000 flexible annual grant.',
    'Organisation summary, annual activity log, and contact officers.',
    'Community organisations, NGOs, and trade/farmer cooperatives',
    array[]::text[], true, 'Worldwide (Priority: Global South)', 'online',
    'grant', 5000, 15000, 'USD',
    now() + interval '45 days', 'UTC', false, now(), now() - interval '1 day',
    'published', false, true
  ),
  -- 19. DRAFT sample (MUST NOT be visible to public or normal users; used for RLS testing)
  (
    '22222222-2222-4222-8222-222222222219',
    'sample-internal-draft-artisan-safety-pilot',
    'SAMPLE DRAFT: Internal Artisan Safety Equipment Pilot',
    'SAMPLE DRAFT listing: Should remain hidden from public and normal users until published.',
    'SAMPLE FICTIONAL DRAFT. Used strictly to verify Row-Level Security blocks normal users from reading unpublished drafts.',
    (select id from public.categories where slug = 'trades-and-services'),
    '11111111-1111-4111-8111-111111111101',
    'https://sample.invalid/ofu-demo/draft-safety-source',
    'https://sample.invalid/ofu-demo/draft-safety-apply',
    'Internal review draft only.',
    'Draft placeholder.',
    'None.',
    'Welders and construction artisans',
    array['NG'], false, 'Abuja, Nigeria', 'physical',
    'grant', null, null, 'NGN',
    now() + interval '60 days', 'Africa/Lagos', false, now(), null,
    'draft', false, true
  ),
  -- 20. UNDER REVIEW sample (MUST NOT be visible to public or normal users; used for RLS testing)
  (
    '22222222-2222-4222-8222-222222222220',
    'sample-under-review-agritech-youth-challenge',
    'SAMPLE UNDER REVIEW: Climate-Smart Storage Innovation Challenge',
    'SAMPLE UNDER REVIEW listing: Pending moderator review before publication.',
    'SAMPLE FICTIONAL UNDER REVIEW LISTING. Used strictly to verify Row-Level Security keeps under_review records private from non-moderators.',
    (select id from public.categories where slug = 'competitions'),
    '11111111-1111-4111-8111-111111111102',
    'https://sample.invalid/ofu-demo/review-challenge-source',
    'https://sample.invalid/ofu-demo/review-challenge-apply',
    'Pending moderator check.',
    'Pending moderator check.',
    'None.',
    'Farmers, engineers, and community innovators',
    array['GH', 'KE'], false, 'Ghana & Kenya', 'hybrid',
    'prize', 1000, 3000, 'USD',
    now() + interval '50 days', 'UTC', false, now(), null,
    'under_review', false, true
  )
on conflict (id) do nothing;

-- Map sample tags to sample opportunities
insert into public.opportunity_tags (opportunity_id, tag_id)
select o.id, t.id
from public.opportunities o
join public.tags t on (
  (o.slug like '%tailoring%' and t.slug in ('skilled-workers', 'no-degree-required', 'equipment-support'))
  or (o.slug like '%solar%' and t.slug in ('skilled-workers', 'no-degree-required'))
  or (o.slug like '%salon%' and t.slug in ('skilled-workers', 'entrepreneurs', 'no-degree-required'))
  or (o.slug like '%irrigation%' and t.slug in ('farmers-agribusiness', 'no-degree-required', 'equipment-support'))
  or (o.slug like '%fishery%' and t.slug in ('farmers-agribusiness', 'no-degree-required'))
  or (o.slug like '%documentary%' and t.slug in ('creatives', 'no-degree-required'))
  or (o.slug like '%textile%' and t.slug in ('creatives', 'skilled-workers', 'no-degree-required'))
  or (o.slug like '%audio%' and t.slug in ('creatives', 'remote-friendly', 'no-degree-required'))
  or (o.slug like '%micro-business%' and t.slug in ('entrepreneurs', 'no-degree-required'))
  or (o.slug like '%clean-water-waste%' and t.slug in ('entrepreneurs', 'remote-friendly'))
  or (o.slug like '%furniture%' and t.slug in ('skilled-workers', 'entrepreneurs'))
  or (o.slug like '%bursary%' and t.slug in ('students-learners'))
  or (o.slug like '%literacy-course%' and t.slug in ('students-learners', 'remote-friendly', 'no-degree-required'))
  or (o.slug like '%warehouse%' and t.slug in ('graduates-job-seekers', 'no-degree-required'))
  or (o.slug like '%customer-support%' and t.slug in ('graduates-job-seekers', 'remote-friendly'))
  or (o.slug like '%reading-mentors%' and t.slug in ('community-members', 'no-degree-required'))
  or (o.slug like '%borehole%' and t.slug in ('community-members', 'organisations'))
  or (o.slug like '%grassroots%' and t.slug in ('organisations', 'community-members'))
)
on conflict do nothing;
