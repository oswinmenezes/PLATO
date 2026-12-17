begin;
insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000','00000000-0000-4000-a000-000000001901',
'authenticated','authenticated','desktop19@plato.test','{"account_type":"student"}','{}', now(),now());

do $$
declare
  student uuid := '00000000-0000-4000-a000-000000001901';
  event uuid;
  q uuid;
  stay integer;
  args jsonb;
  paper jsonb;
  answer jsonb;
  token text;
  details jsonb;
begin
  if has_function_privilege('authenticated','public.desktop_exam(text,text,jsonb)','execute') then
    raise exception 'FAIL untrusted RPC';
  end if;
  details := jsonb_build_object(
    'title','Company assessment','description','Rules','owner_type','company','owner_id',gen_random_uuid(),
    'mode','online','starts_at',now()-interval '5 minutes','ends_at',now()+interval '1 hour',
    'registration_closes_at',now()-interval '10 minutes','status','published','stay_minutes',0);
  begin
    perform public.create_assessment_event(details,'[{"prompt":"Question?","options":["A","B"],"correctIndex":2}]');
    raise exception 'FAIL invalid question accepted';
  exception when check_violation then null;
  end;
  if exists(select from public.events where owner_id=(details->>'owner_id')::uuid) then
    raise exception 'FAIL incomplete event was published';
  end if;
  foreach stay in array array[0,10,-1] loop
    token := 'session'||stay;
    event := public.create_assessment_event(details || jsonb_build_object('stay_minutes',stay),
      '[{"prompt":"Two plus two?","options":["3","4"],"correctIndex":1}]');
    select id into strict q from public.event_questions where event_id=event;
    args := jsonb_build_object('student',student,'event',event);
    if not (public.desktop_exam('issue','code',args) ? 'error') then raise exception 'FAIL enrollment'; end if;
    insert into public.event_registrations(event_id,student_id) values(event,student);
    perform public.desktop_exam('issue','code',args);
    paper := public.desktop_exam('redeem','code',jsonb_build_object('session',token));
    if paper ? 'questions' or paper ? 'error' then raise exception 'FAIL premature questions'; end if;
    if not (public.desktop_exam('redeem','code','{}') ? 'error') then raise exception 'FAIL ticket reuse'; end if;
    paper := public.desktop_exam('start',token,'{}');
    if paper #>> '{questions,0,id}' is distinct from q::text or paper::text like '%correct_index%' then
      raise exception 'FAIL assessment payload';
    end if;
    if not (public.desktop_exam('issue','code',args) ? 'error') then raise exception 'FAIL duplicate attempt'; end if;
    answer := jsonb_build_object('answers',jsonb_build_object(q,'1'),'revision',2);
    perform public.desktop_exam('save',token,answer);
    perform public.desktop_exam('save',token,'{"revision":1,"answers":{}}');
    if stay <> 0 then
      if not (public.desktop_exam('submit',token,answer) ? 'error') then raise exception 'FAIL early submission'; end if;
      if stay=-1 then
        update private.desktop_attempts set deadline=now() where event_id=event;
        perform private.expire_desktop();
      else
        update private.desktop_attempts set unlock_at=now() where event_id=event;
        perform public.desktop_exam('submit',token,answer);
      end if;
    else
      perform public.desktop_exam('submit',token,answer);
    end if;
    perform public.desktop_exam('submit',token,'{"revision":3,"answers":{}}');
    if (select score from public.event_results where event_id=event) is distinct from 100 then
      raise exception 'FAIL scoring or replay';
    end if;
  end loop;
end $$;
select 'ALL DESKTOP TESTS PASSED';
rollback;
