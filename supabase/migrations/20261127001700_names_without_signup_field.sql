-- Sign-up no longer asks for a name. Names come from data the person already
-- gave us, so nobody types it twice:
--   * students: the legal name on their academic record (join code or
--     self-reported academics), when it is first linked to them;
--   * org/company staff: the contact-person name on their request;
--   * Google sign-ups: the name Google provides (metadata).
-- The email address is no longer used as a fallback display name (it would
-- leak on leaderboards); the app shows "Student" until a name exists.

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
  v_type := case when v_valid then requested::public.account_type else 'student' end;
  if v_tz is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = v_tz) then
    v_tz := 'Asia/Kolkata';
  end if;
  v_name := nullif(trim(coalesce(meta ->> 'display_name', meta ->> 'full_name', meta ->> 'name')), '');

  insert into public.profiles (id, account_type, display_name, avatar_url, timezone, role_confirmed_at)
  values (new.id, v_type, left(v_name, 80), left(meta ->> 'avatar_url', 2048), v_tz,
          case when v_valid then now() end);
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Student: name from the academic record once it is theirs.
create function public.name_from_academics()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.user_id is not null and (tg_op = 'INSERT' or old.user_id is null) then
    update public.profiles set display_name = left(new.legal_name, 80)
     where id = new.user_id and display_name is null;
  end if;
  return new;
end;
$$;
revoke execute on function public.name_from_academics() from public, anon, authenticated;
create trigger student_academics_name after insert or update of user_id on public.student_academics
  for each row execute function public.name_from_academics();

-- Staff: name from the contact person on their request.
create function public.name_from_request()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.created_by is not null and nullif(trim(new.contact_person ->> 'name'), '') is not null then
    update public.profiles set display_name = left(trim(new.contact_person ->> 'name'), 80)
     where id = new.created_by and display_name is null;
  end if;
  return new;
end;
$$;
revoke execute on function public.name_from_request() from public, anon, authenticated;
create trigger organizations_name after insert or update of contact_person on public.organizations
  for each row execute function public.name_from_request();
create trigger companies_name after insert or update of contact_person on public.companies
  for each row execute function public.name_from_request();
