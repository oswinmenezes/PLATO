-- Phase 3 step 7 tests: notifications. One transaction, rolled back.
-- Success prints 'ALL NOTIFICATION TESTS PASSED'.

begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.email, u.meta::jsonb, '{}', now(), now()
from (values
  ('00000000-0000-4000-a000-000000000a01', 'n-st@plato.test', '{"account_type":"student"}'),
  ('00000000-0000-4000-a000-000000000a02', 'n-st2@plato.test', '{"account_type":"student"}'),
  ('00000000-0000-4000-a000-000000000a03', 'n-co@plato.test', '{"account_type":"company_staff"}'),
  ('00000000-0000-4000-a000-000000000a04', 'n-ad@plato.test', '{}')
) as u(id, email, meta);
update public.profiles set account_type = 'platform_admin' where id = '00000000-0000-4000-a000-000000000a04';

-- Student 2 turned off in-app application updates but wants email.
insert into public.notification_preferences (user_id, category, in_app, email)
values ('00000000-0000-4000-a000-000000000a02', 'applications', false, true);

-- Company gets approved -> its staff is notified.
insert into public.companies (id, name, official_email, created_by)
values ('00000000-0000-4000-b000-000000000a01', 'Notify Co', 'n@co.test', '00000000-0000-4000-a000-000000000a03');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000a04","role":"authenticated","aal":"aal2"}', true);
update public.companies set status = 'approved' where id = '00000000-0000-4000-b000-000000000a01';
insert into public.events (id, title, starts_at, ends_at, registration_closes_at, status)
values ('00000000-0000-4000-d000-000000000a01', 'Soon event', now() + interval '2 hours', now() + interval '3 hours', now() + interval '1 hour', 'published');
select set_config('request.jwt.claims', '', true);

do $$
begin
  if not exists (select 1 from public.notifications where user_id = '00000000-0000-4000-a000-000000000a03'
                 and category = 'verification' and title like 'Notify Co is verified%') then
    raise exception 'FAIL 1a: company not told it was verified';
  end if;
end $$;

-- Applications: new applicant -> company; status change -> students (respecting preferences).
insert into public.jobs (id, company_id, title, apply_deadline, status)
values ('00000000-0000-4000-d000-000000000a02', '00000000-0000-4000-b000-000000000a01', 'Analyst', now() + interval '6 hours', 'open');
insert into public.applications (id, job_id, student_id, resume_path, academics_snapshot) values
  ('00000000-0000-4000-c000-000000000a01', '00000000-0000-4000-d000-000000000a02', '00000000-0000-4000-a000-000000000a01', 'x/cv.pdf', '{}'),
  ('00000000-0000-4000-c000-000000000a02', '00000000-0000-4000-d000-000000000a02', '00000000-0000-4000-a000-000000000a02', 'y/cv.pdf', '{}');
update public.applications set status = 'shortlisted' where job_id = '00000000-0000-4000-d000-000000000a02';

do $$
begin
  if (select count(*) from public.notifications where user_id = '00000000-0000-4000-a000-000000000a03' and category = 'applications') <> 2 then
    raise exception 'FAIL 2a: company not told about new applicants';
  end if;
  if not exists (select 1 from public.notifications where user_id = '00000000-0000-4000-a000-000000000a01'
                 and title = 'Analyst: Shortlisted' and show_in_app and email_status = 'skipped') then
    raise exception 'FAIL 2b: student 1 not notified in-app';
  end if;
  if not exists (select 1 from public.notifications where user_id = '00000000-0000-4000-a000-000000000a02'
                 and title = 'Analyst: Shortlisted' and not show_in_app and email_status = 'pending') then
    raise exception 'FAIL 2c: preferences not respected (in-app off, email on)';
  end if;
end $$;

-- Reminders: registered event starting within 24h; job closing within 24h for
-- a verified eligible student who hasn't applied. Running twice adds nothing.
insert into public.event_registrations (event_id, student_id) values ('00000000-0000-4000-d000-000000000a01', '00000000-0000-4000-a000-000000000a01');
insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-a000-000000000a05', 'authenticated', 'authenticated', 'n-st3@plato.test', '{"account_type":"student"}', '{}', now(), now());
insert into public.student_academics (user_id, legal_name, department, graduation_date, cgpa, backlogs, status, verified_by_type, verified_at)
values ('00000000-0000-4000-a000-000000000a05', 'Three', 'CSE', '2027-06-30', 8, 0, 'verified', 'platform_admin', now());
do $$
declare before integer;
begin
  perform private.send_reminders();
  if not exists (select 1 from public.notifications where user_id = '00000000-0000-4000-a000-000000000a01' and dedupe_key = 'event-start-00000000-0000-4000-d000-000000000a01') then
    raise exception 'FAIL 3a: no event reminder';
  end if;
  if not exists (select 1 from public.notifications where user_id = '00000000-0000-4000-a000-000000000a05' and category = 'deadlines') then
    raise exception 'FAIL 3b: no job deadline reminder for an eligible student';
  end if;
  if exists (select 1 from public.notifications where user_id = '00000000-0000-4000-a000-000000000a01' and category = 'deadlines') then
    raise exception 'FAIL 3c: deadline reminder for a job already applied to';
  end if;
  select count(*) into before from public.notifications;
  perform private.send_reminders();
  if (select count(*) from public.notifications) <> before then raise exception 'FAIL 3d: reminders duplicated'; end if;
end $$;

-- RLS: own in-app inbox only; can mark read; cannot edit or create.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000a02","role":"authenticated"}', true);
do $$
begin
  if exists (select 1 from public.notifications) then
    raise exception 'FAIL 4a: in-app hidden notification visible (or someone else''s)';
  end if;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000a01","role":"authenticated"}', true);
do $$
begin
  if exists (select 1 from public.notifications where user_id <> auth.uid()) then raise exception 'FAIL 4b: sees others'' notifications'; end if;
  update public.notifications set read_at = now() where user_id = auth.uid();
  if not found then raise exception 'FAIL 4c: cannot mark as read'; end if;
  begin
    update public.notifications set title = 'forged' where user_id = auth.uid();
    raise exception 'FAIL 4d: edited a notification';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.notifications (user_id, category, title, dedupe_key) values (auth.uid(), 'events', 'x', 'x');
    raise exception 'FAIL 4e: created a notification';
  exception when insufficient_privilege then null;
  end;
  begin
    perform private.notify(auth.uid(), 'events', 'x', 'x', null, 'x');
    raise exception 'FAIL 4f: called notify';
  exception when insufficient_privilege then null;
  end;
  insert into public.notification_preferences (user_id, category, in_app, email) values (auth.uid(), 'events', true, true);
  begin
    insert into public.notification_preferences (user_id, category) values ('00000000-0000-4000-a000-000000000a02', 'events');
    raise exception 'FAIL 4g: changed someone else''s preferences';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
do $$
begin
  if not exists (select 1 from cron.job where jobname = 'plato-reminders') then
    raise exception 'FAIL 5a: reminder job not scheduled';
  end if;
end $$;

select 'ALL NOTIFICATION TESTS PASSED' as result;

rollback;
