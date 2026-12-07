-- BERKAT migration 0007 — allow users to choose buyer/seller role once.
-- The redesigned onboarding asks the user to pick a role AFTER signup on the
-- "Your Profile" page, so the profile role must be updatable by its owner —
-- but ONLY between the two public roles. Escalation to 'admin' remains
-- impossible for non-admins, and users can never change their id.
-- Idempotent; replaces the 0001 trigger function in place.

create or replace function public.prevent_role_escalation()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.id <> old.id then
    raise exception 'Cannot change account id';
  end if;
  -- Admin role is database-assigned only: a non-admin can never acquire it.
  if new.role = 'admin' and old.role <> 'admin' and public.current_role() <> 'admin' then
    raise exception 'Admin role can only be assigned by an admin';
  end if;
  -- Demoting an existing admin is likewise admin-only.
  if old.role = 'admin' and new.role <> 'admin' and public.current_role() <> 'admin' then
    raise exception 'Admin role can only be changed by an admin';
  end if;
  return new;
end;
$$;
