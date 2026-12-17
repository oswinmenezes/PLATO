-- Phase 3 step 4 policy tests: jobs, eligibility, applying, consent, pipeline.
-- One transaction, rolled back. Success prints 'ALL RECRUITMENT TESTS PASSED'.

begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.email, u.meta::jsonb, '{}', now(), now()
from (values
  ('00000000-0000-4000-a000-000000000301', 't5-ok@plato.test',    '{"account_type":"student"}'),  -- verified, eligible
  ('00000000-0000-4000-a000-000000000302', 't5-low@plato.test',   '{"account_type":"student"}'),  -- verified, CGPA too low
  ('00000000-0000-4000-a000-000000000303', 't5-unver@plato.test', '{"account_type":"student"}'),  -- self-reported only
  ('00000000-0000-4000-a000-000000000304', 't5-co@plato.test',    '{"account_type":"company_staff"}'),
  ('00000000-0000-4000-a000-000000000305', 't5-co2@plato.test',   '{"account_type":"company_staff"}'),  -- other company
  ('00000000-0000-4000-a000-000000000306', 't5-ad@plato.test',    '{}'),
  ('00000000-0000-4000-a000-000000000307', 't5-pend@plato.test',  '{"account_type":"company_staff"}')   -- pending company
) as u(id, email, meta);
update public.profiles set account_type = 'platform_admin' where id = '00000000-0000-4000-a000-000000000306';

insert into public.companies (id, name, official_email, created_by) values
  ('00000000-0000-4000-b000-000000000301', 'Hire Co', 'hr@hire.test', '00000000-0000-4000-a000-000000000304'),
  ('00000000-0000-4000-b000-000000000302', 'Other Co', 'hr@other.test', '00000000-0000-4000-a000-000000000305'),
  ('00000000-0000-4000-b000-000000000303', 'Pending Co', 'hr@pending.test', '00000000-0000-4000-a000-000000000307');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000306","role":"authenticated","aal":"aal2"}', true);
update public.companies set status = 'approved' where id in ('00000000-0000-4000-b000-000000000301', '00000000-0000-4000-b000-000000000302');
select set_config('request.jwt.claims', '', true);

-- Academics: two verified (by admin, independent), one self-reported.
insert into public.student_academics (user_id, legal_name, department, graduation_date, cgpa, backlogs, status, verified_by_type, verified_at) values
  ('00000000-0000-4000-a000-000000000301', 'Ok Student', 'Computer Science', '2027-06-30', 8.20, 0, 'verified', 'platform_admin', now()),
  ('00000000-0000-4000-a000-000000000302', 'Low Student', 'Computer Science', '2027-06-30', 7.20, 0, 'verified', 'platform_admin', now()),
  ('00000000-0000-4000-a000-000000000303', 'Unverified', 'Computer Science', '2027-06-30', 9.50, 0, 'self_reported', null, null);
insert into storage.objects (bucket_id, name, owner) values
  ('resumes', '00000000-0000-4000-a000-000000000301/cv.pdf', '00000000-0000-4000-a000-000000000301'),
  ('resumes', '00000000-0000-4000-a000-000000000302/cv.pdf', '00000000-0000-4000-a000-000000000302'),
  ('resumes', '00000000-0000-4000-a000-000000000303/cv.pdf', '00000000-0000-4000-a000-000000000303');

set local role authenticated;

-- 1. Company posts jobs ---------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000304","role":"authenticated"}', true);
insert into public.jobs (id, company_id, title, min_cgpa, max_backlogs, allowed_departments, graduation_years, apply_deadline, status, accepts_plato_recommendations)
values ('00000000-0000-4000-d000-000000000301', '00000000-0000-4000-b000-000000000301', 'SDE Intern', 7.50, 0,
        array['computer science', 'Information Science'], array[2027], now() + interval '7 days', 'open', true),
       ('00000000-0000-4000-d000-000000000302', '00000000-0000-4000-b000-000000000301', 'Draft role', null, null, null, null, now() + interval '7 days', 'draft', false);
do $$
begin
  if (select accepts_plato_recommendations from public.jobs where id = '00000000-0000-4000-d000-000000000301') then
    raise exception 'FAIL 1a: recommendations enabled before Phase 7';
  end if;
end $$;

-- Pending company cannot post; other company cannot post for Hire Co.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000307","role":"authenticated"}', true);
do $$
begin
  insert into public.jobs (company_id, title, apply_deadline) values ('00000000-0000-4000-b000-000000000303', 'Nope', now() + interval '1 day');
  raise exception 'FAIL 1b: pending company posted a job';
exception when insufficient_privilege then null;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000305","role":"authenticated"}', true);
do $$
begin
  insert into public.jobs (company_id, title, apply_deadline) values ('00000000-0000-4000-b000-000000000301', 'Forged', now() + interval '1 day');
  raise exception 'FAIL 1c: posted a job for another company';
exception when insufficient_privilege then null;
end $$;

-- 2. Eligibility and applying -----------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000302","role":"authenticated"}', true);
do $$
declare r jsonb;
begin
  if exists (select 1 from public.jobs where status = 'draft') then raise exception 'FAIL 2a: student sees a draft job'; end if;
  if not exists (select 1 from public.companies where id = '00000000-0000-4000-b000-000000000301') then
    raise exception 'FAIL 2b: student cannot see the hiring company name';
  end if;
  r := public.my_job_eligibility('00000000-0000-4000-d000-000000000301');
  if (r->>'eligible')::boolean or r->'reasons'->>0 <> 'CGPA 7.20, needs 7.50' then
    raise exception 'FAIL 2c: wrong eligibility for low CGPA: %', r;
  end if;
  r := public.apply_to_job('00000000-0000-4000-d000-000000000301', '00000000-0000-4000-a000-000000000302/cv.pdf', null, true);
  if (r->>'ok')::boolean then raise exception 'FAIL 2d: ineligible student applied'; end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000303","role":"authenticated"}', true);
do $$
declare r jsonb;
begin
  r := public.apply_to_job('00000000-0000-4000-d000-000000000301', '00000000-0000-4000-a000-000000000303/cv.pdf', null, true);
  if (r->>'ok')::boolean then raise exception 'FAIL 2e: unverified student applied'; end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000301","role":"authenticated"}', true);
do $$
declare r jsonb;
begin
  r := public.my_job_eligibility('00000000-0000-4000-d000-000000000301');
  if not (r->>'eligible')::boolean then raise exception 'FAIL 2f: eligible student marked ineligible: %', r; end if;
  r := public.apply_to_job('00000000-0000-4000-d000-000000000301', '00000000-0000-4000-a000-000000000301/cv.pdf', 'Hi', false);
  if (r->>'ok')::boolean then raise exception 'FAIL 2g: applied without consent'; end if;
  r := public.apply_to_job('00000000-0000-4000-d000-000000000301', '00000000-0000-4000-a000-000000000302/cv.pdf', 'Hi', true);
  if (r->>'ok')::boolean then raise exception 'FAIL 2h: applied with someone else''s resume'; end if;
  r := public.apply_to_job('00000000-0000-4000-d000-000000000301', '00000000-0000-4000-a000-000000000301/cv.pdf', 'Hi', true);
  if not (r->>'ok')::boolean then raise exception 'FAIL 2i: eligible student could not apply: %', r; end if;
  r := public.apply_to_job('00000000-0000-4000-d000-000000000301', '00000000-0000-4000-a000-000000000301/cv.pdf', 'Again', true);
  if (r->>'ok')::boolean then raise exception 'FAIL 2j: applied twice'; end if;
  if (select (academics_snapshot->>'cgpa')::numeric from public.applications where student_id = auth.uid()) <> 8.20 then
    raise exception 'FAIL 2k: academics snapshot missing';
  end if;
  -- No direct writes.
  begin
    insert into public.applications (job_id, student_id, resume_path, academics_snapshot)
    values ('00000000-0000-4000-d000-000000000302', auth.uid(), 'x', '{}');
    raise exception 'FAIL 2l: direct application insert';
  exception when insufficient_privilege then null;
  end;
end $$;

-- 3. Company sees the applicant (consented) and moves them forward ------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000304","role":"authenticated"}', true);
do $$
declare r jsonb; v_app uuid;
begin
  select id into v_app from public.applications limit 1;
  if v_app is null then raise exception 'FAIL 3a: company cannot see the application'; end if;
  if not exists (select 1 from public.profiles where id = '00000000-0000-4000-a000-000000000301') then
    raise exception 'FAIL 3b: company cannot see consenting applicant';
  end if;
  if exists (select 1 from public.profiles where id = '00000000-0000-4000-a000-000000000302') then
    raise exception 'FAIL 3c: company sees a non-applicant';
  end if;
  if exists (select 1 from public.student_academics) then
    raise exception 'FAIL 3d: company reads academics table directly';
  end if;
  r := public.set_application_status(v_app, 'interview');
  if not (r->>'ok')::boolean then raise exception 'FAIL 3e: could not move forward: %', r; end if;
  r := public.set_application_status(v_app, 'shortlisted');
  if (r->>'ok')::boolean then raise exception 'FAIL 3f: moved backwards'; end if;
  r := public.set_application_status(v_app, 'selected', 'Offer sent');
  if not (r->>'ok')::boolean then raise exception 'FAIL 3g: could not select'; end if;
  r := public.set_application_status(v_app, 'rejected');
  if (r->>'ok')::boolean then raise exception 'FAIL 3h: changed a closed application'; end if;
end $$;

-- Another company sees nothing and cannot act.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000305","role":"authenticated"}', true);
do $$
begin
  if exists (select 1 from public.applications) or exists (select 1 from public.profiles where id = '00000000-0000-4000-a000-000000000301') then
    raise exception 'FAIL 3i: another company sees the applicant';
  end if;
  begin
    perform public.set_application_status((select id from public.applications limit 1), 'rejected');
  exception when insufficient_privilege then null;
  end;
end $$;

-- 4. Student sees history; withdrawing a closed application is refused.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000301","role":"authenticated"}', true);
do $$
declare r jsonb;
begin
  if (select count(*) from public.application_status_history) <> 3 then
    raise exception 'FAIL 4a: student cannot see full history';
  end if;
  r := public.withdraw_application((select id from public.applications limit 1));
  if (r->>'ok')::boolean then raise exception 'FAIL 4b: withdrew a decided application'; end if;
end $$;

-- 5. Revoking consent hides the applicant from the company.
reset role;
update public.student_consents set revoked_at = now() where student_id = '00000000-0000-4000-a000-000000000301';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000304","role":"authenticated"}', true);
do $$
begin
  if exists (select 1 from public.applications) or exists (select 1 from public.profiles where id = '00000000-0000-4000-a000-000000000301') then
    raise exception 'FAIL 5a: company still sees applicant after consent was revoked';
  end if;
end $$;

reset role;
do $$
begin
  if (select count(*) from public.audit_log where action in ('application.submitted', 'application.status_changed')
      and entity_id = (select id::text from public.applications limit 1)) <> 3 then
    raise exception 'FAIL 6a: application events not audit-logged';
  end if;
end $$;

select 'ALL RECRUITMENT TESTS PASSED' as result;

rollback;
