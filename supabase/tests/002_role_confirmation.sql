-- Phase 2 policy tests: one-time role choice for OAuth signups.
-- One transaction, rolled back. Success prints 'ALL ROLE CONFIRMATION TESTS PASSED'.

begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
values
  -- Google-style signup: no account_type in metadata.
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-a000-000000000011', 'authenticated', 'authenticated', 't-google@plato.test', '{"full_name":"Goo Gle"}', '{"provider":"google"}', now(), now()),
  -- Email signup with a role.
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-a000-000000000012', 'authenticated', 'authenticated', 't-email@plato.test', '{"account_type":"company_staff"}', '{}', now(), now());

do $$
begin
  if (select role_confirmed_at from public.profiles where id = '00000000-0000-4000-a000-000000000011') is not null then
    raise exception 'FAIL 1a: OAuth signup has a confirmed role';
  end if;
  if (select role_confirmed_at from public.profiles where id = '00000000-0000-4000-a000-000000000012') is null then
    raise exception 'FAIL 1b: email signup role not confirmed';
  end if;
end $$;

set local role authenticated;

-- Already-confirmed user cannot switch role.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000012","role":"authenticated"}', true);
do $$
begin
  perform public.confirm_account_type('org_staff');
  raise exception 'FAIL 2a: confirmed user switched role';
exception when insufficient_privilege then null;
end $$;

-- Unconfirmed user: cannot pick platform_admin, cannot set role_confirmed_at directly.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000011","role":"authenticated"}', true);
do $$
begin
  begin
    perform public.confirm_account_type('platform_admin');
    raise exception 'FAIL 3a: picked platform_admin';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.profiles set role_confirmed_at = now() where id = auth.uid();
    raise exception 'FAIL 3b: set role_confirmed_at directly';
  exception when insufficient_privilege then null;
  end;

  perform public.confirm_account_type('org_staff');
  if (select account_type from public.profiles where id = auth.uid()) <> 'org_staff'
     or (select role_confirmed_at from public.profiles where id = auth.uid()) is null then
    raise exception 'FAIL 3c: role not confirmed';
  end if;

  -- Only once.
  begin
    perform public.confirm_account_type('company_staff');
    raise exception 'FAIL 3d: role chosen twice';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;

-- Manual admin promotion of a metadata-less user confirms the role, and the
-- role picker cannot demote an admin.
insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-a000-000000000013', 'authenticated', 'authenticated', 't-dash-admin@plato.test', '{}', '{}', now(), now());
update public.profiles set account_type = 'platform_admin' where id = '00000000-0000-4000-a000-000000000013';
do $$
begin
  if (select role_confirmed_at from public.profiles where id = '00000000-0000-4000-a000-000000000013') is null then
    raise exception 'FAIL 5a: manual admin promotion left role unconfirmed';
  end if;
end $$;
update public.profiles set role_confirmed_at = null where id = '00000000-0000-4000-a000-000000000013';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000013","role":"authenticated"}', true);
do $$
begin
  perform public.confirm_account_type('student');
  raise exception 'FAIL 5b: admin demoted self via role picker';
exception when insufficient_privilege then null;
end $$;
reset role;

do $$
begin
  if not exists (select 1 from public.audit_log where action = 'profile.account_type_changed'
                 and entity_id = '00000000-0000-4000-a000-000000000011') then
    raise exception 'FAIL 4a: role choice not audit-logged';
  end if;
end $$;

-- Names: no email fallback; filled from the academic record / request contact.
insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-a000-000000000014', 'authenticated', 'authenticated', 'secret.handle@plato.test', '{"account_type":"student"}', '{}', now(), now()),
       ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-a000-000000000015', 'authenticated', 'authenticated', 'staff.handle@plato.test', '{"account_type":"org_staff"}', '{}', now(), now());
do $$
begin
  if (select display_name from public.profiles where id = '00000000-0000-4000-a000-000000000014') is not null then
    raise exception 'FAIL 6a: email used as display name';
  end if;
end $$;
insert into public.student_academics (user_id, legal_name, department, graduation_date, cgpa, status)
values ('00000000-0000-4000-a000-000000000014', 'Lakshmi Iyer', 'CSE', '2027-06-30', 8, 'self_reported');
select set_config('request.jwt.claims', '', true);
insert into public.organizations (name, official_email, contact_person, created_by)
values ('Name College', 'n@college.test', '{"name":"Ravi Kumar","designation":"TPO","phone":"9999999999"}', '00000000-0000-4000-a000-000000000015');
do $$
begin
  if (select display_name from public.profiles where id = '00000000-0000-4000-a000-000000000014') <> 'Lakshmi Iyer' then
    raise exception 'FAIL 6b: student name not taken from academics';
  end if;
  if (select display_name from public.profiles where id = '00000000-0000-4000-a000-000000000015') <> 'Ravi Kumar' then
    raise exception 'FAIL 6c: staff name not taken from the request contact';
  end if;
end $$;

select 'ALL ROLE CONFIRMATION TESTS PASSED' as result;

rollback;
