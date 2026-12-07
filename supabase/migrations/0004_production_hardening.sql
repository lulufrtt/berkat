-- BERKAT migration 0004 — production security hardening.
-- Run after 0003. Idempotent: safe to rerun after a partial application.

-- ============ 1. Remove stale/insecure RPC signature ============
-- 0002 introduced verify_collection(uuid, payment_method) but the old
-- verify_collection(text) from 0001 remained: security-definer, EXECUTE
-- granted to authenticated, and it auto-marked reservations PAID on
-- collection — bypassing explicit payment confirmation. Drop it.
-- NOTE: create_reservation(uuid, int) is the ACTIVE reservation RPC (0002
-- redefines it in place after dropping 0001's uuid-returning version) —
-- do NOT drop it here.
drop function if exists public.verify_collection(text);

-- ============ 2. Pickup-code brute-force throttle ============
-- Codes are 6 digits; without throttling a compromised vendor account could
-- enumerate the space of awaiting-collection codes. Track failed lookups per
-- vendor in a rolling window and lock lookups after repeated failures.
-- (No-op if the 0002 repair script already created this table.)
create table if not exists public.pickup_code_attempts (
  vendor_id uuid primary key references public.vendors (id) on delete cascade,
  failed_count int not null default 0,
  window_started_at timestamptz not null default now()
);

alter table public.pickup_code_attempts enable row level security;
-- No policies: only security-definer RPCs touch this table, and it must not
-- be readable or writable through the API at all.

-- Refresh the throttled lookup function (idempotent re-creation; matches the
-- 0002 repair version so either application order yields the same logic).
create or replace function public.lookup_reservation_by_code(p_pickup_code text)
returns table (
  reservation_id uuid,
  listing_title text,
  quantity int,
  total_price numeric,
  status reservation_status,
  payment_status payment_status,
  customer_name text
)
language plpgsql
security definer set search_path = public
as $$
declare
  v_vendor_id uuid;
  v_window_start timestamptz;
  v_failed int;
  v_now timestamptz := now();
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  select id into v_vendor_id from public.vendors where owner_id = auth.uid();
  if v_vendor_id is null then
    raise exception 'Not a vendor';
  end if;

  -- Throttle: max 8 failed attempts per rolling 15-minute window.
  select failed_count, window_started_at into v_failed, v_window_start
  from public.pickup_code_attempts where vendor_id = v_vendor_id;
  if v_failed is null or v_window_start < v_now - interval '15 minutes' then
    v_failed := 0;
    v_window_start := v_now;
  end if;
  if v_failed >= 8 then
    raise exception 'Too many invalid attempts. Try again later.';
  end if;

  return query
    select r.id, l.title, r.quantity, r.total_price, r.status,
           r.payment_status, p.full_name
    from public.reservations r
    join public.listings l on l.id = r.listing_id
    join public.profiles p on p.id = r.customer_id
    where r.pickup_code = p_pickup_code
      and r.vendor_id = v_vendor_id
      and r.status in ('pending', 'confirmed');

  if not found then
    -- Record the failure (insert or update within the window).
    insert into public.pickup_code_attempts (vendor_id, failed_count, window_started_at)
    values (v_vendor_id, 1, v_now)
    on conflict (vendor_id) do update
      set failed_count = case
            when pickup_code_attempts.window_started_at < v_now - interval '15 minutes'
            then 1
            else pickup_code_attempts.failed_count + 1
          end,
          window_started_at = case
            when pickup_code_attempts.window_started_at < v_now - interval '15 minutes'
            then v_now
            else pickup_code_attempts.window_started_at
          end;
  else
    -- Successful lookup resets the counter.
    delete from public.pickup_code_attempts where vendor_id = v_vendor_id;
  end if;
end;
$$;

-- ============ 3. Close the reservations direct-update bypass ============
-- Vendor interactions with reservations happen exclusively through the RPCs
-- (cancel via customer RPC, verify_collection, mark_no_show). Direct REST
-- updates would let a vendor rewrite status/payment columns arbitrarily.
drop policy if exists reservations_update_vendor on public.reservations;
-- Also close the blanket admin ALL policy on reservations: admins get read
-- access only; writes go through the RPCs, keeping state transitions in the
-- audited functions.
drop policy if exists reservations_admin_all on public.reservations;
drop policy if exists reservations_admin_read on public.reservations;
create policy reservations_admin_read on public.reservations
  for select using (public.current_role() = 'admin');

-- ============ 4. Storage hardening ============
-- NOTE: PostgreSQL has no CREATE OR REPLACE POLICY. Each policy is replaced
-- with DROP POLICY IF EXISTS followed by CREATE POLICY so the file is safe
-- to rerun after a partial application. No policy below is weaker than the
-- 0001 original: reads stay public for marketplace images, writes stay
-- owner-scoped and approval-gated, and update/delete paths are added.
drop policy if exists listing_photos_upload on storage.objects;
create policy listing_photos_upload on storage.objects
  for insert to authenticated with check (
    bucket_id = 'listing-photos'
    and exists (
      select 1 from public.vendors v
      where v.owner_id = auth.uid() and v.status = 'approved'
        and (storage.foldername(name))[1] = v.id::text
    )
  );

drop policy if exists listing_photos_public_read on storage.objects;
create policy listing_photos_public_read on storage.objects
  for select using (bucket_id in ('listing-photos', 'vendor-logos'));

drop policy if exists listing_photos_update on storage.objects;
create policy listing_photos_update on storage.objects
  for update to authenticated using (
    bucket_id = 'listing-photos'
    and exists (
      select 1 from public.vendors v
      where v.owner_id = auth.uid()
        and (storage.foldername(name))[1] = v.id::text
    )
  );

drop policy if exists listing_photos_delete on storage.objects;
create policy listing_photos_delete on storage.objects
  for delete to authenticated using (
    bucket_id = 'listing-photos'
    and exists (
      select 1 from public.vendors v
      where v.owner_id = auth.uid()
        and (storage.foldername(name))[1] = v.id::text
    )
  );

-- vendor-logos: insert policy from 0001 already enforces the owner folder;
-- re-declare it idempotently and add update/delete with the same scoping.
drop policy if exists vendor_logo_upload on storage.objects;
create policy vendor_logo_upload on storage.objects
  for insert to authenticated with check (
    bucket_id = 'vendor-logos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists vendor_logo_update on storage.objects;
create policy vendor_logo_update on storage.objects
  for update to authenticated using (
    bucket_id = 'vendor-logos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists vendor_logo_delete on storage.objects;
create policy vendor_logo_delete on storage.objects
  for delete to authenticated using (
    bucket_id = 'vendor-logos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- ============ 5. Grants ============
revoke execute on function public.lookup_reservation_by_code(text)
  from public, anon;
grant execute on function public.lookup_reservation_by_code(text)
  to authenticated;
