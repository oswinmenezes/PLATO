begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.email, u.meta::jsonb, '{}', now(), now()
from (values
  ('00000000-0000-4000-a000-000000000308', 'directory-org@plato.test', '{"account_type":"org_staff"}'),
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

select set_config('request.jwt.claims','',true);
insert into public.organizations (id,name,official_email,created_by)
values ('00000000-0000-4000-b000-000000000308','Directory College','dir@college.test','00000000-0000-4000-a000-000000000308');
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-a000-000000000306","aal":"aal2"}',true);
update public.organizations set status='approved' where id='00000000-0000-4000-b000-000000000308';
update public.profiles set display_name='Directory Test Student' where id='00000000-0000-4000-a000-000000000301';
insert into public.external_profiles(student_id,platform,handle,verified_at,stats) values
 ('00000000-0000-4000-a000-000000000301','github','directory-test',now(),'{"stars":42,"projects":[]}'),
 ('00000000-0000-4000-a000-000000000301','leetcode','not-verified',null,null);

set local role authenticated;
do $$
declare
  target uuid := '00000000-0000-4000-a000-000000000301';
  student text := '{"sub":"00000000-0000-4000-a000-000000000302"}';
  company text := '{"sub":"00000000-0000-4000-a000-000000000304"}';
  org text := '{"sub":"00000000-0000-4000-a000-000000000308"}';
  admin text := '{"sub":"00000000-0000-4000-a000-000000000306","aal":"aal2"}';
  result jsonb;
begin
  perform set_config('request.jwt.claims',student,true);
  insert into public.follows(follower_id,followee_id) values ('00000000-0000-4000-a000-000000000302',target);
  assert public.discover_students('directory test student') #>> '{0,user_id}' = target::text;
  assert not (public.discover_students('directory test student')->0 ? 'coding');
  result := public.discover_students('',target)->0;
  assert result->>'followers'='1';
  assert result #>> '{coding,github,stats,stars}'='42';
  assert result #>> '{codingRanks,github_stars}' is not null;
  assert not (result->'coding' ? 'leetcode');
  assert not (result #> '{coding,github}' ? 'verify_token');
  perform set_config('request.jwt.claims',admin,true);
  assert jsonb_array_length(public.discover_students('',target))=1;
  perform set_config('request.jwt.claims',org,true);
  assert jsonb_array_length(public.discover_students('',target))=1;
  perform set_config('request.jwt.claims',company,true);
  assert public.discover_students('',target)='[]'::jsonb;
  perform set_config('request.jwt.claims',json_build_object('sub',target)::text,true);
  perform public.recruitment_visibility(true);
  update public.profiles set show_on_leaderboards=false where id=target;
  perform set_config('request.jwt.claims',student,true);
  assert public.discover_students('',target)='[]'::jsonb;
  perform set_config('request.jwt.claims',org,true);
  assert public.discover_students('',target)='[]'::jsonb;
  perform set_config('request.jwt.claims',company,true);
  assert jsonb_array_length(public.discover_students('',target))=1;
  assert public.discover_students('',target) #>> '{0,rank}' is null;
  perform set_config('request.jwt.claims',json_build_object('sub',target)::text,true);
  perform public.recruitment_visibility(false);
  perform set_config('request.jwt.claims',company,true);
  assert public.discover_students('',target)='[]'::jsonb;
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-4000-a000-000000000307"}',true);
  begin
    perform public.discover_students();
    raise exception 'pending company had access';
  exception when insufficient_privilege then null;
  end;
end $$;
rollback;
