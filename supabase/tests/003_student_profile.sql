-- Phase 3 (steps 1-2) policy tests: academics writes, join-code redemption,
-- document verification, visibility. One transaction, rolled back.
-- Success prints 'ALL STUDENT PROFILE TESTS PASSED'.

begin;

-- Users ------------------------------------------------------------------------
--  s1 student (will redeem a code)       ...a000-000000000101
--  s2 student (independent, documents)   ...a000-000000000102
--  s3 student (brute-forcer)             ...a000-000000000103
--  rg registrar                          ...a000-000000000104
--  po placement officer                  ...a000-000000000105
--  ad Plato admin                        ...a000-000000000106
--  cs company staff                      ...a000-000000000107
--  pr registrar of a PENDING org         ...a000-000000000108
insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.email, u.meta::jsonb, '{}', now(), now()
from (values
  ('00000000-0000-4000-a000-000000000101', 't3-s1@plato.test', '{"account_type":"student"}'),
  ('00000000-0000-4000-a000-000000000102', 't3-s2@plato.test', '{"account_type":"student"}'),
  ('00000000-0000-4000-a000-000000000103', 't3-s3@plato.test', '{"account_type":"student"}'),
  ('00000000-0000-4000-a000-000000000104', 't3-rg@plato.test', '{"account_type":"org_staff"}'),
  ('00000000-0000-4000-a000-000000000105', 't3-po@plato.test', '{"account_type":"org_staff"}'),
  ('00000000-0000-4000-a000-000000000106', 't3-ad@plato.test', '{}'),
  ('00000000-0000-4000-a000-000000000107', 't3-cs@plato.test', '{"account_type":"company_staff"}'),
  ('00000000-0000-4000-a000-000000000108', 't3-pr@plato.test', '{"account_type":"org_staff"}')
) as u(id, email, meta);
update public.profiles set account_type = 'platform_admin' where id = '00000000-0000-4000-a000-000000000106';

-- Approved org with a registrar + placement officer; a pending org.
insert into public.organizations (id, name, official_email, status, created_by)
values ('00000000-0000-4000-b000-000000000101', 'Approved College', 'a@college.test', 'pending', '00000000-0000-4000-a000-000000000104'),
       ('00000000-0000-4000-b000-000000000102', 'Pending College', 'p@college.test', 'pending', '00000000-0000-4000-a000-000000000108');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000106","role":"authenticated","aal":"aal2"}', true);
update public.organizations set status = 'approved' where id = '00000000-0000-4000-b000-000000000101';
select set_config('request.jwt.claims', '', true);
insert into public.org_members (user_id, organization_id, role)
values ('00000000-0000-4000-a000-000000000105', '00000000-0000-4000-b000-000000000101', 'placement_officer');

-- Invited academic record + join codes (as the system would create them in Phase 4).
insert into public.student_academics (id, organization_id, legal_name, usn, email, department, graduation_date, cgpa, backlogs, status)
values ('00000000-0000-4000-c000-000000000101', '00000000-0000-4000-b000-000000000101', 'Stu One', '4AB21CS001', 'one@x.test', 'CSE', '2027-06-30', 7.40, 0, 'invited'),
       ('00000000-0000-4000-c000-000000000102', '00000000-0000-4000-b000-000000000101', 'Stu Two', '4AB21CS002', 'two@x.test', 'CSE', '2027-06-30', 8.10, 0, 'invited'),
       ('00000000-0000-4000-c000-000000000103', '00000000-0000-4000-b000-000000000101', 'Stu Three', '4AB21CS003', 'three@x.test', 'ECE', '2027-06-30', 6.90, 1, 'invited');
insert into public.student_join_codes (academic_record_id, organization_id, code_hash, created_by, expires_at, revoked_at)
values ('00000000-0000-4000-c000-000000000101', '00000000-0000-4000-b000-000000000101', private.join_code_hash('ABCD-EFGH-JKLM-NPQR'), '00000000-0000-4000-a000-000000000104', now() + interval '30 days', null),
       ('00000000-0000-4000-c000-000000000102', '00000000-0000-4000-b000-000000000101', private.join_code_hash('REVO-KEDC-ODEX-XXXX'), '00000000-0000-4000-a000-000000000104', now() + interval '30 days', now()),
       ('00000000-0000-4000-c000-000000000103', '00000000-0000-4000-b000-000000000101', private.join_code_hash('EXPI-REDC-ODEY-YYYY'), '00000000-0000-4000-a000-000000000104', now() - interval '1 day', null);

-- A file in the private bucket for s2's document.
insert into storage.objects (bucket_id, name, owner)
values ('verification-docs', '00000000-0000-4000-a000-000000000102/marksheet.pdf', '00000000-0000-4000-a000-000000000102');

set local role authenticated;

-- 1. Independent student self-reports academics --------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000102","role":"authenticated"}', true);
insert into public.student_academics (legal_name, department, graduation_date, cgpa, backlogs, status, verified_by_type, verified_at)
values ('Indie Two', 'Mechanical', '2026-06-30', 6.80, 2, 'verified', 'platform_admin', now());
do $$
begin
  if (select status from public.student_academics where user_id = auth.uid()) <> 'self_reported' then
    raise exception 'FAIL 1a: student self-verified academics';
  end if;
  update public.student_academics set cgpa = 6.90 where user_id = auth.uid();
  if not found then raise exception 'FAIL 1b: student cannot edit self-reported academics'; end if;
  begin
    update public.student_academics set status = 'verified' where user_id = auth.uid();
    raise exception 'FAIL 1c: student set status verified';
  exception when insufficient_privilege then null;
  end;
  if (select count(*) from public.student_academics) <> 1 then
    raise exception 'FAIL 1d: student sees other students'' academics';
  end if;
  -- Editable profile + targets.
  insert into public.student_profiles (user_id, domain_interests, skills, onboarded_at)
  values (auth.uid(), array['tech'], array['Java'], now());
  insert into public.student_target_companies (student_id, company_name, role, assessment_type)
  values (auth.uid(), 'TCS', 'Systems Engineer', 'online_test');
  begin
    insert into public.student_profiles (user_id) values ('00000000-0000-4000-a000-000000000101');
    raise exception 'FAIL 1e: wrote another student''s profile';
  exception when insufficient_privilege then null;
  end;
end $$;

-- 2. Documents: submit -> locked -> admin decides ------------------------------
do $$
begin
  begin
    perform public.submit_verification_document('marksheet', '00000000-0000-4000-a000-000000000101/x.pdf');
    raise exception 'FAIL 2a: submitted someone else''s path';
  exception when insufficient_privilege then null;
  end;
  perform public.submit_verification_document('marksheet', '00000000-0000-4000-a000-000000000102/marksheet.pdf');
  if (select status from public.student_academics where user_id = auth.uid()) <> 'pending' then
    raise exception 'FAIL 2b: academics not pending after submission';
  end if;
  update public.student_academics set cgpa = 9.99 where user_id = auth.uid();
  if found then raise exception 'FAIL 2c: edited academics while under review'; end if;
  begin
    perform public.review_verification_document((select id from public.verification_documents where student_id = '00000000-0000-4000-a000-000000000102'), 'approved');
    raise exception 'FAIL 2d: student approved own document';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Admin without MFA cannot review; with MFA: reason needed to reject; approve verifies.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000106","role":"authenticated","aal":"aal1"}', true);
do $$
begin
  perform public.review_verification_document((select id from public.verification_documents where student_id = '00000000-0000-4000-a000-000000000102'), 'approved');
  raise exception 'FAIL 2e: admin without MFA reviewed';
exception when insufficient_privilege then null;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000106","role":"authenticated","aal":"aal2"}', true);
do $$
begin
  begin
    perform public.review_verification_document((select id from public.verification_documents where student_id = '00000000-0000-4000-a000-000000000102'), 'rejected', '  ');
    raise exception 'FAIL 2f: rejected without reason';
  exception when check_violation then null;
  end;
  perform public.review_verification_document((select id from public.verification_documents where student_id = '00000000-0000-4000-a000-000000000102'), 'approved');
  if (select (status, verified_by_type) from public.student_academics where user_id = '00000000-0000-4000-a000-000000000102')
     is distinct from ('verified'::public.academic_status, 'platform_admin'::public.verifier_type) then
    raise exception 'FAIL 2g: approval did not verify academics by platform_admin';
  end if;
end $$;

-- 3. Join codes -------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000101","role":"authenticated"}', true);
-- s1 first self-reports (to prove the college record replaces it).
insert into public.student_academics (legal_name, department, graduation_date, cgpa) values ('Stu One', 'CSE', '2027-06-30', 9.90);
do $$
declare r jsonb;
begin
  r := public.redeem_join_code('WRONG-CODE-0000');
  if (r->>'ok')::boolean then raise exception 'FAIL 3a: wrong code accepted'; end if;
  r := public.redeem_join_code('REVO-KEDC-ODEX-XXXX');
  if (r->>'ok')::boolean then raise exception 'FAIL 3b: revoked code accepted'; end if;
  r := public.redeem_join_code('EXPI-REDC-ODEY-YYYY');
  if (r->>'ok')::boolean then raise exception 'FAIL 3c: expired code accepted'; end if;
  if r->>'message' <> (public.redeem_join_code('WRONG-CODE-0001'))->>'message' then
    raise exception 'FAIL 3d: error messages differ (leaks code state)';
  end if;

  -- Lower case and spaces are normalized.
  r := public.redeem_join_code(' abcd efgh-jklm npqr ');
  if not (r->>'ok')::boolean then raise exception 'FAIL 3e: valid code rejected: %', r; end if;

  if (select (status, verified_by_type, cgpa) from public.student_academics where user_id = auth.uid())
     is distinct from ('verified'::public.academic_status, 'registrar'::public.verifier_type, 7.40::numeric) then
    raise exception 'FAIL 3f: college record not linked/verified (or self-report kept)';
  end if;
  if not exists (select 1 from public.student_affiliations where student_id = auth.uid() and status = 'active') then
    raise exception 'FAIL 3g: no active affiliation';
  end if;
  -- Verified record is locked for the student.
  update public.student_academics set cgpa = 9.99 where user_id = auth.uid();
  if found then raise exception 'FAIL 3h: student edited verified academics'; end if;
  -- The student can now see their own college (and only that one).
  if (select count(*) from public.organizations) <> 1
     or not exists (select 1 from public.organizations where id = '00000000-0000-4000-b000-000000000101') then
    raise exception 'FAIL 3l: student cannot see exactly their own college';
  end if;
  -- Codes are never visible to students.
  if exists (select 1 from public.student_join_codes) then raise exception 'FAIL 3i: student sees join codes'; end if;
end $$;

-- Same code cannot be used twice; brute force is locked out.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000103","role":"authenticated"}', true);
do $$
declare r jsonb; i int;
begin
  r := public.redeem_join_code('ABCD-EFGH-JKLM-NPQR');
  if (r->>'ok')::boolean then raise exception 'FAIL 3j: used code accepted again'; end if;
  for i in 1..5 loop perform public.redeem_join_code('GUESS-' || i); end loop;
  r := public.redeem_join_code('GUESS-X');
  if r->>'message' not like 'Too many attempts%' then raise exception 'FAIL 3k: no lock-out after repeated failures'; end if;
end $$;

-- 4. Who can see / change academics -------------------------------------------------
-- Placement officer: reads own org's records and its students' profiles, cannot write.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000105","role":"authenticated"}', true);
do $$
begin
  if (select count(*) from public.student_academics) <> 3 then raise exception 'FAIL 4a: officer cannot read org records'; end if;
  if not exists (select 1 from public.profiles where id = '00000000-0000-4000-a000-000000000101') then
    raise exception 'FAIL 4b: officer cannot see affiliated student';
  end if;
  if exists (select 1 from public.profiles where id = '00000000-0000-4000-a000-000000000102') then
    raise exception 'FAIL 4c: officer sees an unaffiliated student';
  end if;
  update public.student_academics set cgpa = 5 where organization_id = '00000000-0000-4000-b000-000000000101';
  if found then raise exception 'FAIL 4d: placement officer wrote academics'; end if;
end $$;

-- Registrar: changing verified data needs a reason, which is audit-logged.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000104","role":"authenticated"}', true);
do $$
begin
  begin
    update public.student_academics set cgpa = 7.60 where id = '00000000-0000-4000-c000-000000000101';
    raise exception 'FAIL 4e: verified CGPA changed without a reason';
  exception when check_violation then null;
  end;
  perform set_config('plato.change_reason', 'Revaluation result for semester 5', true);
  update public.student_academics set cgpa = 7.60 where id = '00000000-0000-4000-c000-000000000101';
  perform set_config('plato.change_reason', '', true);
  begin
    update public.student_academics set user_id = '00000000-0000-4000-a000-000000000103' where id = '00000000-0000-4000-c000-000000000102';
    raise exception 'FAIL 4f: registrar re-linked a record';
  exception when insufficient_privilege then null;
  end;
  -- Registrar can add an invited record; it is never pre-linked or pre-verified.
  insert into public.student_academics (organization_id, legal_name, usn, department, graduation_date, cgpa, status, user_id)
  values ('00000000-0000-4000-b000-000000000101', 'New Student', '4AB21CS099', 'CSE', '2027-06-30', 8, 'verified', '00000000-0000-4000-a000-000000000103');
  if (select (status, user_id) from public.student_academics where usn = '4AB21CS099')
     is distinct from ('invited'::public.academic_status, null::uuid) then
    raise exception 'FAIL 4g: registrar insert not forced to invited/unlinked';
  end if;
end $$;

-- Pending org registrar cannot write academics; company staff see nothing.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000108","role":"authenticated"}', true);
do $$
begin
  insert into public.student_academics (organization_id, legal_name, usn, department, graduation_date, cgpa)
  values ('00000000-0000-4000-b000-000000000102', 'X Y', 'P1', 'CSE', '2027-06-30', 8);
  raise exception 'FAIL 4h: pending org wrote academics';
exception when insufficient_privilege then null;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000107","role":"authenticated"}', true);
do $$
begin
  if exists (select 1 from public.student_academics) or exists (select 1 from public.student_profiles)
     or exists (select 1 from public.student_affiliations) then
    raise exception 'FAIL 4i: company sees student data without consent';
  end if;
end $$;

reset role;
do $$
begin
  if not exists (select 1 from public.audit_log where action = 'academics.changed_after_verification'
                 and reason = 'Revaluation result for semester 5') then
    raise exception 'FAIL 5a: post-verification change not audited with reason';
  end if;
  if not exists (select 1 from public.audit_log where action = 'join_code.redeemed') then
    raise exception 'FAIL 5b: redemption not audited';
  end if;
  if (select count(*) from public.join_code_attempts where user_id = '00000000-0000-4000-a000-000000000103' and not success) < 5 then
    raise exception 'FAIL 5c: failed attempts not recorded';
  end if;
end $$;

-- 6. Account deletion removes an independent record but only unlinks a college one.
delete from auth.users where id in ('00000000-0000-4000-a000-000000000101', '00000000-0000-4000-a000-000000000102');
do $$
begin
  if exists (select 1 from public.student_academics where legal_name = 'Indie Two') then
    raise exception 'FAIL 6a: independent academics survived account deletion';
  end if;
  if not exists (select 1 from public.student_academics where id = '00000000-0000-4000-c000-000000000101' and user_id is null) then
    raise exception 'FAIL 6b: college record was not kept (unlinked)';
  end if;
end $$;

select 'ALL STUDENT PROFILE TESTS PASSED' as result;

rollback;
