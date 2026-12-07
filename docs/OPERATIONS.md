# BERKAT — Operations Runbook

Production setup, deployment, and validation guide.

## 1. Supabase project setup (manual, one-time)

1. Create a project at https://supabase.com (choose a region close to your
   users, e.g. Singapore `ap-southeast-1` for Malaysia).
2. Save the **database password** somewhere safe (needed only for CLI/SQL
   access — never in the frontend).
3. Note the **Project URL** and **anon/publishable key** from
   Settings → API. The anon key is safe for frontend use (protected by RLS).
   **Never** copy the service-role key into the frontend or Git.
4. Apply migrations in order, via the SQL Editor or `supabase db push`:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_reservations.sql`
   - `supabase/migrations/0003_admin_impact.sql`
   - `supabase/migrations/0004_production_hardening.sql`
   (`seed.sql` is for LOCAL development only — never run it in production.)
5. Authentication settings (Authentication → Settings):
   - Add your production domain to **Site URL** and redirect allow-list.
   - Choose email confirmation behaviour:
     - Recommended for launch: **confirm email = ON**. Then test signup flows
       end-to-end, including the confirmation email delivery.
     - For quick pilots you may disable confirmation, but note anyone can
       register with any email.
   - Configure password reset (the app currently has no reset UI — see
     Remaining blockers in the Stage 5 report).
6. Storage: buckets `listing-photos` and `vendor-logos` are created by
   migration 0001 with public read; write access is policy-restricted
   (migration 0004) to the owner's own folder path.

## 2. First admin account (database-side only)

Admins can never self-register. After your first real signup:

```sql
update public.profiles set role = 'admin' where id = '<user-uuid>';
```

Verify with `select id, role from public.profiles where role = 'admin';`.

## 3. Vercel deployment

1. Push the repository to GitHub (ensure `.env` is git-ignored — it is).
2. In Vercel: New Project → import the repo. Framework preset: Vite.
   Build command `npm run build`, output `dist` (auto-detected).
3. Environment variables (Production + Preview):
   - `VITE_SUPABASE_URL` = your project URL
   - `VITE_SUPABASE_ANON_KEY` = your anon key
4. SPA routing: `vercel.json` rewrites all paths to `/index.html` (already
   configured). Verify deep links like `/marketplace` work after a refresh.
5. Deploy, then run the validation checklist below on the live URL.

### Rollback procedure

- Vercel keeps every deployment. Dashboard → Deployments → open a previous
  deployment → **… → Promote to Production** (instant rollback, no rebuild).
- Database rollback: migrations are additive (no destructive drops except the
  legacy RPC removed in 0004). To revert code without schema damage, promote
  an older deployment; schema changes only need reversing if a migration was
  itself faulty — restore from a Supabase Point-in-Time backup in that case.
- Enable Supabase daily backups (Settings → Database → Backups) before launch.

## 4. Real-world validation checklist

Do not mark any item done until it is actually performed against production.

- [ ] Fresh Supabase project created; migrations 0001→0004 applied in order
      without errors.
- [ ] `.env`/Vercel env vars set; app shows **no** "Demo mode" banner
      (banner presence = it is still running in demo mode).
- [ ] Customer signup with a real email; confirmation email received (if
      enabled) and account persists in Supabase `auth.users`.
- [ ] Vendor signup; business profile saved and visible as `pending` in the
      database.
- [ ] Admin role assigned via SQL (Section 2); admin dashboard loads with
      real data and no demo badge.
- [ ] Vendor approves/rejects flow exercised with the real vendor.
- [ ] Vendor uploads a real food photo (has permission to use it) and creates
      a real listing; photo visible on the marketplace.
- [ ] Customer reserves the real listing; stock decrements in the DB.
- [ ] Pickup code shown to customer; vendor verifies with cash/duitNow
      confirmation; collected_at recorded.
- [ ] Impact dashboard reflects the real collection (portions + savings).
- [ ] Cancellation tested on a second reservation; stock restored.
- [ ] Mobile: open the live URL on a real phone — no horizontal scroll,
      readable pickup code, verification usable with one thumb.
- [ ] Console: no errors on landing, marketplace, reservation, vendor, admin
      pages.
