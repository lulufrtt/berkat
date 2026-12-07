-- BERKAT — initial schema
-- Surplus food marketplace for Malaysia.

-- ============ ENUMS ============
create type user_role as enum ('customer', 'vendor', 'admin');
create type vendor_category as enum (
  'restaurant', 'cafe', 'bakery', 'grocery', 'convenience_store', 'home_based', 'other'
);
create type vendor_status as enum ('pending', 'approved', 'rejected');
create type listing_status as enum ('active', 'sold_out', 'expired', 'cancelled');
create type food_category as enum (
  'prepared_meals', 'bakery', 'groceries', 'drinks', 'desserts', 'produce'
);
create type reservation_status as enum ('pending', 'confirmed', 'collected', 'cancelled', 'no_show');
create type payment_method as enum ('cash', 'duitnow');
create type payment_status as enum ('unpaid', 'paid');

-- ============ PROFILES ============
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role user_role not null default 'customer',
  full_name text not null default '',
  phone text,
  created_at timestamptz not null default now()
);

-- Auto-create a profile for every new auth user.
-- SECURITY: the signup client controls raw_user_meta_data, so the role is
-- whitelisted to customer/vendor only. Admins must be promoted manually in
-- the database; they can never self-register.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_role user_role;
begin
  v_role := case
    when new.raw_user_meta_data ->> 'role' in ('customer', 'vendor')
    then (new.raw_user_meta_data ->> 'role')::user_role
    else 'customer'
  end;
  insert into public.profiles (id, role, full_name)
  values (
    new.id,
    v_role,
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- SECURITY: users may update their own profile but never their own role
-- (or id). Only an existing admin can change roles.
create or replace function public.prevent_role_escalation()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.id <> old.id or (new.role <> old.role and public.current_role() <> 'admin') then
    raise exception 'Cannot change account role or id';
  end if;
  return new;
end;
$$;

create trigger profiles_role_guard
  before update on public.profiles
  for each row execute function public.prevent_role_escalation();

-- ============ VENDORS ============
create table public.vendors (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  business_name text not null,
  category vendor_category not null,
  description text,
  address_line1 text not null,
  address_line2 text,
  postcode text not null,
  city text not null,
  state text not null,
  latitude double precision,
  longitude double precision,
  logo_url text,
  status vendor_status not null default 'pending',
  created_at timestamptz not null default now(),
  constraint one_vendor_per_owner unique (owner_id)
);

-- ============ LISTINGS ============
create table public.listings (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  title text not null,
  food_category food_category not null default 'prepared_meals',
  description text,
  photo_urls text[] not null default '{}',
  original_price numeric(10,2) not null check (original_price > 0),
  discounted_price numeric(10,2) not null check (discounted_price > 0 and discounted_price < original_price),
  quantity_total int not null check (quantity_total > 0),
  quantity_available int not null check (quantity_available >= 0),
  allergens text,
  preparation_details text,
  storage_instructions text,
  pickup_start timestamptz not null,
  pickup_end timestamptz not null,
  status listing_status not null default 'active',
  created_at timestamptz not null default now(),
  constraint pickup_window_valid check (pickup_end > pickup_start),
  constraint stock_consistent check (quantity_available <= quantity_total)
);

-- ============ RESERVATIONS ============
create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  quantity int not null check (quantity > 0),
  total_price numeric(10,2) not null check (total_price > 0),
  status reservation_status not null default 'pending',
  payment_method payment_method,
  payment_status payment_status not null default 'unpaid',
  pickup_code text not null,
  created_at timestamptz not null default now(),
  collected_at timestamptz
);

-- ============ REVIEWS ============
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations (id) on delete cascade,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  constraint one_review_per_reservation unique (reservation_id)
);

-- ============ INDEXES ============
create index listings_vendor_idx on public.listings (vendor_id);
create index listings_active_idx on public.listings (status, pickup_end);
create index reservations_customer_idx on public.reservations (customer_id);
create index reservations_vendor_idx on public.reservations (vendor_id);
create index vendors_status_idx on public.vendors (status);

-- ============ ATOMIC RESERVATION (prevents overselling / negative stock) ============
-- Reserves stock and creates the reservation in a single transactional call.
-- Uses a conditional UPDATE on quantity_available so concurrent requests cannot
-- oversell: if stock is insufficient the update matches 0 rows and we fail.
create or replace function public.create_reservation(
  p_listing_id uuid,
  p_quantity int
)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_listing public.listings;
  v_reservation_id uuid;
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;
  if p_quantity < 1 then
    raise exception 'Quantity must be at least 1';
  end if;

  select l.* into v_listing
  from public.listings l
  join public.vendors v on v.id = l.vendor_id
  where l.id = p_listing_id and v.status = 'approved'
  for update of l;
  if not found then
    raise exception 'Listing not found';
  end if;
  if v_listing.status <> 'active' then
    raise exception 'Listing is not active';
  end if;
  if now() > v_listing.pickup_end then
    raise exception 'Pickup window has ended';
  end if;
  if v_listing.quantity_available < p_quantity then
    raise exception 'Not enough stock available';
  end if;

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

  insert into public.reservations (listing_id, customer_id, vendor_id, quantity, total_price, pickup_code)
  values (
    p_listing_id,
    v_uid,
    v_listing.vendor_id,
    p_quantity,
    v_listing.discounted_price * p_quantity,
    lpad((floor(random() * 1000000))::int::text, 6, '0')
  )
  returning id into v_reservation_id;

  return v_reservation_id;
end;
$$;

-- Cancel a reservation: restores stock atomically.
create or replace function public.cancel_reservation(p_reservation_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_res public.reservations;
begin
  select * into v_res from public.reservations where id = p_reservation_id for update;
  if not found then
    raise exception 'Reservation not found';
  end if;
  if v_res.customer_id <> auth.uid() then
    raise exception 'Not your reservation';
  end if;
  if v_res.status not in ('pending', 'confirmed') then
    raise exception 'Reservation can no longer be cancelled';
  end if;

  update public.reservations set status = 'cancelled' where id = p_reservation_id;
  update public.listings
    set quantity_available = least(quantity_total, quantity_available + v_res.quantity),
        status = 'active'
    where id = v_res.listing_id;
end;
$$;

-- Vendor confirms collection by pickup code; marks payment paid (pay-at-pickup)
-- and records the collection timestamp. Only collected food counts as rescued.
create or replace function public.verify_collection(p_pickup_code text)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_res public.reservations;
  v_vendor_id uuid;
begin
  select v.id into v_vendor_id from public.vendors v where v.owner_id = auth.uid();
  if v_vendor_id is null then
    raise exception 'Not a vendor';
  end if;

  select * into v_res from public.reservations
  where pickup_code = p_pickup_code and vendor_id = v_vendor_id
  for update;
  if not found then
    raise exception 'Invalid pickup code';
  end if;
  if v_res.status <> 'confirmed' then
    raise exception 'Reservation is not awaiting collection';
  end if;

  update public.reservations
    set status = 'collected',
      payment_status = 'paid',
      collected_at = now()
    where id = v_res.id;

  return v_res.id;
end;
$$;

-- ============ HELPER: current user role ============
create or replace function public.current_role()
returns user_role
language sql
stable
security definer set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- ============ ROW LEVEL SECURITY ============
alter table public.profiles enable row level security;
alter table public.vendors enable row level security;
alter table public.listings enable row level security;
alter table public.reservations enable row level security;
alter table public.reviews enable row level security;

-- profiles: users see/update only their own; admins can read all.
create policy profiles_select_own on public.profiles
  for select using (id = auth.uid() or public.current_role() = 'admin');
create policy profiles_update_own on public.profiles
  for update using (id = auth.uid());
create policy profiles_admin_all on public.profiles
  for all using (public.current_role() = 'admin');

-- vendors: anyone can read approved vendors (public marketplace);
-- vendors see their own row even while pending; admins manage all.
create policy vendors_read_approved on public.vendors
  for select using (status = 'approved' or owner_id = auth.uid() or public.current_role() = 'admin');
create policy vendors_insert_own on public.vendors
  for insert with check (
    owner_id = auth.uid()
    and public.current_role() = 'vendor'
    and status = 'pending'
  );
create policy vendors_update_own on public.vendors
  for update using (owner_id = auth.uid());
create policy vendors_admin_all on public.vendors
  for all using (public.current_role() = 'admin');

-- listings: public reads active listings of approved vendors;
-- vendors manage listings of their own vendor row; admins manage all.
create policy listings_read_public on public.listings
  for select using (
    (
      status = 'active'
      and exists (
        select 1 from public.vendors v
        where v.id = listings.vendor_id and v.status = 'approved'
      )
    )
    or exists (
      select 1 from public.vendors v
      where v.id = listings.vendor_id and v.owner_id = auth.uid()
    )
    or public.current_role() = 'admin'
  );
create policy listings_vendor_write on public.listings
  for all using (
    exists (
      select 1 from public.vendors v
      where v.id = listings.vendor_id and v.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.vendors v
      where v.id = listings.vendor_id and v.owner_id = auth.uid() and v.status = 'approved'
    )
  );
create policy listings_admin_all on public.listings
  for all using (public.current_role() = 'admin');

-- reservations: customers see their own; vendors see reservations for their vendor row;
-- creation only through the RPC (stock decrement is atomic there).
create policy reservations_read_own on public.reservations
  for select using (
    customer_id = auth.uid()
    or exists (
      select 1 from public.vendors v
      where v.id = reservations.vendor_id and v.owner_id = auth.uid()
    )
    or public.current_role() = 'admin'
  );
create policy reservations_update_vendor on public.reservations
  for update using (
    exists (
      select 1 from public.vendors v
      where v.id = reservations.vendor_id and v.owner_id = auth.uid()
    )
  );
create policy reservations_admin_all on public.reservations
  for all using (public.current_role() = 'admin');

-- reviews: public reads (builds trust); authors write their own on collected reservations.
create policy reviews_read_public on public.reviews
  for select using (true);
create policy reviews_insert_own on public.reviews
  for insert with check (
    customer_id = auth.uid()
    and exists (
      select 1 from public.reservations r
      where r.id = reviews.reservation_id
        and r.customer_id = auth.uid()
        and r.status = 'collected'
    )
  );

-- ============ RPC EXECUTION GRANTS ============
-- Security-definer RPCs run with elevated privileges: restrict execution to
-- authenticated users so anon visitors cannot invoke them.
revoke execute on function public.create_reservation(uuid, int) from public, anon;
revoke execute on function public.cancel_reservation(uuid) from public, anon;
revoke execute on function public.verify_collection(text) from public, anon;
grant execute on function public.create_reservation(uuid, int) to authenticated;
grant execute on function public.cancel_reservation(uuid) to authenticated;
grant execute on function public.verify_collection(text) to authenticated;

-- ============ STORAGE BUCKETS ============
insert into storage.buckets (id, name, public) values ('listing-photos', 'listing-photos', true) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('vendor-logos', 'vendor-logos', true) on conflict do nothing;

create policy listing_photos_upload on storage.objects
  for insert with check (
    bucket_id = 'listing-photos'
    and exists (
      select 1 from public.vendors v
      where v.owner_id = auth.uid() and v.status = 'approved'
    )
  );
create policy listing_photos_public_read on storage.objects
  for select using (bucket_id in ('listing-photos', 'vendor-logos'));
create policy vendor_logo_upload on storage.objects
  for insert with check (
    bucket_id = 'vendor-logos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
