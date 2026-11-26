-- Phase 3 step 3 policy tests: events, registration, results.
-- One transaction, rolled back. Success prints 'ALL EVENTS TESTS PASSED'.

begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.email, u.meta::jsonb, '{}', now(), now()
from (values
  ('00000000-0000-4000-a000-000000000201', 't4-s1@plato.test', '{"account_type":"student"}'),
  ('00000000-0000-4000-a000-000000000202', 't4-s2@plato.test', '{"account_type":"student"}'),
  ('00000000-0000-4000-a000-000000000203', 't4-ad@plato.test', '{}'),
  ('00000000-0000-4000-a000-000000000204', 't4-po@plato.test', '{"account_type":"org_staff"}'),
  ('00000000-0000-4000-a000-000000000205', 't4-cs@plato.test', '{"account_type":"company_staff"}')
) as u(id, email, meta);
update public.profiles set account_type = 'platform_admin' where id = '00000000-0000-4000-a000-000000000203';

-- An approved college whose officer is 204, with s1 as an active student.
insert into public.organizations (id, name, official_email, created_by)
values ('00000000-0000-4000-b000-000000000201', 'Event College', 'e@college.test', '00000000-0000-4000-a000-000000000204');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000203","role":"authenticated","aal":"aal2"}', true);
update public.organizations set status = 'approved' where id = '00000000-0000-4000-b000-000000000201';
select set_config('request.jwt.claims', '', true);
insert into public.student_affiliations (student_id, organization_id)
values ('00000000-0000-4000-a000-000000000201', '00000000-0000-4000-b000-000000000201');

set local role authenticated;

-- 1. Admin creates events -----------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000203","role":"authenticated","aal":"aal2"}', true);
insert into public.events (id, title, kind, starts_at, ends_at, registration_closes_at, capacity, status, registered_count)
values
  ('00000000-0000-4000-d000-000000000201', 'Weekly Aptitude Challenge', 'mcq_contest', now() + interval '2 days', now() + interval '2 days 1 hour', now() + interval '1 day', 1, 'published', 999),
  ('00000000-0000-4000-d000-000000000202', 'Draft event', 'other', now() + interval '2 days', now() + interval '2 days 1 hour', now() + interval '1 day', null, 'draft', 0),
  ('00000000-0000-4000-d000-000000000203', 'Closed registration', 'other', now() + interval '2 days', now() + interval '2 days 1 hour', now() - interval '1 minute', null, 'published', 0),
  ('00000000-0000-4000-d000-000000000204', 'Finished contest', 'other', now() - interval '3 days', now() - interval '2 days', now() - interval '4 days', null, 'published', 0);
do $$
begin
  if (select registered_count from public.events where id = '00000000-0000-4000-d000-000000000201') <> 0 then
    raise exception 'FAIL 1a: creator forged registered_count';
  end if;
  -- Results before the event ends are refused.
  begin
    update public.events set results_published_at = now() where id = '00000000-0000-4000-d000-000000000201';
    raise exception 'FAIL 1b: results published before the event ended';
  exception when check_violation then null;
  end;
end $$;

-- College officer creates an event for their own college only.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000204","role":"authenticated"}', true);
insert into public.events (id, title, owner_type, owner_id, starts_at, ends_at, registration_closes_at, status)
values ('00000000-0000-4000-d000-000000000205', 'College mock drive', 'org', '00000000-0000-4000-b000-000000000201',
        now() + interval '3 days', now() + interval '3 days 2 hours', now() + interval '2 days', 'published');
do $$
begin
  insert into public.events (title, starts_at, ends_at, registration_closes_at)
  values ('Platform event by college', now() + interval '3 days', now() + interval '3 days 1 hour', now() + interval '2 days');
  raise exception 'FAIL 1c: college staff created a platform event';
exception when insufficient_privilege then null;
end $$;

-- 2. Students: visibility, registration, capacity ----------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000201","role":"authenticated"}', true);
do $$
declare r jsonb;
begin
  if exists (select 1 from public.events where id = '00000000-0000-4000-d000-000000000202') then
    raise exception 'FAIL 2a: student sees a draft';
  end if;
  if not exists (select 1 from public.events where id = '00000000-0000-4000-d000-000000000205') then
    raise exception 'FAIL 2b: student cannot see own college event';
  end if;
  r := public.register_for_event('00000000-0000-4000-d000-000000000201');
  if not (r->>'ok')::boolean then raise exception 'FAIL 2c: could not register: %', r; end if;
  r := public.register_for_event('00000000-0000-4000-d000-000000000203');
  if (r->>'ok')::boolean then raise exception 'FAIL 2d: registered after registration closed'; end if;
  r := public.register_for_event('00000000-0000-4000-d000-000000000202');
  if (r->>'ok')::boolean then raise exception 'FAIL 2e: registered for a draft'; end if;
  if (select registered_count from public.events where id = '00000000-0000-4000-d000-000000000201') <> 1 then
    raise exception 'FAIL 2f: participant count not updated';
  end if;
  update public.events set registered_count = 50 where id = '00000000-0000-4000-d000-000000000201';
  if found then raise exception 'FAIL 2g: student updated an event'; end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000202","role":"authenticated"}', true);
do $$
declare r jsonb;
begin
  if exists (select 1 from public.events where id = '00000000-0000-4000-d000-000000000205') then
    raise exception 'FAIL 2h: another college''s event is visible';
  end if;
  r := public.register_for_event('00000000-0000-4000-d000-000000000205');
  if (r->>'ok')::boolean then raise exception 'FAIL 2i: registered for another college''s event'; end if;
  r := public.register_for_event('00000000-0000-4000-d000-000000000201');
  if (r->>'ok')::boolean then raise exception 'FAIL 2j: registered beyond capacity'; end if;
  if exists (select 1 from public.event_registrations where student_id <> auth.uid()) then
    raise exception 'FAIL 2k: student sees others'' registrations';
  end if;
end $$;

-- Cancel frees the seat; re-register works.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000201","role":"authenticated"}', true);
do $$
declare r jsonb;
begin
  r := public.cancel_event_registration('00000000-0000-4000-d000-000000000201');
  if (select registered_count from public.events where id = '00000000-0000-4000-d000-000000000201') <> 0 then
    raise exception 'FAIL 2l: cancel did not free the seat';
  end if;
  r := public.register_for_event('00000000-0000-4000-d000-000000000201');
  if not (r->>'ok')::boolean then raise exception 'FAIL 2m: could not re-register'; end if;
end $$;

-- Company staff are not an event audience.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000205","role":"authenticated"}', true);
do $$
declare r jsonb;
begin
  r := public.register_for_event('00000000-0000-4000-d000-000000000201');
  if (r->>'ok')::boolean then raise exception 'FAIL 2n: company staff registered as a participant'; end if;
end $$;

-- 3. Results ---------------------------------------------------------------------------
-- s1 took part in the finished contest (registered before it started).
reset role;
insert into public.event_registrations (event_id, student_id, registered_at)
values ('00000000-0000-4000-d000-000000000204', '00000000-0000-4000-a000-000000000201', now() - interval '5 days');
set local role authenticated;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000203","role":"authenticated","aal":"aal2"}', true);
do $$
begin
  begin
    insert into public.event_results (event_id, student_id, rank, score)
    values ('00000000-0000-4000-d000-000000000204', '00000000-0000-4000-a000-000000000202', 1, 99);
    raise exception 'FAIL 3a: result for a non-participant';
  exception when check_violation then null;
  end;
  insert into public.event_results (event_id, student_id, rank, score)
  values ('00000000-0000-4000-d000-000000000204', '00000000-0000-4000-a000-000000000201', 3, 72.5);
  if not exists (select 1 from public.profiles where id = '00000000-0000-4000-a000-000000000201') then
    raise exception 'FAIL 3b: manager cannot see participant names';
  end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000201","role":"authenticated"}', true);
do $$
begin
  if exists (select 1 from public.event_results) then raise exception 'FAIL 3c: result visible before publication'; end if;
  begin
    insert into public.event_results (event_id, student_id, rank) values ('00000000-0000-4000-d000-000000000204', auth.uid(), 1);
    raise exception 'FAIL 3d: student wrote own result';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000203","role":"authenticated","aal":"aal2"}', true);
update public.events set results_published_at = now() where id = '00000000-0000-4000-d000-000000000204';
-- Cancelled events stay cancelled.
update public.events set status = 'cancelled' where id = '00000000-0000-4000-d000-000000000203';
do $$
begin
  update public.events set status = 'published' where id = '00000000-0000-4000-d000-000000000203';
  raise exception 'FAIL 3e: cancelled event reopened';
exception when check_violation then null;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000201","role":"authenticated"}', true);
do $$
begin
  if (select rank from public.event_results where event_id = '00000000-0000-4000-d000-000000000204') <> 3 then
    raise exception 'FAIL 3f: own published result not visible';
  end if;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000202","role":"authenticated"}', true);
do $$
begin
  if exists (select 1 from public.event_results) then raise exception 'FAIL 3g: sees someone else''s result'; end if;
end $$;

reset role;
do $$
begin
  if not exists (select 1 from public.audit_log where action = 'event.results_published'
                 and entity_id = '00000000-0000-4000-d000-000000000204') then
    raise exception 'FAIL 4a: results publication not audited';
  end if;
end $$;

select 'ALL EVENTS TESTS PASSED' as result;

rollback;
