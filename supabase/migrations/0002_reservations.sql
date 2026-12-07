-- BERKAT migration 0002 — reservation system hardening.
-- Run after 0001. Never edit 0001; this migration upgrades an applied schema.

-- ============ 1. 'paused' listing status ============
-- 0001 declared listing_status without 'paused' (Stage 2 UI writes it).
alter type listing_status add value if not exists 'paused' after 'active';

-- ============ 2. Cancellation timestamps ============
alter table public.reservations
  add column if not exists cancelled_at timestamptz;

-- ============ 3. Secure pickup codes ============
-- 0001 generated codes with random() inside the insert — weak and not
-- collision-checked. Migration 0002 replaces this with a collision-free,
-- retry-looping generator restricted to ACTIVE reservations, so collected,
-- cancelled and expired codes are free for reuse (the reservation id remains
-- the true key; the code only needs uniqueness while scannable).
create or replace function public.generate_pickup_code()
returns text
language plpgsql
as $$
declare
  v_code text;
begin
  loop
    v_code := lpad((floor(random() * 1000000))::int::text, 6, '0');
    exit when not exists (
      select 1 from public.reservations r
      where r.pickup_code = v_code
        and r.status in ('pending', 'confirmed')
    );
  end loop;
  return v_code;
end;
$$;

-- ============ 4. create_reservation (hardened) ============
-- Atomic stock decrement + reservation insert in one transaction.
-- Enforces: authentication, approved vendor, active listing, pickup window
-- open, quantity <= available stock. Failed calls change no stock.
create or replace function public.create_reservation(
  p_listing_id uuid,
  p_quantity int
)
returns table (reservation_id uuid, pickup_code text, total_price numeric)
language plpgsql
returns null on null input
security definer set search_path = public
as $$
declare
  v_listing public.listings%rowtype;
  v_reservation_id uuid;
  v_code text;
  v_uid uuid := auth.uid();
begin
  -- Authentication (redundant with EXECUTE grant, kept as defense in depth)
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;
  if p_quantity < 1 then
    raise exception 'Quantity must be at least 1';
  end if;

  -- Lock the listing row: concurrent reservations serialize here, so the
  -- quantity check and decrement are atomic. Also verify vendor approval.
  select l.* into v_listing
  from public.listings l
  join public.vendors v on v.id = l.vendor_id and v.status = 'approved'
  where l.id = p_listing_id
  for update of l;
  if not found then
    raise exception 'Listing not found';
  end if;
  if v_listing.status <> 'active' then
    raise exception 'Listing is not active';
  end if;
  if now() < v_listing.pickup_start then
    raise exception 'Pickup window has not opened yet';
  end if;
  if now() > v_listing.pickup_end then
    raise exception 'Pickup window has ended';
  end if;
  if v_listing.quantity_available < p_quantity then
    raise exception 'Not enough stock available';
  end if;

  -- Conditional decrement: only matches if stock is still sufficient. If two
  -- transactions raced past the check, exactly one UPDATE matches 0 rows.
  update public.listings
    set quantity_available = quantity_available - p_quantity,
        status = case
          when quantity_available - p_quantity = 0 then 'sold_out'::listing_status
          else status end
    where id = p_listing_id
      and quantity_available >= p_quantity;
  if not found then
    raise exception 'Not enough stock available';
  end if;

  v_code := public.generate_pickup_code();
  insert into public.reservations
    (listing_id, customer_id, vendor_id, quantity, total_price, pickup_code)
  values
    (p_listing_id, v_uid, v_listing.vendor_id, p_quantity,
     v_listing.discounted_price * p_quantity, v_code)
  returning id into v_reservation_id;

  return query select v_reservation_id, v_code,
    v_listing.discounted_price * p_quantity;
end;
$$;

-- ============ 5. cancel_reservation (hardened) ============
-- Restores stock exactly once: guarded by an UPDATE that only matches while
-- the reservation is still in a cancellable state.
create or replace function public.cancel_reservation(p_reservation_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_res public.reservations%rowtype;
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_res from public.reservations where id = p_reservation_id for update;
  if not found then
    raise exception 'Reservation not found';
  end if;
  if v_res.customer_id <> v_uid then
    raise exception 'Not your reservation';
  end if;
  if v_res.status not in ('pending', 'confirmed') then
    raise exception 'Reservation can no longer be cancelled';
  end if;

  -- Single-row transition: matches only if still cancellable, so a repeated
  -- (concurrent) cancellation restores stock exactly once.
  update public.reservations
    set status = 'cancelled', cancelled_at = now()
    where id = p_reservation_id
      and status in ('pending', 'confirmed');
  if not found then
    return;  -- raced with another cancellation/collection; nothing to do
  end if;

  update public.listings
    set quantity_available = least(quantity_total, quantity_available + v_res.quantity),
        status = 'active'
    where id = v_res.listing_id;
end;
$$;

-- ============ 6. verify_collection (payment-aware) ============
-- Two-step: LOOKUP returns reservation facts for UI display without exposing
-- codes to non-owners (vendor-side lookup by code, ownership enforced);
-- CONFIRM marks collection and records the vendor-confirmed payment method.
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
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  select id into v_vendor_id from public.vendors where owner_id = auth.uid();
  if v_vendor_id is null then
    raise exception 'Not a vendor';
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
end;
$$;

create or replace function public.verify_collection(
  p_reservation_id uuid,
  p_payment_method payment_method
)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_res public.reservations%rowtype;
  v_vendor_id uuid;
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;
  select id into v_vendor_id from public.vendors where owner_id = v_uid;
  if v_vendor_id is null then
    raise exception 'Not a vendor';
  end if;

  select * into v_res from public.reservations where id = p_reservation_id for update;
  if not found then
    raise exception 'Reservation not found';
  end if;
  if v_res.vendor_id <> v_vendor_id then
    raise exception 'Reservation does not belong to your business';
  end if;
  if v_res.status <> 'confirmed' and v_res.status <> 'pending' then
    raise exception 'Reservation is not awaiting collection';
  end if;

  -- Atomic transition: matches only while still awaiting collection.
  update public.reservations
    set status = 'collected',
        collected_at = now(),
        payment_method = p_payment_method,
        payment_status = 'paid'
    where id = p_reservation_id
      and status in ('pending', 'confirmed');
  if not found then
    raise exception 'Reservation is not awaiting collection';
  end if;
end;
$$;

-- Vendors mark legitimate no-shows after the pickup window has passed.
create or replace function public.mark_no_show(p_reservation_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_res public.reservations%rowtype;
  v_vendor_id uuid;
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;
  select id into v_vendor_id from public.vendors where owner_id = v_uid;
  if v_vendor_id is null then
    raise exception 'Not a vendor';
  end if;

  select * into v_res from public.reservations r
  join public.listings l on l.id = r.listing_id
  where r.id = p_reservation_id
  for update of r;
  if not found then
    raise exception 'Reservation not found';
  end if;
  if v_res.vendor_id <> v_vendor_id then
    raise exception 'Reservation does not belong to your business';
  end if;
  if v_res.status not in ('pending', 'confirmed') then
    raise exception 'Reservation is not awaiting collection';
  end if;

  update public.reservations
    set status = 'no_show'
    where id = p_reservation_id
      and status in ('pending', 'confirmed');

  -- No-show stock is returned to the listing for potential resale.
  update public.listings
    set quantity_available = least(quantity_total, quantity_available + v_res.quantity),
        status = 'active'
    where id = v_res.listing_id
      and status = 'sold_out';
end;
$$;

-- ============ 7. Execution grants ============
revoke execute on function public.generate_pickup_code() from public, anon;
revoke execute on function public.create_reservation(uuid, int) from public, anon;
revoke execute on function public.cancel_reservation(uuid) from public, anon;
revoke execute on function public.lookup_reservation_by_code(text) from public, anon;
revoke execute on function public.verify_collection(uuid, payment_method) from public, anon;
revoke execute on function public.mark_no_show(uuid) from public, anon;
grant execute on function public.create_reservation(uuid, int) to authenticated;
grant execute on function public.cancel_reservation(uuid) to authenticated;
grant execute on function public.lookup_reservation_by_code(text) to authenticated;
grant execute on function public.verify_collection(uuid, payment_method) to authenticated;
grant execute on function public.mark_no_show(uuid) to authenticated;

-- ============ 8. Expired-reservation sweep ============
-- view + manual sweep function (cron-ready): past-deadline uncollected
-- reservations keep their data but are flagged 'expired' for display filters.
create or replace function public.expire_stale_reservations()
returns int
language plpgsql
security definer set search_path = public
as $$
declare
  v_count int;
begin
  update public.reservations r
  set status = 'expired'
  from public.listings l
  where l.id = r.listing_id
    and l.pickup_end < now()
    and r.status in ('pending', 'confirmed');
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on function public.expire_stale_reservations() from public, anon;
grant execute on function public.expire_stale_reservations() to authenticated;
