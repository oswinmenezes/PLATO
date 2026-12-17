-- =============================================================================
-- Phase 3 steps 1-2: student onboarding + My Profile
--   student_profiles, student_target_companies (editable by the student)
--   student_academics (locked), student_affiliations, student_join_codes,
--   join_code_attempts (rate limit), verification_documents (+ private bucket)
--
-- Rules (PLAN.md section 1):
--   * Verified academics are the single source of truth.
--   * Affiliated students are verified by their registrar via a one-time join
--     code; independent students by a Plato admin from uploaded documents.
--   * Join codes: hash only, 30-day expiry, one use, revocable, rate-limited,
--     generic errors, every redemption audit-logged. Email is never matched.
--   * One student, one active organization.
-- =============================================================================

create type public.academic_status as enum ('invited', 'self_reported', 'pending', 'verified');
create type public.verifier_type as enum ('registrar', 'platform_admin');
create type public.affiliation_status as enum ('active', 'graduated', 'ended');
create type public.document_status as enum ('pending', 'approved', 'rejected');

-- -----------------------------------------------------------------------------
-- student_profiles (editable section)
-- -----------------------------------------------------------------------------
create table public.student_profiles (
  user_id          uuid primary key references public.profiles (id) on delete cascade,
  phone            text check (char_length(phone) <= 20),
  contact_email    text check (char_length(contact_email) <= 254),
  headline         text check (char_length(headline) <= 160),
  skills           text[] not null default '{}' check (cardinality(skills) <= 50),
  domain_interests text[] not null default '{}'
    check (domain_interests <@ array['tech', 'data', 'core_engineering', 'consulting', 'finance', 'management', 'legal', 'design', 'other']::text[]),
  links            jsonb not null default '{}'::jsonb,
  resume_path      text,
  career_prefs     jsonb not null default '{}'::jsonb,
  onboarded_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
alter table public.student_profiles enable row level security;
create trigger student_profiles_updated_at before update on public.student_profiles
  for each row execute function public.set_updated_at();

create table public.student_target_companies (
  id              uuid primary key default gen_random_uuid(),
  student_id      uuid not null references public.profiles (id) on delete cascade,
  company_id      uuid references public.companies (id) on delete set null,
  company_name    text not null check (char_length(trim(company_name)) between 1 and 120),
  role            text check (char_length(role) <= 120),
  assessment_type text check (assessment_type in ('online_test', 'coding_round', 'technical_interview', 'hr_interview', 'group_discussion', 'case_interview', 'other')),
  target_date     date,
  created_at      timestamptz not null default now()
);
create index student_target_companies_student_idx on public.student_target_companies (student_id);
create index student_target_companies_company_idx on public.student_target_companies (company_id);
alter table public.student_target_companies enable row level security;

-- -----------------------------------------------------------------------------
-- student_academics (locked) and affiliations
-- -----------------------------------------------------------------------------
create table public.student_academics (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid unique references public.profiles (id) on delete set null, -- one record per student
  organization_id  uuid references public.organizations (id) on delete cascade,     -- null = independent
  legal_name       text not null check (char_length(trim(legal_name)) between 2 and 120),
  usn              text check (char_length(usn) <= 40),
  email            text check (char_length(email) <= 254),                          -- invite address (never matched)
  department       text not null check (char_length(trim(department)) between 2 and 120),
  graduation_date  date not null,
  cgpa             numeric(4, 2) not null check (cgpa >= 0 and cgpa <= 10),
  backlogs         integer not null default 0 check (backlogs >= 0 and backlogs <= 100),
  status           public.academic_status not null,
  verified_by      uuid references public.profiles (id) on delete set null,
  verified_by_type public.verifier_type,
  verified_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint academics_org_needs_usn check (organization_id is null or usn is not null),
  constraint academics_verified_stamp check (status <> 'verified' or (verified_by_type is not null and verified_at is not null))
);
create unique index student_academics_org_usn_key on public.student_academics (organization_id, upper(usn)) where organization_id is not null;
create index student_academics_org_idx on public.student_academics (organization_id, status);
create index student_academics_verified_by_idx on public.student_academics (verified_by);
alter table public.student_academics enable row level security;
create trigger student_academics_updated_at before update on public.student_academics
  for each row execute function public.set_updated_at();

create table public.student_affiliations (
  id              uuid primary key default gen_random_uuid(),
  student_id      uuid not null references public.profiles (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  status          public.affiliation_status not null default 'active',
  started_at      timestamptz not null default now(),
  graduated_at    timestamptz,
  ended_at        timestamptz,
  ended_reason    text check (char_length(ended_reason) <= 500)
);
-- One student, one active organization. History is kept.
create unique index student_affiliations_one_active on public.student_affiliations (student_id) where status = 'active';
create index student_affiliations_org_idx on public.student_affiliations (organization_id, status);
alter table public.student_affiliations enable row level security;

-- -----------------------------------------------------------------------------
-- Join codes (hash only) + attempt log for rate limiting
-- -----------------------------------------------------------------------------
create table public.student_join_codes (
  id                 uuid primary key default gen_random_uuid(),
  academic_record_id uuid not null references public.student_academics (id) on delete cascade,
  organization_id    uuid not null references public.organizations (id) on delete cascade,
  code_hash          text not null unique,
  expires_at         timestamptz not null default now() + interval '30 days',
  used_at            timestamptz,
  used_by            uuid references public.profiles (id) on delete set null,
  attempt_count      integer not null default 0,
  revoked_at         timestamptz,
  created_by         uuid references public.profiles (id) on delete set null,
  created_at         timestamptz not null default now()
);
create index student_join_codes_record_idx on public.student_join_codes (academic_record_id);
create index student_join_codes_org_idx on public.student_join_codes (organization_id);
create index student_join_codes_used_by_idx on public.student_join_codes (used_by);
create index student_join_codes_created_by_idx on public.student_join_codes (created_by);
alter table public.student_join_codes enable row level security;

create table public.join_code_attempts (
  id         bigint generated always as identity primary key,
  user_id    uuid references public.profiles (id) on delete set null,
  ip         inet,
  success    boolean not null,
  created_at timestamptz not null default now()
);
create index join_code_attempts_user_idx on public.join_code_attempts (user_id, created_at desc);
create index join_code_attempts_ip_idx on public.join_code_attempts (ip, created_at desc);
alter table public.join_code_attempts enable row level security;

-- -----------------------------------------------------------------------------
-- Verification documents (independent students) + private storage bucket
-- -----------------------------------------------------------------------------
create table public.verification_documents (
  id               uuid primary key default gen_random_uuid(),
  student_id       uuid not null references public.profiles (id) on delete cascade,
  doc_type         text not null check (doc_type in ('marksheet', 'degree_certificate', 'bonafide_certificate', 'college_id', 'other')),
  storage_path     text not null unique,
  status           public.document_status not null default 'pending',
  reviewer         uuid references public.profiles (id) on delete set null,
  reviewed_at      timestamptz,
  rejection_reason text check (char_length(rejection_reason) <= 2000),
  created_at       timestamptz not null default now()
);
create index verification_documents_student_idx on public.verification_documents (student_id, created_at desc);
create index verification_documents_status_idx on public.verification_documents (status, created_at);
create index verification_documents_reviewer_idx on public.verification_documents (reviewer);
alter table public.verification_documents enable row level security;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('verification-docs', 'verification-docs', false, 5242880, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- Helpers (private schema: not exposed through the API)
-- -----------------------------------------------------------------------------
-- Org staff may see a student while the student is actively affiliated.
create function private.is_org_staff_for_student(p_student uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.student_affiliations a
    join public.org_members m on m.organization_id = a.organization_id
    where a.student_id = p_student and a.status = 'active' and m.user_id = (select auth.uid())
  );
$$;

create function private.has_active_affiliation(p_student uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.student_affiliations where student_id = p_student and status = 'active');
$$;

-- Join codes are normalized (upper case, no spaces or dashes) and SHA-256 hashed.
create function private.join_code_hash(p_code text)
returns text
language sql immutable
set search_path = ''
as $$
  select encode(extensions.digest(upper(regexp_replace(coalesce(p_code, ''), '[\s-]', '', 'g')), 'sha256'), 'hex');
$$;

-- Audit writer for triggers that run with the caller's rights. Lives in the
-- non-exposed private schema, so it is not callable through the API.
create function private.audit(
  p_action text, p_entity_type text, p_entity_id text,
  p_before jsonb default null, p_after jsonb default null, p_reason text default null)
returns void
language sql security definer
set search_path = ''
as $$
  select public.audit_write(p_action, p_entity_type, p_entity_id, p_before, p_after, p_reason);
$$;
revoke all on function private.audit(text, text, text, jsonb, jsonb, text) from public, anon;
grant execute on function private.audit(text, text, text, jsonb, jsonb, text) to authenticated;

revoke all on function private.is_org_staff_for_student(uuid) from public, anon;
revoke all on function private.has_active_affiliation(uuid) from public, anon;
revoke all on function private.join_code_hash(text) from public, anon, authenticated;
grant execute on function private.is_org_staff_for_student(uuid) to authenticated;
grant execute on function private.has_active_affiliation(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- student_academics guard: who may change what
-- -----------------------------------------------------------------------------
-- Runs with the CALLER's rights so current_user tells API users (authenticated)
-- apart from trusted database functions (which run as the owner).
create function public.student_academics_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_uid    uuid := (select auth.uid());
  v_admin  boolean := private.is_platform_admin();
  v_reason text := nullif(trim(current_setting('plato.change_reason', true)), '');
  v_data_changed boolean;
begin
  -- Trusted database code (join-code redemption, document review, manual SQL)
  -- runs as the owner and is not restricted here.
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.organization_id is null then
      -- Independent student self-reporting (or a Plato admin).
      if not v_admin then
        new.user_id := v_uid;
        if private.has_active_affiliation(v_uid) then
          raise exception 'affiliated students are verified by their college' using errcode = '42501';
        end if;
      end if;
      new.status := 'self_reported';
    else
      -- Registrar upload (CSV in Phase 4): invited, not linked to anyone.
      new.user_id := null;
      new.status := 'invited';
    end if;
    new.verified_by := null;
    new.verified_by_type := null;
    new.verified_at := null;
    return new;
  end if;

  -- UPDATE
  if new.user_id is distinct from old.user_id or new.organization_id is distinct from old.organization_id then
    raise exception 'record ownership cannot be changed' using errcode = '42501';
  end if;

  v_data_changed := (new.legal_name, new.usn, new.department, new.graduation_date, new.cgpa, new.backlogs)
    is distinct from (old.legal_name, old.usn, old.department, old.graduation_date, old.cgpa, old.backlogs);

  if old.organization_id is null and not v_admin then
    -- The student's own independent record: editable only while self-reported.
    if old.status <> 'self_reported' or new.status <> old.status
       or (new.verified_by, new.verified_by_type, new.verified_at) is distinct from (old.verified_by, old.verified_by_type, old.verified_at) then
      raise exception 'academics are locked while under review or verified' using errcode = '42501';
    end if;
    return new;
  end if;

  -- Registrar (own approved org) or Plato admin (independent records).
  if new.status is distinct from old.status then
    if new.status = 'verified' then
      new.verified_by := v_uid;
      new.verified_by_type := case when v_admin and new.organization_id is null then 'platform_admin' else 'registrar' end;
      new.verified_at := now();
    end if;
    perform private.audit('academics.status_changed', 'student_academics', new.id::text,
      jsonb_build_object('status', old.status), jsonb_build_object('status', new.status), v_reason);
  end if;

  if old.status = 'verified' and v_data_changed then
    if v_reason is null then
      raise exception 'a reason is required to change verified academics' using errcode = '23514';
    end if;
    perform private.audit('academics.changed_after_verification', 'student_academics', new.id::text,
      jsonb_build_object('cgpa', old.cgpa, 'backlogs', old.backlogs, 'department', old.department,
                         'graduation_date', old.graduation_date, 'legal_name', old.legal_name, 'usn', old.usn),
      jsonb_build_object('cgpa', new.cgpa, 'backlogs', new.backlogs, 'department', new.department,
                         'graduation_date', new.graduation_date, 'legal_name', new.legal_name, 'usn', new.usn),
      v_reason);
  end if;
  return new;
end;
$$;

create trigger student_academics_guard
  before insert or update on public.student_academics
  for each row execute function public.student_academics_guard();

-- Students can only add/edit their own profile rows as students.
create function public.student_profiles_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') and tg_op = 'INSERT'
     and (select account_type from public.profiles where id = new.user_id) <> 'student' then
    raise exception 'only students have a student profile' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger student_profiles_guard before insert on public.student_profiles
  for each row execute function public.student_profiles_guard();

-- -----------------------------------------------------------------------------
-- Join-code redemption: ONE function, ONE transaction.
-- Returns {ok, message}; never raises for a bad code, so the failed attempt is
-- recorded (an exception would roll the attempt log back).
-- -----------------------------------------------------------------------------
create function public.redeem_join_code(p_code text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid       uuid := (select auth.uid());
  v_ip        inet := public.request_ip();
  v_generic   constant jsonb := jsonb_build_object('ok', false, 'message', 'That code is not valid. Check it and try again, or ask your college for a new one.');
  v_code      public.student_join_codes;
  v_record    public.student_academics;
  v_existing  public.student_academics;
  v_user_fail integer;
  v_ip_fail   integer;
  v_day_fail  integer;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if (select account_type from public.profiles where id = v_uid) <> 'student' then
    return jsonb_build_object('ok', false, 'message', 'Only student accounts can use a join code.');
  end if;

  -- Rate limit and lock-out (failed attempts only).
  select count(*) filter (where created_at > now() - interval '1 hour'),
         count(*) filter (where created_at > now() - interval '24 hours')
    into v_user_fail, v_day_fail
    from public.join_code_attempts
   where user_id = v_uid and not success and created_at > now() - interval '24 hours';
  select count(*) into v_ip_fail
    from public.join_code_attempts
   where v_ip is not null and ip = v_ip and not success and created_at > now() - interval '1 hour';

  if v_user_fail >= 5 or v_ip_fail >= 20 or v_day_fail >= 10 then
    return jsonb_build_object('ok', false, 'message', 'Too many attempts. Please try again later.');
  end if;

  if private.has_active_affiliation(v_uid) then
    insert into public.join_code_attempts (user_id, ip, success) values (v_uid, v_ip, false);
    return jsonb_build_object('ok', false, 'message', 'Your account is already linked to a college.');
  end if;

  select c.* into v_code
    from public.student_join_codes c
    join public.organizations o on o.id = c.organization_id
   where c.code_hash = private.join_code_hash(p_code)
     and c.used_at is null
     and c.revoked_at is null
     and c.expires_at > now()
     and o.status = 'approved'
   for update of c;

  if not found then
    insert into public.join_code_attempts (user_id, ip, success) values (v_uid, v_ip, false);
    -- Count tries against a real but unusable code too (no hint either way).
    update public.student_join_codes set attempt_count = attempt_count + 1
     where code_hash = private.join_code_hash(p_code);
    return v_generic;
  end if;

  select * into v_record from public.student_academics where id = v_code.academic_record_id for update;
  if v_record.user_id is not null then
    insert into public.join_code_attempts (user_id, ip, success) values (v_uid, v_ip, false);
    return v_generic;
  end if;

  -- An earlier self-reported (independent) record is replaced by the college's.
  select * into v_existing from public.student_academics where user_id = v_uid;
  if found then
    if v_existing.organization_id is not null then
      insert into public.join_code_attempts (user_id, ip, success) values (v_uid, v_ip, false);
      return jsonb_build_object('ok', false, 'message', 'Your account is already linked to a college.');
    end if;
    perform public.audit_write('academics.replaced_by_college_record', 'student_academics', v_existing.id::text,
      to_jsonb(v_existing), null, null);
    delete from public.student_academics where id = v_existing.id;
  end if;

  update public.student_academics
     set user_id = v_uid, status = 'verified', verified_by = v_code.created_by,
         verified_by_type = 'registrar', verified_at = now()
   where id = v_record.id;

  insert into public.student_affiliations (student_id, organization_id, status)
  values (v_uid, v_code.organization_id, 'active');

  update public.student_join_codes
     set used_at = now(), used_by = v_uid, attempt_count = attempt_count + 1
   where id = v_code.id;

  insert into public.join_code_attempts (user_id, ip, success) values (v_uid, v_ip, true);
  perform public.audit_write('join_code.redeemed', 'student_join_code', v_code.id::text, null,
    jsonb_build_object('organization_id', v_code.organization_id, 'academic_record_id', v_record.id), null);

  return jsonb_build_object('ok', true, 'message', 'Your account is now linked to your college and your academics are verified.');
end;
$$;

-- -----------------------------------------------------------------------------
-- Independent students: submit a document; Plato admin reviews it.
-- -----------------------------------------------------------------------------
create function public.submit_verification_document(p_doc_type text, p_storage_path text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_id  uuid;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if split_part(p_storage_path, '/', 1) <> v_uid::text then
    raise exception 'invalid document path' using errcode = '42501';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'verification-docs' and name = p_storage_path) then
    raise exception 'document not uploaded' using errcode = '23514';
  end if;
  if private.has_active_affiliation(v_uid) then
    raise exception 'affiliated students are verified by their college' using errcode = '42501';
  end if;
  if not exists (select 1 from public.student_academics where user_id = v_uid and organization_id is null and status = 'self_reported') then
    raise exception 'add your academic details first' using errcode = '23514';
  end if;

  insert into public.verification_documents (student_id, doc_type, storage_path)
  values (v_uid, p_doc_type, p_storage_path)
  returning id into v_id;

  update public.student_academics set status = 'pending' where user_id = v_uid and organization_id is null;
  perform public.audit_write('verification_document.submitted', 'verification_document', v_id::text, null,
    jsonb_build_object('doc_type', p_doc_type), null);
  return v_id;
end;
$$;

create function public.review_verification_document(p_document_id uuid, p_decision public.document_status, p_reason text default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_doc public.verification_documents;
begin
  if not private.is_platform_admin() then
    raise exception 'only a Plato admin can review documents' using errcode = '42501';
  end if;
  if p_decision not in ('approved', 'rejected') then
    raise exception 'invalid decision' using errcode = '22023';
  end if;
  if p_decision = 'rejected' and coalesce(trim(p_reason), '') = '' then
    raise exception 'a reason is required to reject' using errcode = '23514';
  end if;

  select * into v_doc from public.verification_documents where id = p_document_id for update;
  if not found or v_doc.status <> 'pending' then
    raise exception 'document is not awaiting review' using errcode = '23514';
  end if;

  update public.verification_documents
     set status = p_decision, reviewer = v_uid, reviewed_at = now(),
         rejection_reason = case when p_decision = 'rejected' then trim(p_reason) end
   where id = p_document_id;

  if p_decision = 'approved' then
    update public.student_academics
       set status = 'verified', verified_by = v_uid, verified_by_type = 'platform_admin', verified_at = now()
     where user_id = v_doc.student_id and organization_id is null and status = 'pending';
  else
    update public.student_academics set status = 'self_reported'
     where user_id = v_doc.student_id and organization_id is null and status = 'pending';
  end if;

  perform public.audit_write('verification_document.' || p_decision::text, 'verification_document', p_document_id::text,
    jsonb_build_object('status', 'pending'), jsonb_build_object('status', p_decision, 'student_id', v_doc.student_id),
    nullif(trim(p_reason), ''));
end;
$$;

-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------
revoke all on public.student_profiles, public.student_target_companies, public.student_academics,
              public.student_affiliations, public.student_join_codes, public.join_code_attempts,
              public.verification_documents
  from anon, authenticated;

grant select, insert, update on public.student_profiles to authenticated;
grant select, insert, update, delete on public.student_target_companies to authenticated;
grant select, insert, update on public.student_academics to authenticated;
grant select on public.student_affiliations to authenticated;
grant select on public.student_join_codes to authenticated;
grant select on public.verification_documents to authenticated;

revoke execute on function public.student_academics_guard() from public, anon, authenticated;
revoke execute on function public.student_profiles_guard() from public, anon, authenticated;
revoke execute on function public.redeem_join_code(text) from public, anon;
revoke execute on function public.submit_verification_document(text, text) from public, anon;
revoke execute on function public.review_verification_document(uuid, public.document_status, text) from public, anon;
grant execute on function public.redeem_join_code(text) to authenticated;
grant execute on function public.submit_verification_document(text, text) to authenticated;
grant execute on function public.review_verification_document(uuid, public.document_status, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Policies
-- -----------------------------------------------------------------------------

-- Profiles: org staff may see their actively affiliated students' names.
create policy profiles_select_org_students on public.profiles
  for select to authenticated
  using (private.is_org_staff_for_student(id));

-- student_profiles
create policy student_profiles_select on public.student_profiles
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or private.is_org_staff_for_student(user_id)
    or (select private.is_platform_admin())
  );
create policy student_profiles_insert on public.student_profiles
  for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy student_profiles_update on public.student_profiles
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- student_target_companies
create policy student_targets_select on public.student_target_companies
  for select to authenticated
  using (
    student_id = (select auth.uid())
    or private.is_org_staff_for_student(student_id)
    or (select private.is_platform_admin())
  );
create policy student_targets_insert on public.student_target_companies
  for insert to authenticated
  with check (student_id = (select auth.uid()) and (select private.current_account_type()) = 'student');
create policy student_targets_update on public.student_target_companies
  for update to authenticated
  using (student_id = (select auth.uid()))
  with check (student_id = (select auth.uid()));
create policy student_targets_delete on public.student_target_companies
  for delete to authenticated
  using (student_id = (select auth.uid()));

-- student_academics
--   read: the student, staff of the record's org, Plato admins
--   write: student (own independent record, while self-reported),
--          registrar of an APPROVED org (own org's records), Plato admin (independent records)
--   placement officers: read-only
create policy student_academics_select on public.student_academics
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or (organization_id is not null and private.is_org_staff_of(organization_id))
    or (select private.is_platform_admin())
  );
create policy student_academics_insert on public.student_academics
  for insert to authenticated
  with check (
    (organization_id is null and (select private.current_account_type()) = 'student')
    or (organization_id is not null and private.is_org_registrar_of(organization_id) and private.org_is_approved(organization_id))
    or (organization_id is null and (select private.is_platform_admin()))
  );
create policy student_academics_update on public.student_academics
  for update to authenticated
  using (
    (user_id = (select auth.uid()) and organization_id is null and status = 'self_reported')
    or (organization_id is not null and private.is_org_registrar_of(organization_id) and private.org_is_approved(organization_id))
    or (organization_id is null and (select private.is_platform_admin()))
  )
  with check (
    (user_id = (select auth.uid()) and organization_id is null)
    or (organization_id is not null and private.is_org_registrar_of(organization_id) and private.org_is_approved(organization_id))
    or (organization_id is null and (select private.is_platform_admin()))
  );

-- student_affiliations: read-only through the API (writes via functions).
create policy student_affiliations_select on public.student_affiliations
  for select to authenticated
  using (
    student_id = (select auth.uid())
    or private.is_org_staff_of(organization_id)
    or (select private.is_platform_admin())
  );

-- student_join_codes: registrars of the org and admins can see status (never the code).
create policy student_join_codes_select on public.student_join_codes
  for select to authenticated
  using (
    private.is_org_registrar_of(organization_id)
    or (select private.is_platform_admin())
  );

-- join_code_attempts: admins only.
create policy join_code_attempts_select on public.join_code_attempts
  for select to authenticated
  using ((select private.is_platform_admin()));
grant select on public.join_code_attempts to authenticated;

-- verification_documents
create policy verification_documents_select on public.verification_documents
  for select to authenticated
  using (student_id = (select auth.uid()) or (select private.is_platform_admin()));

-- Storage: students upload into their own folder; they and admins can read.
create policy "verification docs: student uploads own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'verification-docs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.current_account_type()) = 'student'
  );
create policy "verification docs: student or admin reads" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'verification-docs'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.is_platform_admin()))
  );
