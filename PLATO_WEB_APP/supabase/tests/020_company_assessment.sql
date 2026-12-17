-- Use the website roles for publishing and enrollment. All fixtures roll back.
begin;
insert into auth.users (instance_id,id,aud,role,email,raw_user_meta_data,raw_app_meta_data,created_at,updated_at)
select '00000000-0000-0000-0000-000000000000',id::uuid,'authenticated','authenticated',
  email,meta::jsonb,'{}',now(),now()
from (values
  ('00000000-0000-4000-a000-000000002001','student20@plato.test','{"account_type":"student"}'),
  ('00000000-0000-4000-a000-000000002002','staff20@plato.test','{"account_type":"company_staff"}'),
  ('00000000-0000-4000-a000-000000002003','admin20@plato.test','{}')
) as u(id,email,meta);
update public.profiles set account_type='platform_admin' where id='00000000-0000-4000-a000-000000002003';
insert into public.companies(id,name,official_email,created_by)
values('00000000-0000-4000-b000-000000002002','Assessment fixture','contact20@plato.test','00000000-0000-4000-a000-000000002002');
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-a000-000000002003","role":"authenticated","aal":"aal2"}',true);
update public.companies set status='approved' where id='00000000-0000-4000-b000-000000002002';

set local role authenticated;
do $$
declare
  test_id uuid;
  registration jsonb;
begin
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-4000-a000-000000002002","role":"authenticated","aal":"aal2"}',true);
  test_id := public.create_assessment_event(jsonb_build_object(
    'title','Hiring quiz','description','Test instructions','owner_type','company',
    'owner_id','00000000-0000-4000-b000-000000002002','mode','online',
    'starts_at',now()+interval '1 hour','ends_at',now()+interval '2 hours',
    'registration_closes_at',now()+interval '30 minutes','status','published','stay_minutes',10),
    '[{"prompt":"Choose A","options":["A","B"],"correctIndex":0}]');
  if not exists(select from public.event_questions where event_id=test_id and correct_index=0) then
    raise exception 'FAIL company cannot read saved question';
  end if;
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-4000-a000-000000002001","role":"authenticated","aal":"aal1"}',true);
  if not exists(select from public.events where id=test_id and stay_minutes=10) then
    raise exception 'FAIL student cannot see event';
  end if;
  if exists(select from public.event_questions where event_id=test_id) then
    raise exception 'FAIL student could read answer key';
  end if;
  registration := public.register_for_event(test_id);
  if (registration->>'ok') is distinct from 'true' then
    raise exception 'FAIL enrollment: %', registration;
  end if;
end $$;
select 'ALL COMPANY ASSESSMENT TESTS PASSED';
rollback;
