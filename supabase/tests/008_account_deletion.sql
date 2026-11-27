-- Account deletion must work for every kind of account, whatever they created
-- or decided (DPDP). One transaction, rolled back.
-- Success prints 'ALL ACCOUNT DELETION TESTS PASSED'.

begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.email, u.meta::jsonb, '{}', now(), now()
from (values
  ('00000000-0000-4000-a000-000000000901', 'd-co@plato.test', '{"account_type":"company_staff"}'),
  ('00000000-0000-4000-a000-000000000902', 'd-ad@plato.test', '{}'),
  ('00000000-0000-4000-a000-000000000903', 'd-rg@plato.test', '{"account_type":"org_staff"}'),
  ('00000000-0000-4000-a000-000000000904', 'd-st@plato.test', '{"account_type":"student"}')
) as u(id, email, meta);
update public.profiles set account_type = 'platform_admin' where id = '00000000-0000-4000-a000-000000000902';

insert into public.companies (id, name, official_email, created_by)
values ('00000000-0000-4000-b000-000000000901', 'Del Co', 'd@co.test', '00000000-0000-4000-a000-000000000901');
insert into public.organizations (id, name, official_email, created_by)
values ('00000000-0000-4000-b000-000000000902', 'Del College', 'd@college.test', '00000000-0000-4000-a000-000000000903');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000902","role":"authenticated","aal":"aal2"}', true);
update public.companies set status = 'approved' where id = '00000000-0000-4000-b000-000000000901';
update public.organizations set status = 'rejected', rejection_reason = 'Need proof' where id = '00000000-0000-4000-b000-000000000902';
insert into public.events (title, starts_at, ends_at, registration_closes_at, status)
values ('Del event', now() + interval '2 days', now() + interval '3 days', now() + interval '1 day', 'published');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000901","role":"authenticated"}', true);
insert into public.jobs (company_id, title, apply_deadline, status)
values ('00000000-0000-4000-b000-000000000901', 'Del job', now() + interval '5 days', 'open');
select set_config('request.jwt.claims', '', true);

-- Delete everyone, including the admin who approved/rejected and created events.
delete from auth.users where id in (
  '00000000-0000-4000-a000-000000000901', '00000000-0000-4000-a000-000000000902',
  '00000000-0000-4000-a000-000000000903', '00000000-0000-4000-a000-000000000904');

do $$
begin
  -- The rejected college request had no other staff: it is gone.
  if exists (select 1 from public.organizations where id = '00000000-0000-4000-b000-000000000902') then
    raise exception 'FAIL 0a: orphaned rejected request survived';
  end if;
  if (select created_by from public.companies where id = '00000000-0000-4000-b000-000000000901') is not null
     or (select verified_by from public.companies where id = '00000000-0000-4000-b000-000000000901') is not null then
    raise exception 'FAIL 1a: company not unlinked from deleted accounts';
  end if;
  -- Unlinking must not silently change verification status; approved companies are kept.
  if (select status from public.companies where id = '00000000-0000-4000-b000-000000000901') is distinct from 'approved' then
    raise exception 'FAIL 1b: deletion changed verification status';
  end if;
  if exists (select 1 from public.profiles where id = '00000000-0000-4000-a000-000000000904') then
    raise exception 'FAIL 1c: profile survived';
  end if;
end $$;

-- Ownership still cannot be reassigned to someone else.
insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-a000-000000000905', 'authenticated', 'authenticated', 'd-x@plato.test', '{"account_type":"company_staff"}', '{}', now(), now());
do $$
begin
  update public.companies set created_by = '00000000-0000-4000-a000-000000000905' where id = '00000000-0000-4000-b000-000000000901';
  raise exception 'FAIL 2a: created_by reassigned';
exception when insufficient_privilege then null;
end $$;

select 'ALL ACCOUNT DELETION TESTS PASSED' as result;

rollback;
