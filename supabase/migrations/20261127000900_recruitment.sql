-- =============================================================================
-- Phase 3 step 4: Recruitment
--   jobs, applications, application_status_history, student_consents,
--   private resumes bucket.
-- Rules (PLAN.md section 1):
--   * Verified academics are the single source of truth for eligibility.
--   * Ineligible or unverified students cannot apply (enforced here, not only UI).
--   * Students see exactly which criteria they miss.
--   * Companies see applicants only with the student's consent (per company,
--     per scope), checked in the data layer.
--   * Plato recommendation path (waivers, qualifier) arrives in Phase 7; the
--     job setting exists now and defaults to off.
-- =============================================================================

create type public.job_status as enum ('draft', 'open', 'closed');
create type public.application_status as enum
  ('applied', 'shortlisted', 'assessment', 'interview', 'selected', 'rejected', 'withdrawn');

create table public.jobs (
  id                            uuid primary key default gen_random_uuid(),
  company_id                    uuid not null references public.companies (id) on delete cascade,
  title                         text not null check (char_length(trim(title)) between 3 and 140),
  description                   text not null default '' check (char_length(description) <= 10000),
  employment_type               text not null default 'full_time'
    check (employment_type in ('full_time', 'internship', 'internship_ppo', 'contract')),
  location                      text check (char_length(location) <= 200),
  work_mode                     text not null default 'onsite' check (work_mode in ('onsite', 'remote', 'hybrid')),
  ctc_min_lpa                   numeric(6, 2) check (ctc_min_lpa is null or ctc_min_lpa >= 0),
  ctc_max_lpa                   numeric(6, 2) check (ctc_max_lpa is null or ctc_max_lpa >= 0),
  domains                       text[] not null default '{}',
  assessment_type               text check (assessment_type in ('online_test', 'coding_round', 'technical_interview', 'hr_interview', 'group_discussion', 'case_interview', 'other')),
  -- Eligibility (null = no restriction)
  min_cgpa                      numeric(4, 2) check (min_cgpa is null or (min_cgpa >= 0 and min_cgpa <= 10)),
  max_backlogs                  integer check (max_backlogs is null or max_backlogs >= 0),
  allowed_departments           text[],
  graduation_years              integer[],
  allowed_colleges              uuid[],
  -- Phase 7 (recommendation path). Off by default.
  accepts_plato_recommendations boolean not null default false,
  apply_deadline                timestamptz not null,
  status                        public.job_status not null default 'draft',
  created_by                    uuid references public.profiles (id) on delete set null,
  created_at                    timestamptz not null default now(),
  updated_at                    timestamptz not null default now(),
  constraint jobs_ctc_range check (ctc_min_lpa is null or ctc_max_lpa is null or ctc_max_lpa >= ctc_min_lpa)
);
create index jobs_listing_idx on public.jobs (status, apply_deadline);
create index jobs_company_idx on public.jobs (company_id);
create index jobs_created_by_idx on public.jobs (created_by);
alter table public.jobs enable row level security;
create trigger jobs_updated_at before update on public.jobs
  for each row execute function public.set_updated_at();

create table public.applications (
  id                 uuid primary key default gen_random_uuid(),
  job_id             uuid not null references public.jobs (id) on delete cascade,
  student_id         uuid not null references public.profiles (id) on delete cascade,
  status             public.application_status not null default 'applied',
  resume_path        text not null,
  cover_note         text check (char_length(cover_note) <= 2000),
  academics_snapshot jsonb not null,           -- verified values at the time of applying
  plato_recommended  boolean not null default false,   -- Phase 7
  applied_at         timestamptz not null default now(),
  status_changed_at  timestamptz not null default now(),
  unique (job_id, student_id)
);
create index applications_student_idx on public.applications (student_id, applied_at desc);
create index applications_job_idx on public.applications (job_id, status);
alter table public.applications enable row level security;

create table public.application_status_history (
  id             bigint generated always as identity primary key,
  application_id uuid not null references public.applications (id) on delete cascade,
  from_status    public.application_status,
  to_status      public.application_status not null,
  note           text check (char_length(note) <= 1000),
  changed_by     uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now()
);
create index application_status_history_app_idx on public.application_status_history (application_id, created_at);
create index application_status_history_changed_by_idx on public.application_status_history (changed_by);
alter table public.application_status_history enable row level security;

create table public.student_consents (
  id           uuid primary key default gen_random_uuid(),
  student_id   uuid not null references public.profiles (id) on delete cascade,
  grantee_type text not null check (grantee_type in ('company', 'org')),
  grantee_id   uuid not null,
  scope        text not null check (scope in ('application_profile')),
  granted_at   timestamptz not null default now(),
  revoked_at   timestamptz
);
create unique index student_consents_one_active on public.student_consents (student_id, grantee_type, grantee_id, scope)
  where revoked_at is null;
create index student_consents_grantee_idx on public.student_consents (grantee_type, grantee_id, scope);
alter table public.student_consents enable row level security;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resumes', 'resumes', false, 2097152, array['application/pdf'])
on conflict (id) do nothing;

alter table public.student_profiles
  add constraint student_profiles_resume_path_own check (resume_path is null or split_part(resume_path, '/', 1) = user_id::text);

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------
-- has_consent(student, grantee, scope): the one consent check (PLAN.md section 3).
create function private.has_consent(p_student uuid, p_grantee_type text, p_grantee_id uuid, p_scope text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.student_consents
    where student_id = p_student and grantee_type = p_grantee_type and grantee_id = p_grantee_id
      and scope = p_scope and revoked_at is null
  );
$$;

-- Company staff may see a student who applied to one of their jobs AND
-- consented to share their application profile with that company.
create function private.company_can_view_applicant(p_student uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.applications a
    join public.jobs j on j.id = a.job_id
    join public.company_members m on m.company_id = j.company_id and m.user_id = (select auth.uid())
    where a.student_id = p_student
      and private.has_consent(p_student, 'company', j.company_id, 'application_profile')
  );
$$;

create function private.can_manage_job(p_company uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.is_platform_admin()
      or (private.is_company_staff_of(p_company) and private.company_is_approved(p_company));
$$;

revoke all on function private.has_consent(uuid, text, uuid, text) from public, anon;
revoke all on function private.company_can_view_applicant(uuid) from public, anon;
revoke all on function private.can_manage_job(uuid) from public, anon;
grant execute on function private.has_consent(uuid, text, uuid, text) to authenticated;
grant execute on function private.company_can_view_applicant(uuid) to authenticated;
grant execute on function private.can_manage_job(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Eligibility: verified academics only. Returns {eligible, reasons[]}.
-- Mirrored in TypeScript (src/modules/recruitment/eligibility.ts) for display;
-- THIS function is the authority (used by apply_to_job).
-- -----------------------------------------------------------------------------
create function private.job_eligibility(p_job public.jobs, p_student uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  a public.student_academics;
  v_org uuid;
  reasons text[] := '{}';
  v_year integer;
begin
  select * into a from public.student_academics where user_id = p_student and status = 'verified';
  if not found then
    return jsonb_build_object('eligible', false, 'verified', false,
      'reasons', jsonb_build_array('Your academics are not verified yet.'));
  end if;
  v_year := extract(year from a.graduation_date)::integer;

  if p_job.min_cgpa is not null and a.cgpa < p_job.min_cgpa then
    reasons := reasons || format('CGPA %s, needs %s', to_char(a.cgpa, 'FM90.00'), to_char(p_job.min_cgpa, 'FM90.00'));
  end if;
  if p_job.max_backlogs is not null and a.backlogs > p_job.max_backlogs then
    reasons := reasons || format('%s active backlog(s), allows at most %s', a.backlogs, p_job.max_backlogs);
  end if;
  if p_job.allowed_departments is not null and cardinality(p_job.allowed_departments) > 0
     and not exists (select 1 from unnest(p_job.allowed_departments) d where lower(trim(d)) = lower(trim(a.department))) then
    reasons := reasons || format('Department %s is not in: %s', a.department, array_to_string(p_job.allowed_departments, ', '));
  end if;
  if p_job.graduation_years is not null and cardinality(p_job.graduation_years) > 0
     and not (v_year = any (p_job.graduation_years)) then
    reasons := reasons || format('Graduating %s, open to %s', v_year, array_to_string(p_job.graduation_years, ', '));
  end if;
  if p_job.allowed_colleges is not null and cardinality(p_job.allowed_colleges) > 0 then
    select organization_id into v_org from public.student_affiliations where student_id = p_student and status = 'active';
    if v_org is null or not (v_org = any (p_job.allowed_colleges)) then
      reasons := reasons || 'Open only to selected colleges'::text;
    end if;
  end if;

  return jsonb_build_object('eligible', cardinality(reasons) = 0, 'verified', true, 'reasons', to_jsonb(reasons));
end;
$$;
revoke all on function private.job_eligibility(public.jobs, uuid) from public, anon, authenticated;

-- For the signed-in student (UI uses it on the job page as a cross-check).
create function public.my_job_eligibility(p_job_id uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare v_job public.jobs;
begin
  select * into v_job from public.jobs where id = p_job_id and status <> 'draft';
  if not found then
    return jsonb_build_object('eligible', false, 'verified', false, 'reasons', jsonb_build_array('Job not found.'));
  end if;
  return private.job_eligibility(v_job, (select auth.uid()));
end;
$$;

-- -----------------------------------------------------------------------------
-- Apply / withdraw / move through the pipeline (all audited)
-- -----------------------------------------------------------------------------
create function public.apply_to_job(p_job_id uuid, p_resume_path text, p_cover_note text, p_consent boolean)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_job public.jobs;
  v_elig jsonb;
  a public.student_academics;
  v_app_id uuid;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if (select account_type from public.profiles where id = v_uid) <> 'student' then
    return jsonb_build_object('ok', false, 'message', 'Only students can apply.');
  end if;
  select * into v_job from public.jobs where id = p_job_id;
  if not found or v_job.status <> 'open' or now() >= v_job.apply_deadline then
    return jsonb_build_object('ok', false, 'message', 'This job is not accepting applications.');
  end if;
  if not coalesce(p_consent, false) then
    return jsonb_build_object('ok', false, 'message', 'You need to agree to share your profile with the company to apply.');
  end if;
  if split_part(coalesce(p_resume_path, ''), '/', 1) <> v_uid::text
     or not exists (select 1 from storage.objects where bucket_id = 'resumes' and name = p_resume_path) then
    return jsonb_build_object('ok', false, 'message', 'Upload your resume (PDF) first.');
  end if;
  if exists (select 1 from public.applications where job_id = p_job_id and student_id = v_uid) then
    return jsonb_build_object('ok', false, 'message', 'You have already applied to this job.');
  end if;

  v_elig := private.job_eligibility(v_job, v_uid);
  if not (v_elig ->> 'eligible')::boolean then
    return jsonb_build_object('ok', false, 'message', 'You are not eligible for this job.', 'reasons', v_elig -> 'reasons');
  end if;

  select * into a from public.student_academics where user_id = v_uid and status = 'verified';

  insert into public.applications (job_id, student_id, resume_path, cover_note, academics_snapshot)
  values (p_job_id, v_uid, p_resume_path, nullif(trim(p_cover_note), ''),
          jsonb_build_object(
            'legal_name', a.legal_name, 'usn', a.usn, 'department', a.department,
            'graduation_date', a.graduation_date, 'cgpa', a.cgpa, 'backlogs', a.backlogs,
            'verified_by_type', a.verified_by_type, 'verified_at', a.verified_at,
            'organization_id', a.organization_id))
  returning id into v_app_id;

  insert into public.application_status_history (application_id, from_status, to_status, changed_by)
  values (v_app_id, null, 'applied', v_uid);

  insert into public.student_consents (student_id, grantee_type, grantee_id, scope)
  values (v_uid, 'company', v_job.company_id, 'application_profile')
  on conflict do nothing;

  perform public.audit_write('application.submitted', 'application', v_app_id::text, null,
    jsonb_build_object('job_id', p_job_id, 'company_id', v_job.company_id), null);
  return jsonb_build_object('ok', true, 'message', 'Application sent.', 'application_id', v_app_id);
end;
$$;

create function public.withdraw_application(p_application_id uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_app public.applications;
begin
  select * into v_app from public.applications where id = p_application_id and student_id = v_uid for update;
  if not found then
    return jsonb_build_object('ok', false, 'message', 'Application not found.');
  end if;
  if v_app.status in ('selected', 'rejected', 'withdrawn') then
    return jsonb_build_object('ok', false, 'message', 'This application is already closed.');
  end if;
  update public.applications set status = 'withdrawn', status_changed_at = now() where id = v_app.id;
  insert into public.application_status_history (application_id, from_status, to_status, changed_by)
  values (v_app.id, v_app.status, 'withdrawn', v_uid);
  perform public.audit_write('application.withdrawn', 'application', v_app.id::text,
    jsonb_build_object('status', v_app.status), jsonb_build_object('status', 'withdrawn'), null);
  return jsonb_build_object('ok', true, 'message', 'Application withdrawn.');
end;
$$;

-- Company moves an application along: Applied -> Shortlisted -> Assessment ->
-- Interview -> Selected, or Rejected at any open stage. No going backwards.
create function public.set_application_status(p_application_id uuid, p_status public.application_status, p_note text default null)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_app public.applications;
  v_company uuid;
  v_order constant public.application_status[] := array['applied', 'shortlisted', 'assessment', 'interview', 'selected']::public.application_status[];
begin
  select a.* into v_app from public.applications a where a.id = p_application_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'message', 'Application not found.');
  end if;
  select company_id into v_company from public.jobs where id = v_app.job_id;
  if not private.can_manage_job(v_company) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_app.status in ('selected', 'rejected', 'withdrawn') then
    return jsonb_build_object('ok', false, 'message', 'This application is closed.');
  end if;
  if p_status = 'withdrawn' or p_status = v_app.status then
    return jsonb_build_object('ok', false, 'message', 'Choose a different stage.');
  end if;
  if p_status <> 'rejected' and array_position(v_order, p_status) < array_position(v_order, v_app.status) then
    return jsonb_build_object('ok', false, 'message', 'Applications can only move forward.');
  end if;

  update public.applications set status = p_status, status_changed_at = now() where id = v_app.id;
  insert into public.application_status_history (application_id, from_status, to_status, note, changed_by)
  values (v_app.id, v_app.status, p_status, nullif(trim(p_note), ''), v_uid);
  perform public.audit_write('application.status_changed', 'application', v_app.id::text,
    jsonb_build_object('status', v_app.status), jsonb_build_object('status', p_status), nullif(trim(p_note), ''));
  return jsonb_build_object('ok', true, 'message', 'Status updated.');
end;
$$;

-- Jobs: owner can't be changed; status changes audited.
create function public.jobs_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.created_by := (select auth.uid());
    new.accepts_plato_recommendations := false;  -- Phase 7
    return new;
  end if;
  if new.company_id is distinct from old.company_id or new.created_by is distinct from old.created_by then
    raise exception 'job ownership cannot be changed' using errcode = '42501';
  end if;
  if new.accepts_plato_recommendations and not old.accepts_plato_recommendations then
    raise exception 'Plato recommendations are not available yet' using errcode = '42501';
  end if;
  if new.status is distinct from old.status then
    perform private.audit('job.status_changed', 'job', new.id::text,
      jsonb_build_object('status', old.status), jsonb_build_object('status', new.status), null);
  end if;
  return new;
end;
$$;
create trigger jobs_guard before insert or update on public.jobs
  for each row execute function public.jobs_guard();

-- -----------------------------------------------------------------------------
-- Grants and policies
-- -----------------------------------------------------------------------------
revoke all on public.jobs, public.applications, public.application_status_history, public.student_consents
  from anon, authenticated;
grant select, insert, update on public.jobs to authenticated;
grant select on public.applications to authenticated;
grant select on public.application_status_history to authenticated;
grant select on public.student_consents to authenticated;

revoke execute on function public.jobs_guard() from public, anon, authenticated;
revoke execute on function public.my_job_eligibility(uuid) from public, anon;
revoke execute on function public.apply_to_job(uuid, text, text, boolean) from public, anon;
revoke execute on function public.withdraw_application(uuid) from public, anon;
revoke execute on function public.set_application_status(uuid, public.application_status, text) from public, anon;
grant execute on function public.my_job_eligibility(uuid) to authenticated;
grant execute on function public.apply_to_job(uuid, text, text, boolean) to authenticated;
grant execute on function public.withdraw_application(uuid) to authenticated;
grant execute on function public.set_application_status(uuid, public.application_status, text) to authenticated;

-- jobs: students see non-draft jobs; companies see (and manage) their own.
create policy jobs_select on public.jobs
  for select to authenticated
  using (
    (status <> 'draft' and (select private.current_account_type()) = 'student')
    or private.is_company_staff_of(company_id)
    or (select private.is_platform_admin())
  );
create policy jobs_insert on public.jobs
  for insert to authenticated
  with check (private.can_manage_job(company_id));
create policy jobs_update on public.jobs
  for update to authenticated
  using (private.can_manage_job(company_id))
  with check (private.can_manage_job(company_id));

-- Students need the hiring company's name on job pages.
create policy companies_select_for_students on public.companies
  for select to authenticated
  using (
    status = 'approved'
    and (select private.current_account_type()) = 'student'
    and exists (select 1 from public.jobs j where j.company_id = companies.id and j.status <> 'draft')
  );

-- applications: the student; the hiring company (only with consent); admins.
create policy applications_select on public.applications
  for select to authenticated
  using (
    student_id = (select auth.uid())
    or (select private.is_platform_admin())
    or exists (
      select 1 from public.jobs j
      where j.id = job_id and private.is_company_staff_of(j.company_id)
        and private.has_consent(student_id, 'company', j.company_id, 'application_profile')
    )
  );
create policy application_status_history_select on public.application_status_history
  for select to authenticated
  using (exists (select 1 from public.applications a where a.id = application_id));  -- inherits applications RLS

create policy student_consents_select on public.student_consents
  for select to authenticated
  using (student_id = (select auth.uid()) or (select private.is_platform_admin()));

-- Consent-based visibility of the applicant's profile for the hiring company.
create policy profiles_select_applicants on public.profiles
  for select to authenticated
  using (private.company_can_view_applicant(id));
create policy student_profiles_select_applicants on public.student_profiles
  for select to authenticated
  using (private.company_can_view_applicant(user_id));

-- Resumes: students upload/read their own; the hiring company reads a resume
-- attached to an application to its job (with consent); admins read all.
create policy "resumes: student uploads own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.current_account_type()) = 'student'
  );
create policy "resumes: owner, hiring company, admin read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'resumes'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select private.is_platform_admin())
      or exists (
        select 1 from public.applications a
        join public.jobs j on j.id = a.job_id
        where a.resume_path = name and private.is_company_staff_of(j.company_id)
          and private.has_consent(a.student_id, 'company', j.company_id, 'application_profile')
      )
    )
  );
