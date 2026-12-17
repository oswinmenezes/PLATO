-- Fix: users created in the dashboard (no signup metadata) and then promoted
-- to platform_admin by hand kept role_confirmed_at = null, so the app sent
-- them to the role picker instead of MFA.
--   * Any account-type change made directly in the database (the manual
--     promotion path) now also confirms the role.
--   * confirm_account_type() refuses platform_admin accounts outright.

create or replace function public.profiles_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'invalid timezone' using errcode = '22023';
  end if;

  if tg_op = 'UPDATE' and new.account_type is distinct from old.account_type then
    if current_user in ('anon', 'authenticated', 'service_role') then
      raise exception 'account_type cannot be changed' using errcode = '42501';
    end if;
    new.role_confirmed_at := coalesce(new.role_confirmed_at, now());
    perform public.audit_write(
      'profile.account_type_changed', 'profile', new.id::text,
      jsonb_build_object('account_type', old.account_type),
      jsonb_build_object('account_type', new.account_type), null);
  end if;
  return new;
end;
$$;
revoke execute on function public.profiles_guard() from public, anon, authenticated;

create or replace function public.confirm_account_type(p_type public.account_type)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_type not in ('student', 'org_staff', 'company_staff') then
    raise exception 'account type not allowed' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.profiles
    where id = v_uid and role_confirmed_at is null and account_type <> 'platform_admin'
  ) then
    raise exception 'account type already chosen' using errcode = '42501';
  end if;
  if exists (select 1 from public.org_members where user_id = v_uid)
     or exists (select 1 from public.company_members where user_id = v_uid) then
    raise exception 'account type already chosen' using errcode = '42501';
  end if;

  update public.profiles
  set account_type = p_type, role_confirmed_at = now()
  where id = v_uid;
end;
$$;
revoke execute on function public.confirm_account_type(public.account_type) from public, anon;
grant execute on function public.confirm_account_type(public.account_type) to authenticated;

-- Repair any admin promoted before this fix.
update public.profiles set role_confirmed_at = now()
where account_type = 'platform_admin' and role_confirmed_at is null;
