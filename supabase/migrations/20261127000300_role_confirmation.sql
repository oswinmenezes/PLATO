-- Phase 2: role chosen at signup.
-- Email signups send account_type in metadata, so their role is confirmed at
-- signup. OAuth (Google) signups carry no role: they start as an unconfirmed
-- student and pick a role once via confirm_account_type().

alter table public.profiles add column role_confirmed_at timestamptz;
comment on column public.profiles.role_confirmed_at is
  'When the account type was chosen. Null = OAuth signup that has not picked a role yet.';

-- Existing rows (manually created users, admins) count as confirmed.
update public.profiles set role_confirmed_at = created_at where role_confirmed_at is null;

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  meta      jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  requested text  := meta ->> 'account_type';
  v_valid   boolean := requested in ('student', 'org_staff', 'company_staff');
  v_type    public.account_type;
  v_tz      text  := meta ->> 'timezone';
  v_name    text;
begin
  -- Only self-service types are accepted. Anything else (including
  -- 'platform_admin' or garbage) falls back to an unconfirmed student.
  v_type := case when v_valid then requested::public.account_type else 'student' end;

  if v_tz is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = v_tz) then
    v_tz := 'Asia/Kolkata';
  end if;

  v_name := nullif(trim(coalesce(meta ->> 'display_name', meta ->> 'full_name', meta ->> 'name')), '');
  if v_name is null then
    v_name := nullif(split_part(coalesce(new.email, ''), '@', 1), '');
  end if;

  insert into public.profiles (id, account_type, display_name, avatar_url, timezone, role_confirmed_at)
  values (new.id, v_type, left(v_name, 80), left(meta ->> 'avatar_url', 2048), v_tz,
          case when v_valid then now() end);

  return new;
end;
$$;

-- One-time role choice for users whose role is not confirmed yet.
-- Never allows platform_admin. Refused once the user belongs to an org/company.
create function public.confirm_account_type(p_type public.account_type)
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
  if not exists (select 1 from public.profiles where id = v_uid and role_confirmed_at is null) then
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
revoke execute on function public.handle_new_user() from public, anon, authenticated;
