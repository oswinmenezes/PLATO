-- Organization directory + scoped redemption. Rolled back.
-- Success prints 'ALL ORG DIRECTORY TESTS PASSED'.

begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.email, u.meta::jsonb, '{}', now(), now()
from (values
  ('00000000-0000-4000-a000-000000000e01', 'd-rg1@plato.test', '{"account_type":"org_staff"}'),
  ('00000000-0000-4000-a000-000000000e02', 'd-rg2@plato.test', '{"account_type":"org_staff"}'),
  ('00000000-0000-4000-a000-000000000e03', 'd-st@plato.test',  '{"account_type":"student"}'),
  ('00000000-0000-4000-a000-000000000e04', 'd-co@plato.test',  '{"account_type":"company_staff"}'),
  ('00000000-0000-4000-a000-000000000e05', 'd-ad@plato.test',  '{}'),
  ('00000000-0000-4000-a000-000000000e06', 'd-rg3@plato.test', '{"account_type":"org_staff"}')
) as u(id, email, meta);
update public.profiles set account_type = 'platform_admin' where id = '00000000-0000-4000-a000-000000000e05';
insert into public.organizations (id, name, official_email, registration_details, created_by) values
  ('00000000-0000-4000-b000-000000000e01', 'Alpha College', 'a@c.test', '{"city":"Mangaluru","state":"Karnataka"}', '00000000-0000-4000-a000-000000000e01'),
  ('00000000-0000-4000-b000-000000000e02', 'Beta College', 'b@c.test', '{"city":"Udupi","state":"Karnataka"}', '00000000-0000-4000-a000-000000000e02'),
  ('00000000-0000-4000-b000-000000000e03', 'Pending College', 'p@c.test', '{}', '00000000-0000-4000-a000-000000000e06');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000e05","role":"authenticated","aal":"aal2"}', true);
update public.organizations set status = 'approved' where id in ('00000000-0000-4000-b000-000000000e01', '00000000-0000-4000-b000-000000000e02');
select set_config('request.jwt.claims', '', true);
insert into public.student_academics (id, organization_id, legal_name, usn, department, graduation_date, cgpa, status)
values ('00000000-0000-4000-c000-000000000e01', '00000000-0000-4000-b000-000000000e01', 'Dir Student', 'A1', 'CSE', '2027-06-30', 8, 'invited');
insert into public.student_join_codes (academic_record_id, organization_id, code_hash)
values ('00000000-0000-4000-c000-000000000e01', '00000000-0000-4000-b000-000000000e01', private.join_code_hash('ALPH-ACOD-EXXX-0001'));

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000e03","role":"authenticated"}', true);
do $$
declare r jsonb;
begin
  if (select count(*) from public.organization_directory() where name in ('Alpha College', 'Beta College')) <> 2
     or exists (select 1 from public.organization_directory() where name = 'Pending College') then
    raise exception 'FAIL 1a: directory should list only approved organizations';
  end if;
  if (select city from public.organization_directory() where name = 'Alpha College') <> 'Mangaluru' then
    raise exception 'FAIL 1b: city missing';
  end if;
  -- Right code, wrong organization: refused and counted.
  r := public.redeem_join_code_for('00000000-0000-4000-b000-000000000e02', 'ALPH-ACOD-EXXX-0001');
  if (r->>'ok')::boolean then raise exception 'FAIL 2a: code redeemed for the wrong organization'; end if;
  r := public.redeem_join_code_for('00000000-0000-4000-b000-000000000e01', 'alph acod exxx 0001');
  if not (r->>'ok')::boolean then raise exception 'FAIL 2c: right organization refused: %', r; end if;
end $$;

-- Non-students get an empty directory.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000e04","role":"authenticated"}', true);
do $$
begin
  if exists (select 1 from public.organization_directory()) then raise exception 'FAIL 3a: company staff see the directory'; end if;
end $$;

reset role;
do $$
begin
  if (select count(*) from public.join_code_attempts
      where user_id = '00000000-0000-4000-a000-000000000e03' and not success) <> 1 then
    raise exception 'FAIL 2b: wrong-organization attempt not counted';
  end if;
end $$;

select 'ALL ORG DIRECTORY TESTS PASSED' as result;

rollback;
