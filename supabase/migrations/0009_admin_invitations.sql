-- BERKAT migration 0009 — secure admin invitation provisioning.
-- Admin accounts are provisioned through single-use invitation codes that
-- exist ONLY in the database. The redemption RPC upgrades the current user's
-- role to admin atomically; wrong/expired codes fail and the account stays
-- non-admin. Codes are created by inserting rows directly in the database
-- (operations team), never through the public API.

create table if not exists public.admin_invitations (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique,          -- sha256 hex of the invitation code
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  redeemed_at timestamptz,
  redeemed_by uuid references public.profiles (id)
);

alter table public.admin_invitations enable row level security;

-- No policies on admin_invitations: invisible to the API. Only this
-- security-definer RPC touches it.
create or replace function public.redeem_admin_invitation(p_code text)
returns boolean
language plpgsql
security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_inv public.admin_invitations%rowtype;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;
  -- Only a customer/vendor can be upgraded; existing admins are unaffected.
  if exists (select 1 from public.profiles where id = v_uid and role = 'admin') then
    return true;  -- already admin
  end if;

  -- Constant-ish comparison against sha256 of the provided code.
  select * into v_inv from public.admin_invitations
  where code_hash = encode(sha256(convert_to(p_code, 'UTF8')), 'hex')
    and redeemed_at is null
  for update;
  if not found then
    return false;
  end if;

  update public.admin_invitations
    set redeemed_at = now(), redeemed_by = v_uid
    where id = v_inv.id;

  update public.profiles set role = 'admin' where id = v_uid;
  return true;
end;
$$;

revoke execute on function public.redeem_admin_invitation(text) from public, anon;
grant execute on function public.redeem_admin_invitation(text) to authenticated;

-- Operations: to create an invitation, run in the SQL editor (replace CODE):
--   insert into public.admin_invitations (code_hash)
--   values (encode(sha256(convert_to('CODE', 'UTF8')), 'hex'));
