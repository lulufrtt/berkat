-- BERKAT migration 0006 — restore default table privileges.
-- Symptom diagnosed at runtime: authenticated users could authenticate and
-- pass RLS, but every SELECT on public.profiles failed with
--   "permission denied for table profiles"  (SQLSTATE 42501)
-- i.e. table-level GRANTs were missing on the public tables (Supabase
-- normally grants these via default privileges when tables are created in
-- the dashboard/SQL editor; the repair path bypassed that).
-- This migration restores the Supabase-standard grants for both API roles.
-- Idempotent: safe to rerun. Grants only — no policy or data changes.

grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on all tables in schema public to anon;

-- Cover tables created later without re-running this by hand.
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant select on tables to anon;

-- Storage buckets stay governed by their own policies (0004); no extra
-- table grants needed there.
