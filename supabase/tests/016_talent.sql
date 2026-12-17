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

set local role authenticated;
do $$
declare
  student uuid := '00000000-0000-4000-a000-000000000301';
  company uuid := '00000000-0000-4000-b000-000000000301';
  staff text := '{"sub":"00000000-0000-4000-a000-000000000304"}';
  result jsonb;
begin
  perform set_config('request.jwt.claims',staff,true);
  assert public.company_talent(company)->'students' = '[]'::jsonb;
  begin
    perform public.company_talent('00000000-0000-4000-b000-000000000302');
    raise exception 'Cross-company access';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claims',json_build_object('sub',student)::text,true);
  assert not public.recruitment_visibility();
  perform public.recruitment_visibility(true);
  perform set_config('request.jwt.claims',staff,true);
  perform public.save_talent(company,student,true);
  perform public.save_industry_targets(company,'[80,75,75,80,70,80]');
  result := public.company_talent(company);
  assert jsonb_array_length(result->'students') = 1;
  assert result #>> '{students,0,id}' = student::text;
  assert result #>> '{students,0,saved}' = 'true';
  assert result #>> '{targets,1}' = '75';
  perform set_config('request.jwt.claims',json_build_object('sub',student)::text,true);
  perform public.recruitment_visibility(false);
  perform set_config('request.jwt.claims',staff,true);
  assert public.company_talent(company)->'students' = '[]'::jsonb;
end $$;
rollback;
