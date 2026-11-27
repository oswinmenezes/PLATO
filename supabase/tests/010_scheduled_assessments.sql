-- Phase 3 step 8 tests: scheduled assessments/interviews. Rolled back.
-- Success prints 'ALL SCHEDULING TESTS PASSED'.

begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.email, u.meta::jsonb, '{}', now(), now()
from (values
  ('00000000-0000-4000-a000-000000000b01', 's-st@plato.test', '{"account_type":"student","timezone":"Asia/Kolkata"}'),
  ('00000000-0000-4000-a000-000000000b02', 's-co@plato.test', '{"account_type":"company_staff"}'),
  ('00000000-0000-4000-a000-000000000b03', 's-co2@plato.test', '{"account_type":"company_staff"}'),
  ('00000000-0000-4000-a000-000000000b04', 's-ad@plato.test', '{}')
) as u(id, email, meta);
update public.profiles set account_type = 'platform_admin' where id = '00000000-0000-4000-a000-000000000b04';
insert into public.companies (id, name, official_email, created_by) values
  ('00000000-0000-4000-b000-000000000b01', 'Sched Co', 's@co.test', '00000000-0000-4000-a000-000000000b02'),
  ('00000000-0000-4000-b000-000000000b02', 'Other Co', 'o@co.test', '00000000-0000-4000-a000-000000000b03');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000b04","role":"authenticated","aal":"aal2"}', true);
update public.companies set status = 'approved';
select set_config('request.jwt.claims', '', true);
insert into public.jobs (id, company_id, title, apply_deadline, status)
values ('00000000-0000-4000-d000-000000000b01', '00000000-0000-4000-b000-000000000b01', 'SDE', now() + interval '9 days', 'open');
insert into public.applications (id, job_id, student_id, resume_path, academics_snapshot)
values ('00000000-0000-4000-c000-000000000b01', '00000000-0000-4000-d000-000000000b01', '00000000-0000-4000-a000-000000000b01', 'x/cv.pdf', '{}');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000b02","role":"authenticated"}', true);
do $$
declare r jsonb;
begin
  r := public.set_application_status('00000000-0000-4000-c000-000000000b01', 'shortlisted', null, now() + interval '2 days');
  if (r->>'ok')::boolean then raise exception 'FAIL 1a: scheduled a non-schedulable stage'; end if;
  r := public.set_application_status('00000000-0000-4000-c000-000000000b01', 'assessment', null, now() - interval '2 days');
  if (r->>'ok')::boolean then raise exception 'FAIL 1b: scheduled in the past'; end if;
  r := public.set_application_status('00000000-0000-4000-c000-000000000b01', 'assessment', 'Online test', '2030-01-15 04:30:00+00');
  if not (r->>'ok')::boolean then raise exception 'FAIL 1c: could not schedule: %', r; end if;
  -- Reschedule within the same stage.
  r := public.set_application_status('00000000-0000-4000-c000-000000000b01', 'assessment', null, now() + interval '20 hours');
  if not (r->>'ok')::boolean then raise exception 'FAIL 1d: could not reschedule: %', r; end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000b03","role":"authenticated"}', true);
do $$
begin
  perform public.set_application_status('00000000-0000-4000-c000-000000000b01', 'assessment', null, now() + interval '3 days');
  raise exception 'FAIL 1e: another company rescheduled';
exception when insufficient_privilege then null;
end $$;

reset role;
do $$
begin
  -- 04:30 UTC is 10:00 AM IST in the student's timezone.
  if not exists (select 1 from public.notifications where user_id = '00000000-0000-4000-a000-000000000b01'
                 and body like '%scheduled for 15 Jan 2030, 10:00 AM%') then
    raise exception 'FAIL 2a: schedule missing from the notification (or wrong timezone)';
  end if;
  if not exists (select 1 from public.notifications where user_id = '00000000-0000-4000-a000-000000000b01' and title like '%rescheduled') then
    raise exception 'FAIL 2b: no rescheduled notification';
  end if;
  perform private.send_reminders();
  if not exists (select 1 from public.notifications where user_id = '00000000-0000-4000-a000-000000000b01' and title like 'Coming up:%') then
    raise exception 'FAIL 2c: no reminder for the assessment within 24h';
  end if;
  if (select scheduled_at from public.applications where id = '00000000-0000-4000-c000-000000000b01') is null then
    raise exception 'FAIL 2d: schedule not stored';
  end if;
end $$;

-- Moving on to a stage without a date clears the old schedule.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000b02","role":"authenticated"}', true);
select public.set_application_status('00000000-0000-4000-c000-000000000b01', 'selected');
reset role;
do $$
begin
  if (select scheduled_at from public.applications where id = '00000000-0000-4000-c000-000000000b01') is not null then
    raise exception 'FAIL 3a: stale schedule kept after selection';
  end if;
end $$;

select 'ALL SCHEDULING TESTS PASSED' as result;

rollback;
