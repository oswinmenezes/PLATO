-- Phase 4 tests: roster import, join codes, record edits, history, invites,
-- staff rules, graduation. One transaction, rolled back.
-- Success prints 'ALL REGISTRAR TESTS PASSED'.

begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.email, u.meta::jsonb, '{}', now(), now()
from (values
  ('00000000-0000-4000-a000-000000000c01', 'r-rg@plato.test',   '{"account_type":"org_staff"}'),
  ('00000000-0000-4000-a000-000000000c02', 'r-po@plato.test',   '{"account_type":"org_staff"}'),
  ('00000000-0000-4000-a000-000000000c03', 'r-new@plato.test',  '{"account_type":"org_staff"}'),
  ('00000000-0000-4000-a000-000000000c04', 'r-st@plato.test',   '{"account_type":"student"}'),
  ('00000000-0000-4000-a000-000000000c05', 'r-ad@plato.test',   '{}'),
  ('00000000-0000-4000-a000-000000000c06', 'r-other@plato.test','{"account_type":"org_staff"}')
) as u(id, email, meta);
update public.profiles set account_type = 'platform_admin' where id = '00000000-0000-4000-a000-000000000c05';

insert into public.organizations (id, name, official_email, created_by) values
  ('00000000-0000-4000-b000-000000000c01', 'Roster College', 'r@college.test', '00000000-0000-4000-a000-000000000c01'),
  ('00000000-0000-4000-b000-000000000c02', 'Other College', 'o@college.test', '00000000-0000-4000-a000-000000000c06');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000c05","role":"authenticated","aal":"aal2"}', true);
update public.organizations set status = 'approved' where id = '00000000-0000-4000-b000-000000000c01';
select set_config('request.jwt.claims', '', true);
insert into public.org_members (user_id, organization_id, role)
values ('00000000-0000-4000-a000-000000000c02', '00000000-0000-4000-b000-000000000c01', 'placement_officer');

-- 1. Code format ------------------------------------------------------------------------
do $$
declare c text;
begin
  c := private.generate_join_code();
  if c !~ '^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$' then
    raise exception 'FAIL 1a: bad code format %', c;
  end if;
  if private.generate_join_code() = c then raise exception 'FAIL 1b: codes repeat'; end if;
end $$;

set local role authenticated;

-- 2. Import ------------------------------------------------------------------------------
create temp table t_codes (usn text, code text) on commit drop;
grant all on t_codes to authenticated;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000c01","role":"authenticated"}', true);
do $$
declare res jsonb;
begin
  res := public.import_student_roster('00000000-0000-4000-b000-000000000c01', '[
    {"name":"Anu","email":"anu@x.test","usn":"1rc21cs001","department":"CSE","graduation_date":"2027-06-30","cgpa":"8.4","backlogs":"0"},
    {"name":"Bala","email":"","usn":"1RC21CS002","department":"CSE","graduation_date":"2020-06-30","cgpa":7.1,"backlogs":1},
    {"name":"Bad","email":"bad@x.test","usn":"1RC21CS003","department":"CSE","graduation_date":"2027-06-30","cgpa":15,"backlogs":0},
    {"name":"NoUsn","usn":"","department":"CSE","graduation_date":"2027-06-30","cgpa":8,"backlogs":0}
  ]');
  if (select count(*) from jsonb_array_elements(res->'results') x where x->>'result' = 'created') <> 2
     or (select count(*) from jsonb_array_elements(res->'results') x where x->>'result' = 'error') <> 2 then
    raise exception 'FAIL 2a: wrong import results: %', res;
  end if;
  insert into t_codes select x->>'usn', x->>'code' from jsonb_array_elements(res->'results') x where x->>'result' = 'created';
  if exists (select 1 from public.student_join_codes c join t_codes t on c.code_hash = t.code) then
    raise exception 'FAIL 2b: plain code stored';
  end if;
  if (select usn from public.student_academics where legal_name = 'Anu') <> '1RC21CS001' then
    raise exception 'FAIL 2c: USN not normalized';
  end if;
  -- Re-upload: unchanged + updated, never duplicated.
  res := public.import_student_roster('00000000-0000-4000-b000-000000000c01', '[
    {"name":"Anu","email":"anu@x.test","usn":"1RC21CS001","department":"CSE","graduation_date":"2027-06-30","cgpa":8.4,"backlogs":0},
    {"name":"Bala R","email":"","usn":"1rc21cs002","department":"CSE","graduation_date":"2020-06-30","cgpa":7.1,"backlogs":1}
  ]');
  if (res->'results'->0->>'result') <> 'unchanged' or (res->'results'->1->>'result') <> 'updated' then
    raise exception 'FAIL 2d: re-upload results wrong: %', res;
  end if;
  if (select count(*) from public.student_academics where organization_id = '00000000-0000-4000-b000-000000000c01') <> 2 then
    raise exception 'FAIL 2e: duplicates created';
  end if;
end $$;

-- 3. Student redeems Anu's code; then verified edits need a reason.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000c04","role":"authenticated"}', true);
do $$
declare r jsonb;
begin
  r := public.redeem_join_code((select code from t_codes where usn = '1RC21CS001'));
  if not (r->>'ok')::boolean then raise exception 'FAIL 3a: generated code does not redeem: %', r; end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000c01","role":"authenticated"}', true);
do $$
declare res jsonb; rid uuid;
begin
  select id into rid from public.student_academics where usn = '1RC21CS001';
  res := public.import_student_roster('00000000-0000-4000-b000-000000000c01',
    '[{"name":"Anu","email":"anu@x.test","usn":"1RC21CS001","department":"CSE","graduation_date":"2027-06-30","cgpa":8.9,"backlogs":0}]');
  if (res->'results'->0->>'result') <> 'error' then raise exception 'FAIL 3b: verified change without reason'; end if;
  res := public.import_student_roster('00000000-0000-4000-b000-000000000c01',
    '[{"name":"Anu","email":"anu@x.test","usn":"1RC21CS001","department":"CSE","graduation_date":"2027-06-30","cgpa":8.9,"backlogs":0}]',
    'Semester 6 results added');
  if (res->'results'->0->>'result') <> 'updated' then raise exception 'FAIL 3c: reasoned change refused: %', res; end if;

  begin
    perform public.update_student_record(rid, 'Anu', 'anu@x.test', 'CSE', '2027-06-30', 9.1, 0, null);
    raise exception 'FAIL 3d: single edit of verified record without reason';
  exception when check_violation then null;
  end;
  res := public.update_student_record(rid, 'Anu', 'anu@x.test', 'CSE', '2027-06-30', 9.1, 0, 'Revaluation');
  if not (res->>'ok')::boolean then raise exception 'FAIL 3e: reasoned single edit failed'; end if;
  -- Already joined: no new code.
  res := public.regenerate_join_code(rid);
  if (res->>'ok')::boolean then raise exception 'FAIL 3f: new code for a joined student'; end if;
end $$;

-- 4. Regenerate kills the old code; revoke works.
do $$
declare res jsonb; rid uuid; old_code text;
begin
  select id into rid from public.student_academics where usn = '1RC21CS002';
  old_code := (select code from t_codes where usn = '1RC21CS002');
  res := public.regenerate_join_code(rid);
  if not (res->>'ok')::boolean or res->>'code' = old_code then raise exception 'FAIL 4a: regenerate failed'; end if;
  if (select count(*) from public.student_join_codes where academic_record_id = rid and used_at is null and revoked_at is null) <> 1 then
    raise exception 'FAIL 4b: more than one live code';
  end if;
  perform public.revoke_join_code(rid);
  if exists (select 1 from public.student_join_codes where academic_record_id = rid and revoked_at is null and used_at is null) then
    raise exception 'FAIL 4c: revoke left a live code';
  end if;
end $$;

-- 5. Placement officer: read + history, no writes. Other college: nothing.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000c02","role":"authenticated"}', true);
do $$
begin
  if (select count(*) from public.student_record_history((select id from public.student_academics where usn = '1RC21CS001'))) < 3 then
    raise exception 'FAIL 5a: officer cannot see history';
  end if;
  begin
    perform public.import_student_roster('00000000-0000-4000-b000-000000000c01', '[]');
    raise exception 'FAIL 5b: officer imported';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.regenerate_join_code((select id from public.student_academics where usn = '1RC21CS002'));
    raise exception 'FAIL 5c: officer regenerated a code';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000c06","role":"authenticated"}', true);
do $$
begin
  perform public.student_record_history((select id from public.student_academics where usn = '1RC21CS001'));
  raise exception 'FAIL 5d: other college read history';
exception when insufficient_privilege then null;
end $$;
do $$
begin
  perform public.import_student_roster('00000000-0000-4000-b000-000000000c02', '[]');
  raise exception 'FAIL 5e: pending college imported';
exception when insufficient_privilege then null;
end $$;

-- 6. Invites.
create temp table t_tok (token text) on commit drop;
grant all on t_tok to authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000c01","role":"authenticated"}', true);
do $$
declare res jsonb;
begin
  res := public.create_org_invite('00000000-0000-4000-b000-000000000c01', 'R-New@plato.test', 'placement_officer');
  insert into t_tok values (res->>'token');
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000c06","role":"authenticated","email":"r-other@plato.test"}', true);
do $$
begin
  if (public.accept_org_invite((select token from t_tok))->>'ok')::boolean then
    raise exception 'FAIL 6a: invite accepted with a different email';
  end if;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000c03","role":"authenticated","email":"r-new@plato.test"}', true);
do $$
begin
  if not (public.accept_org_invite((select token from t_tok))->>'ok')::boolean then raise exception 'FAIL 6b: valid invite refused'; end if;
  if (public.accept_org_invite((select token from t_tok))->>'ok')::boolean then raise exception 'FAIL 6c: invite reused'; end if;
  if (select role from public.org_members where user_id = auth.uid()) <> 'placement_officer' then raise exception 'FAIL 6d: membership missing'; end if;
end $$;

-- 7. Staff rules: last registrar stays; registrar can remove an officer.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000c01","role":"authenticated"}', true);
do $$
begin
  begin
    delete from public.org_members where user_id = auth.uid();
    raise exception 'FAIL 7a: last registrar removed';
  exception when check_violation then null;
  end;
  begin
    update public.org_members set role = 'placement_officer' where user_id = auth.uid();
    raise exception 'FAIL 7b: last registrar demoted';
  exception when check_violation then null;
  end;
  delete from public.org_members where user_id = '00000000-0000-4000-a000-000000000c03';
  if not found then raise exception 'FAIL 7c: could not remove an officer'; end if;
  if not exists (select 1 from public.profiles where id = '00000000-0000-4000-a000-000000000c02') then
    raise exception 'FAIL 7d: registrar cannot see fellow staff names';
  end if;
end $$;

-- 8. Affiliation status + graduation job.
do $$
declare res jsonb;
begin
  res := public.set_affiliation_status((select id from public.student_affiliations where student_id = '00000000-0000-4000-a000-000000000c04'), 'ended', '');
  if (res->>'ok')::boolean then raise exception 'FAIL 8a: ended without reason'; end if;
end $$;
reset role;
update public.student_academics set graduation_date = current_date - 10 where usn = '1RC21CS001';
select private.graduate_students();
do $$
begin
  if (select status from public.student_affiliations where student_id = '00000000-0000-4000-a000-000000000c04') <> 'graduated' then
    raise exception 'FAIL 8b: graduation job did not graduate the student';
  end if;
  if (select status from public.student_academics where usn = '1RC21CS001') <> 'verified' then
    raise exception 'FAIL 8c: graduation unverified academics';
  end if;
  if not exists (select 1 from cron.job where jobname = 'plato-graduation') then
    raise exception 'FAIL 8d: graduation job not scheduled';
  end if;
  -- College deletion still works (members cascade).
  delete from public.organizations where id = '00000000-0000-4000-b000-000000000c01';
end $$;

select 'ALL REGISTRAR TESTS PASSED' as result;

rollback;
