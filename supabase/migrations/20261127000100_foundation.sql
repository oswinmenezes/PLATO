-- =============================================================================
-- Phase 1: Foundation
-- Enums, profiles (+ signup trigger), organizations, companies, org_members,
-- company_members, audit_log, RLS helper functions, RLS on every table.
--
-- Security model (PLAN.md section 1 and 3):
--   * The database is the security boundary. Every table has RLS.
--   * Account type comes from signup metadata but can never be platform_admin.
--     Platform admins are promoted manually (SQL as postgres), never via the API.
--   * Platform admin rights require MFA (JWT aal = aal2).
--   * Org/company writes (adding staff etc.) require status = 'approved'.
--   * audit_log is append-only.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Enums
-- -----------------------------------------------------------------------------
create type public.account_type as enum ('student', 'org_staff', 'company_staff', 'platform_admin');
create type public.approval_status as enum ('pending', 'approved', 'rejected', 'suspended');
create type public.org_role as enum ('registrar', 'placement_officer');
create type public.company_role as enum ('admin', 'recruiter');

-- -----------------------------------------------------------------------------
-- Shared trigger: updated_at
-- -----------------------------------------------------------------------------
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- profiles
-- -----------------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  account_type public.account_type not null default 'student',
  display_name text check (char_length(display_name) <= 80),
  avatar_url   text check (char_length(avatar_url) <= 2048),
  timezone     text not null default 'Asia/Kolkata',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
comment on table public.profiles is 'One row per auth user. account_type is the primary experience; memberships carry permissions.';

alter table public.profiles enable row level security;

-- -----------------------------------------------------------------------------
-- organizations / companies
-- -----------------------------------------------------------------------------
create table public.organizations (
  id                   uuid primary key default gen_random_uuid(),
  name                 text not null check (char_length(trim(name)) between 2 and 200),
  official_email       text not null check (official_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  registration_details jsonb not null default '{}'::jsonb,
  contact_person       jsonb not null default '{}'::jsonb,
  status               public.approval_status not null default 'pending',
  rejection_reason     text check (char_length(rejection_reason) <= 2000),
  created_by           uuid references public.profiles (id) on delete set null,
  verified_by          uuid references public.profiles (id) on delete set null,
  verified_at          timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
comment on column public.organizations.rejection_reason is 'Reason for the latest rejected/suspended decision.';
comment on column public.organizations.verified_by is 'Plato admin who made the latest status decision.';
create index organizations_status_idx on public.organizations (status);
create index organizations_created_by_idx on public.organizations (created_by);
create index organizations_verified_by_idx on public.organizations (verified_by);

alter table public.organizations enable row level security;

create table public.companies (
  id                   uuid primary key default gen_random_uuid(),
  name                 text not null check (char_length(trim(name)) between 2 and 200),
  official_email       text not null check (official_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  website              text check (char_length(website) <= 2048),
  email_domain         text check (email_domain ~ '^[a-z0-9.-]+\.[a-z]{2,}$'),
  registration_details jsonb not null default '{}'::jsonb,
  contact_person       jsonb not null default '{}'::jsonb,
  status               public.approval_status not null default 'pending',
  rejection_reason     text check (char_length(rejection_reason) <= 2000),
  created_by           uuid references public.profiles (id) on delete set null,
  verified_by          uuid references public.profiles (id) on delete set null,
  verified_at          timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index companies_status_idx on public.companies (status);
create index companies_created_by_idx on public.companies (created_by);
create index companies_verified_by_idx on public.companies (verified_by);

alter table public.companies enable row level security;

-- -----------------------------------------------------------------------------
-- org_members / company_members
-- -----------------------------------------------------------------------------
create table public.org_members (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null unique references public.profiles (id) on delete cascade, -- one org per staff account
  organization_id uuid not null references public.organizations (id) on delete cascade,
  role            public.org_role not null,
  added_by        uuid references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now()
);
create index org_members_org_idx on public.org_members (organization_id);
create index org_members_added_by_idx on public.org_members (added_by);

alter table public.org_members enable row level security;

create table public.company_members (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null unique references public.profiles (id) on delete cascade, -- one company per account
  company_id uuid not null references public.companies (id) on delete cascade,
  role       public.company_role not null,
  added_by   uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index company_members_company_idx on public.company_members (company_id);
create index company_members_added_by_idx on public.company_members (added_by);

alter table public.company_members enable row level security;

-- -----------------------------------------------------------------------------
-- audit_log (append-only)
-- -----------------------------------------------------------------------------
create table public.audit_log (
  id          bigint generated always as identity primary key,
  actor_id    uuid references public.profiles (id) on delete set null,
  actor_type  text not null check (actor_type in ('student', 'org_staff', 'company_staff', 'platform_admin', 'system')),
  action      text not null,
  entity_type text not null,
  entity_id   text,
  before      jsonb,
  after       jsonb,
  reason      text,
  ip          inet,
  created_at  timestamptz not null default now()
);
create index audit_log_entity_idx on public.audit_log (entity_type, entity_id, created_at desc);
create index audit_log_actor_idx on public.audit_log (actor_id, created_at desc);

alter table public.audit_log enable row level security;

-- Append-only. The single allowed update is the FK action that nulls actor_id
-- when an account is deleted (anonymization, DPDP).
create function public.audit_log_append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE'
     and new.actor_id is null
     and (to_jsonb(new) - 'actor_id') = (to_jsonb(old) - 'actor_id') then
    return new;
  end if;
  raise exception 'audit_log is append-only' using errcode = '42501';
end;
$$;

create trigger audit_log_no_update
  before update or delete on public.audit_log
  for each row execute function public.audit_log_append_only();
create trigger audit_log_no_truncate
  before truncate on public.audit_log
  for each statement execute function public.audit_log_append_only();

-- -----------------------------------------------------------------------------
-- RLS helper functions
-- SECURITY DEFINER so they can read membership tables without recursing into
-- RLS. They only ever answer questions about the calling user (auth.uid()).
-- -----------------------------------------------------------------------------
create function public.current_account_type()
returns public.account_type
language sql stable security definer
set search_path = ''
as $$
  select account_type from public.profiles where id = (select auth.uid());
$$;

-- Platform admin rights need the account type AND a completed MFA (aal2).
create function public.is_platform_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and account_type = 'platform_admin'
  ) and coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2';
$$;

create function public.is_org_staff_of(org_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.org_members
    where user_id = (select auth.uid()) and organization_id = org_id
  );
$$;

create function public.is_org_registrar_of(org_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.org_members
    where user_id = (select auth.uid()) and organization_id = org_id and role = 'registrar'
  );
$$;

create function public.is_company_staff_of(company_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.company_members m
    where m.user_id = (select auth.uid()) and m.company_id = is_company_staff_of.company_id
  );
$$;

create function public.is_company_admin_of(company_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.company_members m
    where m.user_id = (select auth.uid()) and m.company_id = is_company_admin_of.company_id and m.role = 'admin'
  );
$$;

create function public.org_is_approved(org_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.organizations where id = org_id and status = 'approved');
$$;

create function public.company_is_approved(company_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.companies c where c.id = company_is_approved.company_id and c.status = 'approved');
$$;

-- has_consent(student_id, grantee, scope) is added with student_consents in Phase 3.

-- -----------------------------------------------------------------------------
-- Audit writer (internal only: not callable through the API)
-- -----------------------------------------------------------------------------
create function public.request_ip()
returns inet
language plpgsql stable
set search_path = ''
as $$
declare
  raw text;
begin
  raw := split_part(
    coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1);
  return nullif(trim(raw), '')::inet;
exception when others then
  return null;
end;
$$;

create function public.audit_write(
  p_action      text,
  p_entity_type text,
  p_entity_id   text,
  p_before      jsonb default null,
  p_after       jsonb default null,
  p_reason      text default null
)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
begin
  insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id, before, after, reason, ip)
  values (
    v_actor,
    coalesce((select account_type::text from public.profiles where id = v_actor), 'system'),
    p_action, p_entity_type, p_entity_id, p_before, p_after, p_reason, public.request_ip()
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Signup trigger: create the profile. Never grants platform_admin.
-- -----------------------------------------------------------------------------
create function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  meta      jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  requested text  := meta ->> 'account_type';
  v_type    public.account_type;
  v_tz      text  := meta ->> 'timezone';
  v_name    text;
begin
  -- Only self-service types are accepted. Anything else (including
  -- 'platform_admin' or garbage) falls back to student.
  v_type := case
    when requested in ('student', 'org_staff', 'company_staff') then requested::public.account_type
    else 'student'
  end;

  if v_tz is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = v_tz) then
    v_tz := 'Asia/Kolkata';
  end if;

  v_name := nullif(trim(coalesce(meta ->> 'display_name', meta ->> 'full_name', meta ->> 'name')), '');
  if v_name is null then
    v_name := nullif(split_part(coalesce(new.email, ''), '@', 1), '');
  end if;

  insert into public.profiles (id, account_type, display_name, avatar_url, timezone)
  values (new.id, v_type, left(v_name, 80), left(meta ->> 'avatar_url', 2048), v_tz);

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- profiles guards
-- -----------------------------------------------------------------------------
create function public.profiles_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'invalid timezone' using errcode = '22023';
  end if;

  if tg_op = 'UPDATE' and new.account_type is distinct from old.account_type then
    -- Only a direct database session (postgres) may change account types,
    -- e.g. promoting a Plato admin by hand. Never the API roles.
    if current_user in ('anon', 'authenticated', 'service_role') then
      raise exception 'account_type cannot be changed' using errcode = '42501';
    end if;
    perform public.audit_write(
      'profile.account_type_changed', 'profile', new.id::text,
      jsonb_build_object('account_type', old.account_type),
      jsonb_build_object('account_type', new.account_type), null);
  end if;
  return new;
end;
$$;

create trigger profiles_guard
  before insert or update on public.profiles
  for each row execute function public.profiles_guard();
create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- organizations / companies: request + verification rules (shared function)
--   * Insert: forced to pending, created_by = caller.
--   * Non-admins can never change status/decision fields. Editing a rejected
--     request resubmits it (back to pending).
--   * Admin decisions stamp verified_by/at and are audit-logged. Rejecting or
--     suspending requires a reason.
-- -----------------------------------------------------------------------------
create function public.approval_entity_guard()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_entity text := case tg_table_name when 'organizations' then 'organization' else 'company' end;
  v_admin  boolean := public.is_platform_admin();
begin
  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.rejection_reason := null;
    new.verified_by := null;
    new.verified_at := null;
    new.created_by := coalesce((select auth.uid()), new.created_by);
    return new;
  end if;

  -- UPDATE
  if new.created_by is distinct from old.created_by then
    raise exception 'created_by cannot be changed' using errcode = '42501';
  end if;

  if not v_admin then
    if new.status is distinct from old.status
       or new.rejection_reason is distinct from old.rejection_reason
       or new.verified_by is distinct from old.verified_by
       or new.verified_at is distinct from old.verified_at then
      raise exception 'only a Plato admin can change verification status' using errcode = '42501';
    end if;

    if old.status = 'rejected' then
      -- Resubmission after rejection.
      new.status := 'pending';
      perform public.audit_write(v_entity || '.resubmitted', v_entity, new.id::text,
        jsonb_build_object('status', old.status), jsonb_build_object('status', new.status), null);
    end if;
    return new;
  end if;

  -- Platform admin
  if new.status is distinct from old.status then
    if new.status in ('rejected', 'suspended') and coalesce(trim(new.rejection_reason), '') = '' then
      raise exception 'a reason is required to reject or suspend' using errcode = '23514';
    end if;
    if new.status = 'approved' then
      new.rejection_reason := null;
    end if;
    new.verified_by := (select auth.uid());
    new.verified_at := now();
    perform public.audit_write(v_entity || '.status_changed', v_entity, new.id::text,
      jsonb_build_object('status', old.status),
      jsonb_build_object('status', new.status),
      new.rejection_reason);
  end if;
  return new;
end;
$$;

-- The creator becomes the first registrar / company admin. This runs as the
-- table owner, which is the only way to add staff while the request is pending.
create function public.approval_entity_add_creator()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.created_by is null then
    return new;
  end if;
  if tg_table_name = 'organizations' then
    insert into public.org_members (user_id, organization_id, role, added_by)
    values (new.created_by, new.id, 'registrar', new.created_by);
    perform public.audit_write('organization.requested', 'organization', new.id::text, null,
      jsonb_build_object('name', new.name, 'official_email', new.official_email), null);
  else
    insert into public.company_members (user_id, company_id, role, added_by)
    values (new.created_by, new.id, 'admin', new.created_by);
    perform public.audit_write('company.requested', 'company', new.id::text, null,
      jsonb_build_object('name', new.name, 'official_email', new.official_email), null);
  end if;
  return new;
end;
$$;

create trigger organizations_guard
  before insert or update on public.organizations
  for each row execute function public.approval_entity_guard();
create trigger organizations_add_creator
  after insert on public.organizations
  for each row execute function public.approval_entity_add_creator();
create trigger organizations_updated_at
  before update on public.organizations
  for each row execute function public.set_updated_at();

create trigger companies_guard
  before insert or update on public.companies
  for each row execute function public.approval_entity_guard();
create trigger companies_add_creator
  after insert on public.companies
  for each row execute function public.approval_entity_add_creator();
create trigger companies_updated_at
  before update on public.companies
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Membership guards: member must have the matching account type; every
-- change is audit-logged.
-- -----------------------------------------------------------------------------
create function public.membership_guard()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_is_org   boolean := tg_table_name = 'org_members';
  v_expected public.account_type := case when tg_table_name = 'org_members' then 'org_staff' else 'company_staff' end;
  v_entity   text := case when tg_table_name = 'org_members' then 'org_member' else 'company_member' end;
  v_row      jsonb;
begin
  if tg_op = 'DELETE' then
    v_row := to_jsonb(old);
    perform public.audit_write(v_entity || '.removed', v_entity, old.id::text, v_row, null, null);
    return old;
  end if;

  if new.user_id is distinct from coalesce(old.user_id, new.user_id) then
    raise exception 'user_id cannot be changed' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and v_is_org and (to_jsonb(new) ->> 'organization_id') is distinct from (to_jsonb(old) ->> 'organization_id') then
    raise exception 'organization_id cannot be changed' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and not v_is_org and (to_jsonb(new) ->> 'company_id') is distinct from (to_jsonb(old) ->> 'company_id') then
    raise exception 'company_id cannot be changed' using errcode = '42501';
  end if;

  if tg_op = 'INSERT' then
    if (select account_type from public.profiles where id = new.user_id) is distinct from v_expected then
      raise exception 'user must have account type %', v_expected using errcode = '23514';
    end if;
    new.added_by := coalesce((select auth.uid()), new.added_by);
  end if;

  v_row := to_jsonb(new);
  perform public.audit_write(
    v_entity || case tg_op when 'INSERT' then '.added' else '.role_changed' end,
    v_entity, new.id::text,
    case when tg_op = 'UPDATE' then to_jsonb(old) end, v_row, null);
  return new;
end;
$$;

create trigger org_members_guard
  before insert or update or delete on public.org_members
  for each row execute function public.membership_guard();
create trigger company_members_guard
  before insert or update or delete on public.company_members
  for each row execute function public.membership_guard();

-- -----------------------------------------------------------------------------
-- Grants. Default Supabase grants are too broad; start from nothing.
-- -----------------------------------------------------------------------------
revoke all on public.profiles, public.organizations, public.companies,
              public.org_members, public.company_members, public.audit_log
  from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (display_name, avatar_url, timezone) on public.profiles to authenticated;

grant select, insert, update on public.organizations to authenticated;
grant select, insert, update on public.companies to authenticated;

grant select, insert, update, delete on public.org_members to authenticated;
grant select, insert, update, delete on public.company_members to authenticated;

grant select on public.audit_log to authenticated;

-- Internal functions: not callable through the API.
revoke execute on function public.audit_write(text, text, text, jsonb, jsonb, text) from public, anon, authenticated;
revoke execute on function public.request_ip() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.profiles_guard() from public, anon, authenticated;
revoke execute on function public.approval_entity_guard() from public, anon, authenticated;
revoke execute on function public.approval_entity_add_creator() from public, anon, authenticated;
revoke execute on function public.membership_guard() from public, anon, authenticated;
revoke execute on function public.audit_log_append_only() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;

-- RLS helpers: used inside policies, so signed-in users need execute.
revoke execute on function public.current_account_type() from public, anon;
revoke execute on function public.is_platform_admin() from public, anon;
revoke execute on function public.is_org_staff_of(uuid) from public, anon;
revoke execute on function public.is_org_registrar_of(uuid) from public, anon;
revoke execute on function public.is_company_staff_of(uuid) from public, anon;
revoke execute on function public.is_company_admin_of(uuid) from public, anon;
revoke execute on function public.org_is_approved(uuid) from public, anon;
revoke execute on function public.company_is_approved(uuid) from public, anon;
grant execute on function public.current_account_type() to authenticated;
grant execute on function public.is_platform_admin() to authenticated;
grant execute on function public.is_org_staff_of(uuid) to authenticated;
grant execute on function public.is_org_registrar_of(uuid) to authenticated;
grant execute on function public.is_company_staff_of(uuid) to authenticated;
grant execute on function public.is_company_admin_of(uuid) to authenticated;
grant execute on function public.org_is_approved(uuid) to authenticated;
grant execute on function public.company_is_approved(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Policies
-- -----------------------------------------------------------------------------

-- profiles: own row; Plato admins read all. Updates limited to safe columns by grants.
create policy profiles_select on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_platform_admin()));

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- organizations
create policy organizations_select on public.organizations
  for select to authenticated
  using (
    created_by = (select auth.uid())
    or public.is_org_staff_of(id)
    or (select public.is_platform_admin())
  );

create policy organizations_insert on public.organizations
  for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and (select public.current_account_type()) = 'org_staff'
    and not exists (select 1 from public.org_members m where m.user_id = (select auth.uid()))
  );

-- Registrars edit their request only while pending/rejected; admins always.
create policy organizations_update on public.organizations
  for update to authenticated
  using (
    (select public.is_platform_admin())
    or (public.is_org_registrar_of(id) and status in ('pending', 'rejected'))
  )
  with check (
    (select public.is_platform_admin())
    or public.is_org_registrar_of(id)
  );

-- companies
create policy companies_select on public.companies
  for select to authenticated
  using (
    created_by = (select auth.uid())
    or public.is_company_staff_of(id)
    or (select public.is_platform_admin())
  );

create policy companies_insert on public.companies
  for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and (select public.current_account_type()) = 'company_staff'
    and not exists (select 1 from public.company_members m where m.user_id = (select auth.uid()))
  );

create policy companies_update on public.companies
  for update to authenticated
  using (
    (select public.is_platform_admin())
    or (public.is_company_admin_of(id) and status in ('pending', 'rejected'))
  )
  with check (
    (select public.is_platform_admin())
    or public.is_company_admin_of(id)
  );

-- org_members: staff see their org's staff. Only a registrar of an APPROVED
-- org (or a Plato admin) can add, change or remove staff.
create policy org_members_select on public.org_members
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_org_staff_of(organization_id)
    or (select public.is_platform_admin())
  );

create policy org_members_insert on public.org_members
  for insert to authenticated
  with check (
    (select public.is_platform_admin())
    or (public.is_org_registrar_of(organization_id) and public.org_is_approved(organization_id))
  );

create policy org_members_update on public.org_members
  for update to authenticated
  using (
    (select public.is_platform_admin())
    or (public.is_org_registrar_of(organization_id) and public.org_is_approved(organization_id))
  )
  with check (
    (select public.is_platform_admin())
    or (public.is_org_registrar_of(organization_id) and public.org_is_approved(organization_id))
  );

create policy org_members_delete on public.org_members
  for delete to authenticated
  using (
    (select public.is_platform_admin())
    or (public.is_org_registrar_of(organization_id) and public.org_is_approved(organization_id))
  );

-- company_members: same shape, company admin of an APPROVED company.
create policy company_members_select on public.company_members
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_company_staff_of(company_id)
    or (select public.is_platform_admin())
  );

create policy company_members_insert on public.company_members
  for insert to authenticated
  with check (
    (select public.is_platform_admin())
    or (public.is_company_admin_of(company_id) and public.company_is_approved(company_id))
  );

create policy company_members_update on public.company_members
  for update to authenticated
  using (
    (select public.is_platform_admin())
    or (public.is_company_admin_of(company_id) and public.company_is_approved(company_id))
  )
  with check (
    (select public.is_platform_admin())
    or (public.is_company_admin_of(company_id) and public.company_is_approved(company_id))
  );

create policy company_members_delete on public.company_members
  for delete to authenticated
  using (
    (select public.is_platform_admin())
    or (public.is_company_admin_of(company_id) and public.company_is_approved(company_id))
  );

-- audit_log: Plato admins read. Nobody writes through the API.
create policy audit_log_select on public.audit_log
  for select to authenticated
  using ((select public.is_platform_admin()));
