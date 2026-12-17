-- 0 = anytime, -1 = scheduled end, positive = minutes after verification.
alter table public.events add column stay_minutes integer not null default 0
  check (stay_minutes >= -1 and stay_minutes * interval '1 minute' < ends_at - starts_at);

create table private.desktop_attempts (
  event_id uuid references public.events on delete cascade,
  student_id uuid references public.profiles on delete cascade,
  primary key (event_id, student_id),
  ticket text unique,
  expires_at timestamptz,
  session_hash text unique,
  started_at timestamptz,
  unlock_at timestamptz,
  deadline timestamptz,
  key_by_id jsonb,
  answers jsonb not null default '{}',
  revision integer not null default 0,
  submitted_at timestamptz
);
revoke all on private.desktop_attempts from public, anon, authenticated;
create index desktop_due on private.desktop_attempts(deadline) where submitted_at is null;

-- Called under the attempt row lock by both the API and the expiry job.
create function private.finish_desktop(a private.desktop_attempts)
returns void language plpgsql set search_path = '' as $$
declare correct integer; total integer;
begin
  select count(*) filter (where a.answers ->> key = value), count(*)
    into correct, total from jsonb_each_text(a.key_by_id);
  insert into public.event_results(event_id,student_id,score,remarks)
    values(a.event_id,a.student_id,round(100.0 * correct / total,2),
      format('%s/%s correct · %s',correct,total,
        case when now() >= a.deadline then 'Time expired' else 'Submitted' end))
    on conflict(event_id,student_id) do update set score=excluded.score, remarks=excluded.remarks;
  update private.desktop_attempts set submitted_at=least(now(),a.deadline)
    where event_id=a.event_id and student_id=a.student_id;
end $$;
revoke all on function private.finish_desktop(private.desktop_attempts) from public, anon, authenticated;

create function private.expire_desktop()
returns void language plpgsql security definer set search_path = '' as $$
declare a private.desktop_attempts;
begin
  for a in select d.* from private.desktop_attempts d
    join public.events e on e.id=d.event_id
    join public.event_registrations r on r.event_id=d.event_id and r.student_id=d.student_id
    where d.submitted_at is null and d.deadline <= now() and e.status='published'
      and r.status='registered' for update of d skip locked
  loop
    perform private.finish_desktop(a);
  end loop;
end $$;
revoke all on function private.expire_desktop() from public, anon, authenticated;
select cron.schedule('desktop-deadlines','* * * * *','select private.expire_desktop()');

-- Only the trusted web server may issue tickets or exchange hashed credentials.
create function public.desktop_exam(op text, credential text, payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  a private.desktop_attempts;
  e public.events;
  questions jsonb;
  keys jsonb;
  student_name text;
begin
  if op='issue' then
    insert into private.desktop_attempts(event_id,student_id)
      values((payload->>'event')::uuid,(payload->>'student')::uuid)
      on conflict do nothing;
    select * into a from private.desktop_attempts where event_id=(payload->>'event')::uuid
      and student_id=(payload->>'student')::uuid for update;
  elsif op='redeem' then
    select * into a from private.desktop_attempts where ticket=credential and expires_at>now() for update;
  else
    select * into a from private.desktop_attempts where session_hash=credential for update;
  end if;
  if a.event_id is null then
    return '{"error":"Launch expired. Select Enter test again on the website."}';
  end if;
  select * into e from public.events where id=a.event_id and status='published'
    and kind='mcq_contest' and starts_at<=now() and exists (
      select from public.event_registrations where event_id=a.event_id
        and student_id=a.student_id and status='registered');
  if e.id is null then return '{"error":"This assessment is unavailable."}'; end if;

  if op in ('issue','redeem','start') then
    if a.started_at is not null and op <> 'start' then
      return '{"error":"You have already started or submitted this assessment."}';
    end if;
    if now()>=e.ends_at or e.results_published_at is not null then
      return '{"error":"This assessment has closed."}';
    end if;
    if not exists(select from public.event_questions where event_id=e.id) then
      return '{"error":"The organizer has not added questions yet."}';
    end if;
  end if;
  if op='issue' then
    update private.desktop_attempts set ticket=credential, expires_at=now()+interval '5 minutes',session_hash=null
      where event_id=e.id and student_id=a.student_id;
    return '{"ok":true}';
  elsif op='redeem' then
    update private.desktop_attempts set ticket=null,session_hash=payload->>'session'
      where event_id=e.id and student_id=a.student_id;
    select display_name into student_name from public.profiles where id=a.student_id;
    return jsonb_build_object('id',e.id,'title',e.title,'description',e.description,
      'candidate',jsonb_build_object('id',a.student_id,'name',coalesce(student_name,'Student')),
      'opens',e.starts_at,'ends',e.ends_at,'stay',e.stay_minutes,
      'count',(select count(*) from public.event_questions where event_id=e.id));
  end if;
  if a.submitted_at is not null then return '{"submitted":true}'; end if;
  if op='start' then
    select jsonb_agg(jsonb_build_object('id',id,'prompt',prompt,'options',options) order by position,id),
      jsonb_object_agg(id,correct_index) into questions,keys
      from public.event_questions where event_id=e.id;
    if a.started_at is null then
      update private.desktop_attempts set started_at=now(), deadline=e.ends_at, key_by_id=keys,
        unlock_at=case when e.stay_minutes=-1 then e.ends_at
          else least(e.ends_at,now()+e.stay_minutes*interval '1 minute') end
        where event_id=e.id and student_id=a.student_id returning * into a;
    end if;
    return jsonb_build_object('questions',questions,'now',now(),'unlock',a.unlock_at,'ends',a.deadline);
  end if;
  if a.started_at is null then return '{"error":"Start the test first."}'; end if;
  if now() < a.deadline then
    if op='submit' and now()<a.unlock_at then return '{"error":"Submission is still locked."}'; end if;
    if op='submit' or (payload->>'revision')::integer > a.revision then
      update private.desktop_attempts set answers=payload->'answers',revision=(payload->>'revision')::integer
        where event_id=e.id and student_id=a.student_id returning * into a;
    end if;
    if op='save' then return '{"ok":true}'; end if;
  end if;
  perform private.finish_desktop(a);
  return '{"submitted":true}';
end $$;
revoke all on function public.desktop_exam(text,text,jsonb) from public, anon, authenticated;
grant execute on function public.desktop_exam(text,text,jsonb) to service_role;

-- The caller's existing event and question policies apply to both writes.
-- A failed question insert rolls the event back, including notifications.
create function public.create_assessment_event(details jsonb, questions jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  e public.events;
  new_id uuid;
begin
  e := jsonb_populate_record(null::public.events, details);
  if e.owner_type not in ('company','org') or e.status not in ('draft','published')
     or jsonb_typeof(questions) is distinct from 'array' or jsonb_array_length(questions)>200
     or (e.status='published' and jsonb_array_length(questions)=0) then
    raise exception 'Invalid assessment' using errcode='22023';
  end if;
  insert into public.events(title,description,kind,owner_type,owner_id,mode,location,join_url,
    starts_at,ends_at,registration_closes_at,capacity,stay_minutes,status)
  values(e.title,e.description,'mcq_contest',e.owner_type,e.owner_id,e.mode,e.location,e.join_url,
    e.starts_at,e.ends_at,e.registration_closes_at,e.capacity,e.stay_minutes,e.status)
  returning id into new_id;
  insert into public.event_questions(event_id,position,prompt,options,correct_index,explanation)
  select new_id, (idx-1)::integer, q->>'prompt', array(select jsonb_array_elements_text(q->'options')),
    (q->>'correctIndex')::integer, coalesce(q->>'explanation','')
    from jsonb_array_elements(questions) with ordinality as entries(q,idx);
  return new_id;
end $$;
revoke all on function public.create_assessment_event(jsonb,jsonb) from public, anon;
grant execute on function public.create_assessment_event(jsonb,jsonb) to authenticated;
