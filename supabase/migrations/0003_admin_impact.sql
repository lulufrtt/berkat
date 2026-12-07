-- BERKAT migration 0003 — admin management & impact.
-- Run after 0002.

-- ============ 1. Vendor suspension ============
alter type vendor_status add value if not exists 'suspended' after 'rejected';

alter table public.vendors
  add column if not exists rejection_reason text;

-- SECURITY: vendor status transitions (approve/reject/suspend/reactivate)
-- are admin-only. Vendors can edit their profile fields but never their own
-- status; this is enforced server-side, not just in the UI.
create or replace function public.prevent_vendor_status_self_change()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.status <> old.status and public.current_role() <> 'admin' then
    raise exception 'Only admins can change vendor verification status';
  end if;
  return new;
end;
$$;

create trigger vendors_status_guard
  before update on public.vendors
  for each row execute function public.prevent_vendor_status_self_change();

-- ============ 2. Admin status RPC ============
-- Valid transitions: pending -> approved|rejected; approved <-> suspended;
-- rejected stays terminal unless re-submitted via profile edit (out of scope).
create or replace function public.admin_set_vendor_status(
  p_vendor_id uuid,
  p_status vendor_status,
  p_rejection_reason text default null
)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_current vendor_status;
begin
  if auth.uid() is null or public.current_role() <> 'admin' then
    raise exception 'Admin access required';
  end if;
  if p_status not in ('approved', 'rejected', 'suspended') then
    raise exception 'Invalid target status';
  end if;
  if p_status = 'rejected' and (p_rejection_reason is null or length(trim(p_rejection_reason)) < 3) then
    raise exception 'A rejection reason is required';
  end if;

  select status into v_current from public.vendors where id = p_vendor_id for update;
  if not found then
    raise exception 'Vendor not found';
  end if;

  if v_current = 'pending' and p_status not in ('approved', 'rejected') then
    raise exception 'Pending vendors can only be approved or rejected';
  end if;
  if v_current = 'approved' and p_status <> 'suspended' then
    raise exception 'Approved vendors can only be suspended here';
  end if;
  if v_current = 'suspended' and p_status <> 'approved' then
    raise exception 'Suspended vendors can only be reactivated';
  end if;
  if v_current = 'rejected' then
    raise exception 'Rejected applications are final';
  end if;

  update public.vendors
    set status = p_status,
        rejection_reason = case
          when p_status = 'rejected' then p_rejection_reason
          else null end
    where id = p_vendor_id;
end;
$$;

-- ============ 3. Public impact summary ============
-- Aggregates over COLLECTED reservations only. Returns no personal data and
-- no free-form rows, so it is safe to expose to anon for the public dashboard.
-- Savings = (original_price - discounted_price) * quantity per collected
-- reservation. Waste is reported in PORTIONS; no weight/CO2 conversion is
-- applied because BERKAT does not track food weight.
create or replace function public.public_impact_summary()
returns json
language sql
stable
security definer set search_path = public
as $$
  select json_build_object(
    'portions_collected', coalesce(sum(r.quantity), 0),
    'total_savings', coalesce(sum((l.original_price - l.discounted_price) * r.quantity), 0),
    'collections', count(*),
    'vendors_participating', count(distinct r.vendor_id)
  )
  from public.reservations r
  join public.listings l on l.id = r.listing_id
  join public.vendors v on v.id = r.vendor_id and v.status = 'approved'
  where r.status = 'collected';
$$;

-- Vendor-scoped impact (same rules, filtered to the caller's vendor row).
create or replace function public.vendor_impact_summary()
returns json
language sql
stable
security definer set search_path = public
as $$
  select json_build_object(
    'portions_collected', coalesce(sum(r.quantity), 0),
    'total_savings', coalesce(sum((l.original_price - l.discounted_price) * r.quantity), 0),
    'collections', count(*),
    'eligible', (
      select count(*) from public.reservations r2
      join public.vendors v2 on v2.id = r2.vendor_id
      where v2.owner_id = auth.uid()
        and r2.status in ('collected', 'no_show', 'expired')
    )
  )
  from public.reservations r
  join public.listings l on l.id = r.listing_id
  join public.vendors v on v.id = r.vendor_id
  where v.owner_id = auth.uid() and r.status = 'collected';
$$;

-- ============ 4. Grants ============
revoke execute on function public.admin_set_vendor_status(uuid, vendor_status, text)
  from public, anon, authenticated;
grant execute on function public.admin_set_vendor_status(uuid, vendor_status, text)
  to authenticated;  -- RPC itself re-checks admin role
revoke execute on function public.public_impact_summary() from public, anon;
grant execute on function public.public_impact_summary() to anon, authenticated;
revoke execute on function public.vendor_impact_summary() from public, anon;
grant execute on function public.vendor_impact_summary() to authenticated;
