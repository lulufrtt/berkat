-- BERKAT seed.sql — DEVELOPMENT / DEMO DATA ONLY.
-- Everything in this file is FICTIONAL: businesses, people and food are
-- invented for development and demonstration. NEVER run this file against a
-- production project: it creates known-password accounts.
-- Requires migrations 0001 and 0002 to be applied first.
--
-- Vendors created here are pre-approved so the marketplace is browsable
-- immediately; real signups still go through the normal 'pending' flow.

begin;

-- ============ Fictional vendor owners ============
-- password for all demo accounts: berkat-demo-2026 (change immediately if
-- this seed is ever run anywhere non-local)
insert into auth.users (id, email, encrypted_password, email_confirmed_at, raw_user_meta_data)
values
  ('11111111-1111-1111-1111-111111111111', 'demo.hafiz@berkat.test', crypt('berkat-demo-2026', gen_salt('bf')), now(), '{"role":"vendor","full_name":"Hafiz Danial"}'),
  ('22222222-2222-2222-2222-222222222222', 'demo.ling@berkat.test', crypt('berkat-demo-2026', gen_salt('bf')), now(), '{"role":"vendor","full_name":"Mei Ling"}'),
  ('33333333-3333-3333-3333-333333333333', 'demo.siti@berkat.test', crypt('berkat-demo-2026', gen_salt('bf')), now(), '{"role":"vendor","full_name":"Siti Nurhaliza"}'),
  ('44444444-4444-4444-4444-444444444444', 'demo.ravi@berkat.test', crypt('berkat-demo-2026', gen_salt('bf')), now(), '{"role":"vendor","full_name":"Ravi Chandran"}'),
  ('55555555-5555-5555-5555-555555555555', 'demo.amirah@berkat.test', crypt('berkat-demo-2026', gen_salt('bf')), now(), '{"role":"customer","full_name":"Amirah Yusof"}')
on conflict (id) do nothing;

-- Fire the profile-creation logic for seeded users.
insert into public.profiles (id, role, full_name)
values
  ('11111111-1111-1111-1111-111111111111', 'vendor', 'Hafiz Danial'),
  ('22222222-2222-2222-2222-222222222222', 'vendor', 'Mei Ling'),
  ('33333333-3333-3333-3333-333333333333', 'vendor', 'Siti Nurhaliza'),
  ('44444444-4444-4444-4444-444444444444', 'vendor', 'Ravi Chandran'),
  ('55555555-5555-5555-5555-555555555555', 'customer', 'Amirah Yusof')
on conflict (id) do nothing;

-- ============ Fictional vendors (approved) ============
insert into public.vendors
  (id, owner_id, business_name, category, description, address_line1, postcode, city, state, latitude, longitude, status)
values
  ('aaaaaaaa-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111',
   'Roti Bakar Kembara', 'cafe',
   'FICTIONAL demo café in Bangsar serving kaya toast and local kopi.',
   '48, Jalan Telawi', '59100', 'Kuala Lumpur', 'Kuala Lumpur', 3.1452, 101.6853, 'approved'),
  ('aaaaaaaa-2222-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222',
   'Ninik Kuih & Pastri', 'bakery',
   'FICTIONAL demo home-based kuih and pastry kitchen in George Town.',
   '12, Lebuh Melayu', '10300', 'George Town', 'Penang', 5.4146, 100.3292, 'approved'),
  ('aaaaaaaa-3333-3333-3333-333333333333', '33333333-3333-3333-3333-333333333333',
   'Pasar Segar SS15', 'grocery',
   'FICTIONAL demo neighbourhood grocer in Subang Jaya.',
   '22, Jalan SS15/4', '47500', 'Subang Jaya', 'Selangor', 3.0705, 101.5875, 'approved'),
  ('aaaaaaaa-4444-4444-4444-444444444444', '44444444-4444-4444-4444-444444444444',
   'Kampung Citarasa JB', 'restaurant',
   'FICTIONAL demo family restaurant in Johor Bahru.',
   '9, Jalan Dhoby', '80100', 'Johor Bahru', 'Johor', 1.4571, 103.7559, 'approved')
on conflict (id) do nothing;

-- ============ Fictional listings (relative pickup windows) ============
insert into public.listings
  (id, vendor_id, title, food_category, description, original_price, discounted_price,
   quantity_total, quantity_available, allergens, preparation_details, storage_instructions,
   pickup_start, pickup_end, status)
values
  ('bbbbbbbb-0001-0000-0000-000000000001', 'aaaaaaaa-1111-1111-1111-111111111111',
   'Kaya Toast Set Surprise Bag', 'prepared_meals',
   'FICTIONAL demo listing — 4 toasted kaya bread slices with 2 half-boiled eggs.',
   18.00, 7.50, 10, 6,
   'Wheat, egg, coconut milk. May contain traces of nuts.',
   'Toasted fresh each morning; assembled at closing time.',
   'Best eaten within 4 hours.',
   now() + interval '2 hours', now() + interval '8 hours', 'active'),
  ('bbbbbbbb-0001-0000-0000-000000000002', 'aaaaaaaa-2222-2222-2222-222222222222',
   'Mixed Kuih Selection Box (12 pcs)', 'desserts',
   'FICTIONAL demo listing — assorted traditional kuih, selection changes daily.',
   24.00, 12.00, 8, 8,
   'Glutinous rice, coconut, pandan. Contains wheat (karipap).',
   'Steamed and fried fresh daily from 5am.',
   'Refrigerate on arrival; consume within 24 hours.',
   now() + interval '3 hours', now() + interval '10 hours', 'active'),
  ('bbbbbbbb-0001-0000-0000-000000000003', 'aaaaaaaa-2222-2222-2222-222222222222',
   'Croissant Bundle (6 pcs)', 'bakery',
   'FICTIONAL demo listing — end-of-day butter croissants.',
   33.00, 15.00, 12, 5,
   'Wheat, dairy, egg, almonds.', 'Laminated and baked same day.',
   'Reheat 3 minutes at 160°C.',
   now() + interval '1 hour', now() + interval '6 hours', 'active'),
  ('bbbbbbbb-0001-0000-0000-000000000004', 'aaaaaaaa-3333-3333-3333-333333333333',
   'Fruit & Veg Rescue Box (3 kg)', 'produce',
   'FICTIONAL demo listing — surplus seasonal fruits and vegetables.',
   30.00, 11.00, 20, 14,
   'May contain various fruits and vegetables; see label.',
   'Sorted and packed on the day of collection.',
   'Refrigerate leafy items; most produce keeps 3–5 days.',
   now() + interval '4 hours', now() + interval '24 hours', 'active'),
  ('bbbbbbbb-0001-0000-0000-000000000005', 'aaaaaaaa-3333-3333-3333-333333333333',
   'Chilled Drinks Clearance Pack', 'drinks',
   'FICTIONAL demo listing — assorted chilled drinks nearing best-before.',
   22.00, 9.00, 15, 2,
   'Contains soy. Flavours vary — check bottles.',
   'Commercially bottled; sealed.', 'Keep chilled at all times.',
   now() + interval '2 hours', now() + interval '12 hours', 'active'),
  ('bbbbbbbb-0001-0000-0000-000000000006', 'aaaaaaaa-4444-4444-4444-444444444444',
   'Nasi Padang Family Pack', 'prepared_meals',
   'FICTIONAL demo listing — rice with 3 curries and 2 sides, serves 3–4.',
   38.00, 16.50, 6, 4,
   'Contains shrimp paste (belacan), nuts in some sambal.',
   'Cooked fresh this morning.', 'Reheat thoroughly; consume same day.',
   now() + interval '3 hours', now() + interval '9 hours', 'active')
on conflict (id) do nothing;

commit;
