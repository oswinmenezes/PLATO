-- Phase 1 policy tests. Runs in ONE transaction and rolls back: leaves no data.
-- Run:  npm run db:test   (needs the CLI linked; confirm the hosted run)
-- Every check raises 'FAIL: ...' on failure; success prints 'ALL FOUNDATION RLS TESTS PASSED'.

begin;

-- Fixed ids --------------------------------------------------------------------
--  s  = student                     00000000-0000-4000-a000-000000000001
--  x  = tried to sign up as admin   00000000-0000-4000-a000-000000000002
--  r  = org staff (creator)         00000000-0000-4000-a000-000000000003
--  p  = org staff (to be added)     00000000-0000-4000-a000-000000000004
--  c  = company staff               00000000-0000-4000-a000-000000000005
--  a  = real Plato admin            00000000-0000-4000-a000-000000000006
--  org  00000000-0000-4000-b000-000000000001   company 00000000-0000-4000-b000-000000000002

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
values
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-a000-000000000001', 'authenticated', 'authenticated', 't-student@plato.test',  '{"account_type":"student","full_name":"Stu Dent"}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-a000-000000000002', 'authenticated', 'authenticated', 't-sneaky@plato.test',   '{"account_type":"platform_admin"}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-a000-000000000003', 'authenticated', 'authenticated', 't-registrar@plato.test','{"account_type":"org_staff","timezone":"Not/AZone"}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-a000-000000000004', 'authenticated', 'authenticated', 't-officer@plato.test',  '{"account_type":"org_staff"}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-a000-000000000005', 'authenticated', 'authenticated', 't-company@plato.test',  '{"account_type":"company_staff"}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-a000-000000000006', 'authenticated', 'authenticated', 't-admin@plato.test',    '{}', '{}', now(), now());

-- Manual admin promotion (as postgres): the only allowed path.
update public.profiles set account_type = 'platform_admin' where id = '00000000-0000-4000-a000-000000000006';

-- 1. Signup trigger ------------------------------------------------------------
do $$
begin
  if (select account_type from public.profiles where id = '00000000-0000-4000-a000-000000000002') <> 'student' then
    raise exception 'FAIL 1a: signup metadata granted platform_admin';
  end if;
  if (select account_type from public.profiles where id = '00000000-0000-4000-a000-000000000003') <> 'org_staff' then
    raise exception 'FAIL 1b: org_staff not taken from metadata';
  end if;
  if (select timezone from public.profiles where id = '00000000-0000-4000-a000-000000000003') <> 'Asia/Kolkata' then
    raise exception 'FAIL 1c: invalid timezone not defaulted';
  end if;
  if (select display_name from public.profiles where id = '00000000-0000-4000-a000-000000000001') <> 'Stu Dent' then
    raise exception 'FAIL 1d: display_name not taken from metadata';
  end if;
  if not exists (select 1 from public.audit_log where action = 'profile.account_type_changed'
                 and entity_id = '00000000-0000-4000-a000-000000000006') then
    raise exception 'FAIL 1e: admin promotion not audit-logged';
  end if;
end $$;

-- 2. A user cannot self-assign platform_admin ----------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000002","role":"authenticated","aal":"aal2"}', true);

do $$
begin
  begin
    update public.profiles set account_type = 'platform_admin' where id = auth.uid();
    raise exception 'FAIL 2a: user changed own account_type';
  exception when insufficient_privilege then null;
  end;
  -- Safe columns are still editable.
  update public.profiles set display_name = 'Sneaky' where id = auth.uid();
  if not found then raise exception 'FAIL 2b: user cannot edit own display_name'; end if;
  if private.is_platform_admin() then raise exception 'FAIL 2c: student counted as admin'; end if;
  -- Cannot read others' profiles or the audit log.
  if exists (select 1 from public.profiles where id <> auth.uid()) then
    raise exception 'FAIL 2d: student can read other profiles';
  end if;
  if exists (select 1 from public.audit_log) then raise exception 'FAIL 2e: student can read audit_log'; end if;
  begin
    insert into public.audit_log (actor_type, action, entity_type) values ('system', 'forged', 'x');
    raise exception 'FAIL 2f: student wrote to audit_log';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.audit_write('forged', 'x', null);
    raise exception 'FAIL 2g: student can call audit_write';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Students cannot create organizations.
do $$
begin
  insert into public.organizations (name, official_email) values ('Fake College', 'a@b.co');
  raise exception 'FAIL 2h: student created an organization';
exception when insufficient_privilege then null;
end $$;

-- 3. Org request: forced pending, creator becomes registrar ---------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000003","role":"authenticated","aal":"aal1"}', true);

insert into public.organizations (id, name, official_email, status, verified_at)
values ('00000000-0000-4000-b000-000000000001', 'Test College', 'tpo@college.test', 'approved', now());

do $$
begin
  if (select status from public.organizations where id = '00000000-0000-4000-b000-000000000001') <> 'pending' then
    raise exception 'FAIL 3a: org not forced to pending';
  end if;
  if not private.is_org_registrar_of('00000000-0000-4000-b000-000000000001') then
    raise exception 'FAIL 3b: creator is not registrar';
  end if;
  -- Cannot approve itself.
  begin
    update public.organizations set status = 'approved' where id = '00000000-0000-4000-b000-000000000001';
    raise exception 'FAIL 3c: registrar approved own org';
  exception when insufficient_privilege then null;
  end;
  -- 4. Unapproved org cannot write: cannot add staff.
  begin
    insert into public.org_members (user_id, organization_id, role)
    values ('00000000-0000-4000-a000-000000000004', '00000000-0000-4000-b000-000000000001', 'placement_officer');
    raise exception 'FAIL 4a: pending org added staff';
  exception when insufficient_privilege then null;
  end;
  -- Can still edit the request while pending.
  update public.organizations set name = 'Test College of Engineering' where id = '00000000-0000-4000-b000-000000000001';
  if not found then raise exception 'FAIL 3d: registrar cannot edit pending request'; end if;
  -- A second org per staff account is refused.
  begin
    insert into public.organizations (name, official_email) values ('Second College', 'x@y.co');
    raise exception 'FAIL 3e: staff created a second org';
  exception when insufficient_privilege then null;
  end;
end $$;

-- 5. Admin without MFA (aal1) cannot approve -----------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000006","role":"authenticated","aal":"aal1"}', true);
do $$
begin
  if private.is_platform_admin() then raise exception 'FAIL 5a: admin without MFA counted as admin'; end if;
  update public.organizations set status = 'approved' where id = '00000000-0000-4000-b000-000000000001';
  if found then raise exception 'FAIL 5b: admin without MFA approved an org'; end if;
end $$;

-- 6. Admin with MFA: reject needs reason, approve works and is audited ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000006","role":"authenticated","aal":"aal2"}', true);
do $$
begin
  begin
    update public.organizations set status = 'rejected' where id = '00000000-0000-4000-b000-000000000001';
    raise exception 'FAIL 6a: rejected without a reason';
  exception when check_violation then null;
  end;
  update public.organizations set status = 'rejected', rejection_reason = 'Need registration certificate'
  where id = '00000000-0000-4000-b000-000000000001';
end $$;

-- Registrar resubmits after rejection -> back to pending.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000003","role":"authenticated","aal":"aal1"}', true);
update public.organizations set registration_details = '{"certificate":"added"}' where id = '00000000-0000-4000-b000-000000000001';
do $$
begin
  if (select status from public.organizations where id = '00000000-0000-4000-b000-000000000001') <> 'pending' then
    raise exception 'FAIL 6b: resubmission did not return to pending';
  end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000006","role":"authenticated","aal":"aal2"}', true);
update public.organizations set status = 'approved' where id = '00000000-0000-4000-b000-000000000001';
do $$
begin
  if (select verified_by from public.organizations where id = '00000000-0000-4000-b000-000000000001')
     <> '00000000-0000-4000-a000-000000000006' then
    raise exception 'FAIL 6c: verified_by not stamped';
  end if;
  if (select count(*) from public.audit_log
      where entity_id = '00000000-0000-4000-b000-000000000001' and action = 'organization.status_changed'
        and actor_id = '00000000-0000-4000-a000-000000000006' and actor_type = 'platform_admin') <> 2 then
    raise exception 'FAIL 6d: admin decisions not audit-logged';
  end if;
  if not exists (select 1 from public.audit_log) then raise exception 'FAIL 6e: admin cannot read audit_log'; end if;
end $$;

-- 7. Approved org: registrar can add staff; placement officer cannot ------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000003","role":"authenticated","aal":"aal1"}', true);
do $$
begin
  -- Request fields are frozen after approval.
  update public.organizations set name = 'Renamed' where id = '00000000-0000-4000-b000-000000000001';
  if found then raise exception 'FAIL 7a: registrar edited an approved org'; end if;
  -- Non-org_staff accounts cannot be added.
  begin
    insert into public.org_members (user_id, organization_id, role)
    values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-b000-000000000001', 'placement_officer');
    raise exception 'FAIL 7b: student added as org staff';
  exception when check_violation then null;
  end;
  insert into public.org_members (user_id, organization_id, role)
  values ('00000000-0000-4000-a000-000000000004', '00000000-0000-4000-b000-000000000001', 'placement_officer');
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000004","role":"authenticated","aal":"aal1"}', true);
do $$
begin
  if (select count(*) from public.org_members where organization_id = '00000000-0000-4000-b000-000000000001') <> 2 then
    raise exception 'FAIL 7c: staff cannot see fellow staff';
  end if;
  update public.org_members set role = 'registrar' where user_id = auth.uid();
  if found then raise exception 'FAIL 7d: placement officer promoted self'; end if;
  delete from public.org_members where user_id = '00000000-0000-4000-a000-000000000003';
  if found then raise exception 'FAIL 7e: placement officer removed registrar'; end if;
end $$;

-- 8. Company: same rules ---------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000005","role":"authenticated","aal":"aal1"}', true);
insert into public.companies (id, name, official_email, email_domain)
values ('00000000-0000-4000-b000-000000000002', 'Test Corp', 'hr@corp.test', 'corp.test');
do $$
begin
  if (select status from public.companies where id = '00000000-0000-4000-b000-000000000002') <> 'pending' then
    raise exception 'FAIL 8a: company not pending';
  end if;
  if not private.is_company_admin_of('00000000-0000-4000-b000-000000000002') then
    raise exception 'FAIL 8b: creator not company admin';
  end if;
  begin
    update public.companies set status = 'approved' where id = '00000000-0000-4000-b000-000000000002';
    raise exception 'FAIL 8c: company approved itself';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.company_members (user_id, company_id, role)
    values ('00000000-0000-4000-a000-000000000005', '00000000-0000-4000-b000-000000000002', 'recruiter');
    raise exception 'FAIL 8d: pending company added a member';
  exception when insufficient_privilege or unique_violation then null;
  end;
  -- Cannot see the college.
  if exists (select 1 from public.organizations) then raise exception 'FAIL 8e: company sees organizations'; end if;
end $$;

-- 9. audit_log is append-only even for the owner --------------------------------
reset role;
do $$
begin
  begin
    update public.audit_log set action = 'tampered';
    raise exception 'FAIL 9a: audit_log updated';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.audit_log;
    raise exception 'FAIL 9b: audit_log deleted';
  exception when insufficient_privilege then null;
  end;
end $$;

select 'ALL FOUNDATION RLS TESTS PASSED' as result;

rollback;
