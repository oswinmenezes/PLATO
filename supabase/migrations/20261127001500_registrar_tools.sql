-- =============================================================================
-- Phase 4: Registrar tools
--   roster import (CSV), join-code generation / regeneration / revocation,
--   record edits with mandatory reason, record history, staff invites and
--   management, affiliation status changes, nightly graduation job.
-- Rules: only registrars of APPROVED orgs write; placement officers read.
-- Plain join codes are generated here and returned ONCE to the caller (to
-- email or hand out); only the SHA-256 hash is stored.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Join codes: 16 characters from a 32-symbol alphabet (no 0/O/1/I) = 80 bits.
-- -----------------------------------------------------------------------------
create function private.generate_join_code()
returns text
language plpgsql volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  b bytea := extensions.gen_random_bytes(16);
  s text := '';
  i integer;
begin
  for i in 0..15 loop
    s := s || substr(alphabet, (get_byte(b, i) % 32) + 1, 1);   -- 256 = 8*32: unbiased
    if i in (3, 7, 11) then s := s || '-'; end if;
  end loop;
  return s;
end;
$$;
revoke all on function private.generate_join_code() from public, anon, authenticated;

-- Issue a fresh code for a record (revoking any active one). Internal.
create function private.issue_join_code(p_record uuid, p_org uuid)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare v_code text;
begin
  update public.student_join_codes set revoked_at = now()
   where academic_record_id = p_record and used_at is null and revoked_at is null;
  v_code := private.generate_join_code();
  insert into public.student_join_codes (academic_record_id, organization_id, code_hash, created_by)
  values (p_record, p_org, private.join_code_hash(v_code), (select auth.uid()));
  return v_code;
end;
$$;
revoke all on function private.issue_join_code(uuid, uuid) from public, anon, authenticated;

create function private.require_registrar(p_org uuid)
returns void
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not (private.is_org_registrar_of(p_org) and private.org_is_approved(p_org)) then
    raise exception 'only a registrar of an approved college can do this' using errcode = '42501';
  end if;
end;
$$;
revoke all on function private.require_registrar(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Roster import. p_rows: [{name, email, usn, department, graduation_date,
-- cgpa, backlogs}]. Matches on (org, usn): creates, updates or leaves alone.
-- Never resets a used code. Changing a verified record needs p_reason.
-- Returns per-row results; new codes are included ONCE for delivery.
-- -----------------------------------------------------------------------------
create function public.import_student_roster(p_org uuid, p_rows jsonb, p_reason text default null)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  r jsonb;
  idx integer := 0;
  results jsonb := '[]'::jsonb;
  v_existing public.student_academics;
  v_id uuid;
  v_code text;
  v_name text; v_email text; v_usn text; v_dept text; v_grad date; v_cgpa numeric; v_backlogs integer;
  v_reason text := nullif(trim(p_reason), '');
  v_changed boolean;
begin
  perform private.require_registrar(p_org);
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 5000 then
    raise exception 'send between 1 and 5000 rows' using errcode = '22023';
  end if;

  for r in select * from jsonb_array_elements(p_rows) loop
    idx := idx + 1;
    begin
      v_name := trim(r ->> 'name');
      v_email := nullif(lower(trim(r ->> 'email')), '');
      v_usn := upper(trim(r ->> 'usn'));
      v_dept := trim(r ->> 'department');
      v_grad := (r ->> 'graduation_date')::date;
      v_cgpa := (r ->> 'cgpa')::numeric;
      v_backlogs := coalesce((r ->> 'backlogs')::integer, 0);
      if coalesce(v_usn, '') = '' then
        raise exception 'USN is required' using errcode = '23514';
      end if;

      select * into v_existing from public.student_academics
       where organization_id = p_org and upper(usn) = v_usn for update;

      if not found then
        insert into public.student_academics (organization_id, legal_name, usn, email, department, graduation_date, cgpa, backlogs, status)
        values (p_org, v_name, v_usn, v_email, v_dept, v_grad, v_cgpa, v_backlogs, 'invited')
        returning id into v_id;
        v_code := private.issue_join_code(v_id, p_org);
        perform public.audit_write('roster.record_created', 'student_academics', v_id::text, null,
          jsonb_build_object('usn', v_usn), null);
        results := results || jsonb_build_object('row', idx, 'usn', v_usn, 'result', 'created', 'record_id', v_id,
          'email', v_email, 'name', v_name, 'code', v_code);
        continue;
      end if;

      v_changed := (v_existing.legal_name, v_existing.email, v_existing.department, v_existing.graduation_date, v_existing.cgpa, v_existing.backlogs)
        is distinct from (v_name, v_email, v_dept, v_grad, v_cgpa, v_backlogs);
      if not v_changed then
        results := results || jsonb_build_object('row', idx, 'usn', v_usn, 'result', 'unchanged', 'record_id', v_existing.id);
        continue;
      end if;
      if v_existing.status = 'verified' and v_reason is null then
        results := results || jsonb_build_object('row', idx, 'usn', v_usn, 'result', 'error', 'record_id', v_existing.id,
          'error', 'This student is already verified. Give a reason for the change to update it.');
        continue;
      end if;

      update public.student_academics
         set legal_name = v_name, email = v_email, department = v_dept, graduation_date = v_grad,
             cgpa = v_cgpa, backlogs = v_backlogs
       where id = v_existing.id;
      perform public.audit_write(
        case when v_existing.status = 'verified' then 'academics.changed_after_verification' else 'roster.record_updated' end,
        'student_academics', v_existing.id::text,
        jsonb_build_object('legal_name', v_existing.legal_name, 'email', v_existing.email, 'department', v_existing.department,
                           'graduation_date', v_existing.graduation_date, 'cgpa', v_existing.cgpa, 'backlogs', v_existing.backlogs),
        jsonb_build_object('legal_name', v_name, 'email', v_email, 'department', v_dept,
                           'graduation_date', v_grad, 'cgpa', v_cgpa, 'backlogs', v_backlogs),
        case when v_existing.status = 'verified' then v_reason end);
      results := results || jsonb_build_object('row', idx, 'usn', v_usn, 'result', 'updated', 'record_id', v_existing.id);
    exception when others then
      results := results || jsonb_build_object('row', idx, 'usn', v_usn, 'result', 'error',
        'error', case sqlstate
          when '23514' then 'Check the values (CGPA 0-10, backlogs 0-100, name and department required).'
          when '22007' then 'Use a valid graduation date (YYYY-MM-DD).'
          when '22008' then 'Use a valid graduation date (YYYY-MM-DD).'
          when '22P02' then 'CGPA and backlogs must be numbers.'
          when '23502' then 'Name, department, graduation date and CGPA are required.'
          else 'This row could not be saved.' end);
    end;
  end loop;

  perform public.audit_write('roster.imported', 'organization', p_org::text, null,
    jsonb_build_object('rows', idx), v_reason);
  return jsonb_build_object('results', results);
end;
$$;

-- New code for one record (old one dies immediately). Returns the code ONCE.
create function public.regenerate_join_code(p_record uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  a public.student_academics;
  v_code text;
begin
  select * into a from public.student_academics where id = p_record;
  if not found or a.organization_id is null then
    raise exception 'record not found' using errcode = '42501';
  end if;
  perform private.require_registrar(a.organization_id);
  if a.user_id is not null then
    return jsonb_build_object('ok', false, 'message', 'This student has already joined.');
  end if;
  v_code := private.issue_join_code(a.id, a.organization_id);
  perform public.audit_write('join_code.regenerated', 'student_academics', a.id::text, null, null, null);
  return jsonb_build_object('ok', true, 'code', v_code, 'email', a.email, 'name', a.legal_name, 'usn', a.usn);
end;
$$;

create function public.revoke_join_code(p_record uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare a public.student_academics;
begin
  select * into a from public.student_academics where id = p_record;
  if not found or a.organization_id is null then
    raise exception 'record not found' using errcode = '42501';
  end if;
  perform private.require_registrar(a.organization_id);
  update public.student_join_codes set revoked_at = now()
   where academic_record_id = a.id and used_at is null and revoked_at is null;
  perform public.audit_write('join_code.revoked', 'student_academics', a.id::text, null, null, null);
  return jsonb_build_object('ok', true, 'message', 'Code revoked.');
end;
$$;

-- Single-record edit. SECURITY INVOKER on purpose: RLS and the academics guard
-- apply, and the guard demands the reason for verified records.
create function public.update_student_record(
  p_record uuid, p_legal_name text, p_email text, p_department text,
  p_graduation_date date, p_cgpa numeric, p_backlogs integer, p_reason text default null)
returns jsonb
language plpgsql
set search_path = ''
as $$
begin
  perform set_config('plato.change_reason', coalesce(p_reason, ''), true);
  update public.student_academics
     set legal_name = trim(p_legal_name), email = nullif(lower(trim(p_email)), ''), department = trim(p_department),
         graduation_date = p_graduation_date, cgpa = p_cgpa, backlogs = p_backlogs
   where id = p_record;
  perform set_config('plato.change_reason', '', true);
  if not found then
    return jsonb_build_object('ok', false, 'message', 'Record not found or not editable.');
  end if;
  return jsonb_build_object('ok', true, 'message', 'Saved.');
end;
$$;

-- Change history of a record, for staff of its college.
create function public.student_record_history(p_record uuid)
returns table (action text, actor_type text, before jsonb, after jsonb, reason text, created_at timestamptz)
language plpgsql stable security definer
set search_path = ''
as $$
declare v_org uuid;
begin
  select organization_id into v_org from public.student_academics where id = p_record;
  if v_org is null or not (private.is_org_staff_of(v_org) or private.is_platform_admin()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select l.action, l.actor_type, l.before, l.after, l.reason, l.created_at
    from public.audit_log l
    where l.entity_type = 'student_academics' and l.entity_id = p_record::text
    order by l.created_at desc;
end;
$$;

-- -----------------------------------------------------------------------------
-- Affiliation status: registrar can mark graduated / ended (with reason).
-- -----------------------------------------------------------------------------
create function public.set_affiliation_status(p_affiliation uuid, p_status public.affiliation_status, p_reason text default null)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare a public.student_affiliations;
begin
  select * into a from public.student_affiliations where id = p_affiliation for update;
  if not found then
    raise exception 'not found' using errcode = '42501';
  end if;
  perform private.require_registrar(a.organization_id);
  if a.status <> 'active' or p_status = 'active' then
    return jsonb_build_object('ok', false, 'message', 'Only active students can be marked graduated or ended.');
  end if;
  if p_status = 'ended' and coalesce(trim(p_reason), '') = '' then
    return jsonb_build_object('ok', false, 'message', 'Give a reason (e.g. left or transferred).');
  end if;
  update public.student_affiliations
     set status = p_status,
         graduated_at = case when p_status = 'graduated' then now() end,
         ended_at = case when p_status = 'ended' then now() end,
         ended_reason = case when p_status = 'ended' then trim(p_reason) end
   where id = a.id;
  perform public.audit_write('affiliation.' || p_status::text, 'student_affiliation', a.id::text,
    jsonb_build_object('status', a.status), jsonb_build_object('status', p_status), nullif(trim(p_reason), ''));
  return jsonb_build_object('ok', true, 'message', 'Updated.');
end;
$$;

-- Nightly: active students whose graduation date has passed become graduated.
-- Graduation never unverifies academics.
create function private.graduate_students()
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare r record; n integer := 0;
begin
  for r in
    select af.id
    from public.student_affiliations af
    join public.student_academics a on a.user_id = af.student_id and a.organization_id = af.organization_id
    where af.status = 'active' and a.graduation_date < (now() at time zone 'Asia/Kolkata')::date
  loop
    update public.student_affiliations set status = 'graduated', graduated_at = now() where id = r.id;
    perform public.audit_write('affiliation.graduated', 'student_affiliation', r.id::text,
      jsonb_build_object('status', 'active'), jsonb_build_object('status', 'graduated'), 'Graduation date passed (nightly job)');
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke all on function private.graduate_students() from public, anon, authenticated;
select cron.schedule('plato-graduation', '30 19 * * *', 'select private.graduate_students()');  -- 01:00 IST

-- -----------------------------------------------------------------------------
-- Staff invites
-- -----------------------------------------------------------------------------
create table public.org_invites (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  email           text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role            public.org_role not null,
  token_hash      text not null unique,
  invited_by      uuid references public.profiles (id) on delete set null,
  expires_at      timestamptz not null default now() + interval '7 days',
  accepted_at     timestamptz,
  accepted_by     uuid references public.profiles (id) on delete set null,
  revoked_at      timestamptz,
  created_at      timestamptz not null default now()
);
create index org_invites_org_idx on public.org_invites (organization_id, created_at desc);
create index org_invites_invited_by_idx on public.org_invites (invited_by);
create index org_invites_accepted_by_idx on public.org_invites (accepted_by);
alter table public.org_invites enable row level security;

create function public.create_org_invite(p_org uuid, p_email text, p_role public.org_role)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(p_email));
  v_token text := encode(extensions.gen_random_bytes(24), 'hex');
  v_existing uuid;
begin
  perform private.require_registrar(p_org);
  if v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    return jsonb_build_object('ok', false, 'message', 'Enter a valid email address.');
  end if;
  -- Revoke earlier open invites to the same address for this college.
  update public.org_invites set revoked_at = now()
   where organization_id = p_org and email = v_email and accepted_at is null and revoked_at is null;
  insert into public.org_invites (organization_id, email, role, token_hash, invited_by)
  values (p_org, v_email, p_role, encode(extensions.digest(v_token, 'sha256'), 'hex'), (select auth.uid()));

  -- If that person already has a PLATO account, tell them in-app too.
  select id into v_existing from auth.users where lower(email) = v_email;
  if v_existing is not null then
    perform private.notify(v_existing, 'invites', 'You are invited to join ' ||
      (select name from public.organizations where id = p_org),
      'Open the invite link from your email (or ask the registrar for it) to accept.', null,
      'org-invite-' || p_org || '-' || extract(epoch from now())::bigint);
  end if;
  perform public.audit_write('org_invite.created', 'organization', p_org::text, null,
    jsonb_build_object('email', v_email, 'role', p_role), null);
  return jsonb_build_object('ok', true, 'token', v_token);
end;
$$;

create function public.accept_org_invite(p_token text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_email text := lower((select auth.jwt()) ->> 'email');
  inv public.org_invites;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  select * into inv from public.org_invites
   where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')
     and accepted_at is null and revoked_at is null and expires_at > now()
   for update;
  if not found then
    return jsonb_build_object('ok', false, 'message', 'This invite is invalid or has expired. Ask the registrar for a new one.');
  end if;
  if inv.email <> v_email then
    return jsonb_build_object('ok', false, 'message', 'This invite was sent to a different email address. Sign in with that address.');
  end if;
  if (select account_type from public.profiles where id = v_uid) <> 'org_staff' then
    return jsonb_build_object('ok', false, 'message', 'Only college staff accounts can accept this invite.');
  end if;
  if exists (select 1 from public.org_members where user_id = v_uid) then
    return jsonb_build_object('ok', false, 'message', 'Your account already belongs to a college.');
  end if;
  if not private.org_is_approved(inv.organization_id) then
    return jsonb_build_object('ok', false, 'message', 'This college is not verified.');
  end if;

  insert into public.org_members (user_id, organization_id, role, added_by)
  values (v_uid, inv.organization_id, inv.role, inv.invited_by);
  update public.org_invites set accepted_at = now(), accepted_by = v_uid where id = inv.id;
  perform public.audit_write('org_invite.accepted', 'organization', inv.organization_id::text, null,
    jsonb_build_object('role', inv.role), null);
  return jsonb_build_object('ok', true, 'message', 'Welcome aboard.');
end;
$$;

create function public.revoke_org_invite(p_invite uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare inv public.org_invites;
begin
  select * into inv from public.org_invites where id = p_invite;
  if not found then
    raise exception 'not found' using errcode = '42501';
  end if;
  perform private.require_registrar(inv.organization_id);
  update public.org_invites set revoked_at = now() where id = inv.id and accepted_at is null;
  return jsonb_build_object('ok', true, 'message', 'Invite revoked.');
end;
$$;

-- A college must always keep at least one registrar (account deletion aside).
create function public.org_members_keep_registrar()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare v_org uuid := coalesce(old.organization_id, new.organization_id);
begin
  if old.role = 'registrar'
     and (tg_op = 'DELETE' or new.role <> 'registrar')
     and exists (select 1 from public.profiles where id = old.user_id)        -- not an account deletion
     and exists (select 1 from public.organizations where id = v_org)         -- not a college deletion
     and not exists (select 1 from public.org_members
                     where organization_id = v_org and role = 'registrar' and user_id <> old.user_id) then
    raise exception 'a college needs at least one registrar' using errcode = '23514';
  end if;
  return coalesce(new, old);
end;
$$;
create trigger org_members_keep_registrar before update of role or delete on public.org_members
  for each row execute function public.org_members_keep_registrar();

-- Staff need to see each other's names.
create function private.is_fellow_org_staff(p_user uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.org_members me join public.org_members them on them.organization_id = me.organization_id
    where me.user_id = (select auth.uid()) and them.user_id = p_user
  );
$$;
revoke all on function private.is_fellow_org_staff(uuid) from public, anon;
grant execute on function private.is_fellow_org_staff(uuid) to authenticated;
create policy profiles_select_fellow_staff on public.profiles
  for select to authenticated using (private.is_fellow_org_staff(id));

-- -----------------------------------------------------------------------------
-- Grants and policies
-- -----------------------------------------------------------------------------
revoke all on public.org_invites from anon, authenticated;
grant select on public.org_invites to authenticated;
create policy org_invites_select on public.org_invites
  for select to authenticated
  using (private.is_org_registrar_of(organization_id) or (select private.is_platform_admin()));

revoke execute on function public.import_student_roster(uuid, jsonb, text) from public, anon;
revoke execute on function public.regenerate_join_code(uuid) from public, anon;
revoke execute on function public.revoke_join_code(uuid) from public, anon;
revoke execute on function public.update_student_record(uuid, text, text, text, date, numeric, integer, text) from public, anon;
revoke execute on function public.student_record_history(uuid) from public, anon;
revoke execute on function public.set_affiliation_status(uuid, public.affiliation_status, text) from public, anon;
revoke execute on function public.create_org_invite(uuid, text, public.org_role) from public, anon;
revoke execute on function public.accept_org_invite(text) from public, anon;
revoke execute on function public.revoke_org_invite(uuid) from public, anon;
revoke execute on function public.org_members_keep_registrar() from public, anon, authenticated;
grant execute on function public.import_student_roster(uuid, jsonb, text) to authenticated;
grant execute on function public.regenerate_join_code(uuid) to authenticated;
grant execute on function public.revoke_join_code(uuid) to authenticated;
grant execute on function public.update_student_record(uuid, text, text, text, date, numeric, integer, text) to authenticated;
grant execute on function public.student_record_history(uuid) to authenticated;
grant execute on function public.set_affiliation_status(uuid, public.affiliation_status, text) to authenticated;
grant execute on function public.create_org_invite(uuid, text, public.org_role) to authenticated;
grant execute on function public.accept_org_invite(text) to authenticated;
grant execute on function public.revoke_org_invite(uuid) to authenticated;
