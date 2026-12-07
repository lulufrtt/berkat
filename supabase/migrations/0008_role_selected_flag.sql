-- BERKAT migration 0008 — explicit role selection on "Your Profile".
-- Every signup was auto-assigned role='customer' by the 0001 trigger (and by
-- signup metadata), so the redesigned "Your Profile" page appeared for ~1s
-- and then the app swapped to the customer dashboard — the role was never
-- genuinely "unset". This migration adds an explicit selection flag so the
-- app can distinguish "provisionally customer" from "user chose buyer".
-- Purely additive and idempotent.

alter table public.profiles
  add column if not exists role_selected boolean not null default false;

-- The 0001 trigger auto-assigns a role; mark it as NOT user-selected by
-- updating the flag within the trigger's insert.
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
  insert into public.profiles (id, role, full_name, role_selected)
  values (
    new.id,
    v_role,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    false   -- provisional: the user has not chosen on "Your Profile" yet
  );
  return new;
end;
$$;
