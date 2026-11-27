-- Phase 3 step 8: scheduled assessments/interviews for the placement calendar.
-- Companies can attach a date/time when moving an application to Assessment
-- or Interview (or reschedule it). Students see it on their calendar, in the
-- notification, and get a reminder 24 hours before.

alter table public.applications add column scheduled_at timestamptz;
comment on column public.applications.scheduled_at is
  'When the current Assessment/Interview stage takes place (null = not scheduled).';
create index applications_scheduled_idx on public.applications (scheduled_at) where scheduled_at is not null;

drop function public.set_application_status(uuid, public.application_status, text);

create function public.set_application_status(
  p_application_id uuid,
  p_status public.application_status,
  p_note text default null,
  p_scheduled_at timestamptz default null)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_app public.applications;
  v_company uuid;
  v_order constant public.application_status[] := array['applied', 'shortlisted', 'assessment', 'interview', 'selected']::public.application_status[];
  v_schedulable boolean := p_status in ('assessment', 'interview');
begin
  select a.* into v_app from public.applications a where a.id = p_application_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'message', 'Application not found.');
  end if;
  select company_id into v_company from public.jobs where id = v_app.job_id;
  if not private.can_manage_job(v_company) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_app.status in ('selected', 'rejected', 'withdrawn') then
    return jsonb_build_object('ok', false, 'message', 'This application is closed.');
  end if;
  if p_status = 'withdrawn' then
    return jsonb_build_object('ok', false, 'message', 'Choose a different stage.');
  end if;
  if p_scheduled_at is not null and not v_schedulable then
    return jsonb_build_object('ok', false, 'message', 'Only assessments and interviews can be scheduled.');
  end if;
  if p_scheduled_at is not null and p_scheduled_at < now() - interval '1 hour' then
    return jsonb_build_object('ok', false, 'message', 'Choose a date in the future.');
  end if;

  if p_status = v_app.status then
    -- Same stage: only a (re)schedule is allowed.
    if not v_schedulable or p_scheduled_at is not distinct from v_app.scheduled_at then
      return jsonb_build_object('ok', false, 'message', 'Choose a different stage.');
    end if;
    update public.applications set scheduled_at = p_scheduled_at where id = v_app.id;
    perform public.audit_write('application.rescheduled', 'application', v_app.id::text,
      jsonb_build_object('scheduled_at', v_app.scheduled_at), jsonb_build_object('scheduled_at', p_scheduled_at),
      nullif(trim(p_note), ''));
    return jsonb_build_object('ok', true, 'message', 'Schedule updated.');
  end if;

  if p_status <> 'rejected' and array_position(v_order, p_status) < array_position(v_order, v_app.status) then
    return jsonb_build_object('ok', false, 'message', 'Applications can only move forward.');
  end if;

  update public.applications
     set status = p_status, status_changed_at = now(),
         scheduled_at = case when v_schedulable then p_scheduled_at end
   where id = v_app.id;
  insert into public.application_status_history (application_id, from_status, to_status, note, changed_by)
  values (v_app.id, v_app.status, p_status, nullif(trim(p_note), ''), v_uid);
  perform public.audit_write('application.status_changed', 'application', v_app.id::text,
    jsonb_build_object('status', v_app.status), jsonb_build_object('status', p_status, 'scheduled_at', p_scheduled_at),
    nullif(trim(p_note), ''));
  return jsonb_build_object('ok', true, 'message', 'Status updated.');
end;
$$;
revoke execute on function public.set_application_status(uuid, public.application_status, text, timestamptz) from public, anon;
grant execute on function public.set_application_status(uuid, public.application_status, text, timestamptz) to authenticated;

-- Notifications now include the scheduled time (in the student's timezone)
-- and fire again when it changes.
create or replace function public.notify_application_changes()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_job public.jobs;
  v_company text;
  v_tz text;
  m record;
  v_label text;
  v_when text;
begin
  select * into v_job from public.jobs where id = new.job_id;
  select name into v_company from public.companies where id = v_job.company_id;

  if tg_op = 'INSERT' then
    for m in select user_id from public.company_members where company_id = v_job.company_id loop
      perform private.notify(m.user_id, 'applications', 'New applicant: ' || v_job.title,
        'A verified student applied to ' || v_job.title || '.', '/company/jobs/' || v_job.id, 'app-new-' || new.id);
    end loop;
    return new;
  end if;

  select timezone into v_tz from public.profiles where id = new.student_id;
  v_when := case when new.scheduled_at is not null
    then to_char(new.scheduled_at at time zone coalesce(v_tz, 'Asia/Kolkata'), 'DD Mon YYYY, HH12:MI AM') end;

  if new.status is distinct from old.status and new.status <> 'withdrawn' then
    v_label := initcap(new.status::text);
    perform private.notify(new.student_id, 'applications',
      v_job.title || ': ' || v_label,
      case new.status
        when 'selected' then 'Congratulations! ' || v_company || ' selected you.'
        when 'rejected' then v_company || ' decided not to move forward this time.'
        else 'Your application at ' || v_company || ' moved to ' || v_label
             || coalesce(', scheduled for ' || v_when, '') || '.'
      end,
      '/student/applications', 'app-status-' || new.id || '-' || new.status);
  elsif new.status = old.status and new.scheduled_at is distinct from old.scheduled_at and new.scheduled_at is not null then
    perform private.notify(new.student_id, 'applications',
      v_job.title || ': ' || initcap(new.status::text) || ' rescheduled',
      v_company || ' moved it to ' || v_when || '.',
      '/student/calendar', 'app-resched-' || new.id || '-' || extract(epoch from new.scheduled_at)::bigint);
  end if;
  return new;
end;
$$;
drop trigger applications_notify on public.applications;
create trigger applications_notify after insert or update of status, scheduled_at on public.applications
  for each row execute function public.notify_application_changes();
revoke execute on function public.notify_application_changes() from public, anon, authenticated;

-- Reminders also cover scheduled assessments/interviews.
create or replace function private.send_reminders()
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  r record;
  n integer := 0;
begin
  for r in
    select e.id, e.title, reg.student_id
    from public.events e join public.event_registrations reg on reg.event_id = e.id and reg.status = 'registered'
    where e.status = 'published' and e.starts_at > now() and e.starts_at <= now() + interval '24 hours'
  loop
    perform private.notify(r.student_id, 'events', 'Starting soon: ' || r.title,
      'Your event starts within 24 hours.', '/student/events/' || r.id, 'event-start-' || r.id);
    n := n + 1;
  end loop;

  for r in
    select j.id, j.title, a.user_id
    from public.jobs j
    cross join public.student_academics a
    where j.status = 'open' and j.apply_deadline > now() and j.apply_deadline <= now() + interval '24 hours'
      and a.status = 'verified' and a.user_id is not null
      and not exists (select 1 from public.applications x where x.job_id = j.id and x.student_id = a.user_id)
      and (private.job_eligibility(j, a.user_id) ->> 'eligible')::boolean
  loop
    perform private.notify(r.user_id, 'deadlines', 'Closing soon: ' || r.title,
      'Applications close within 24 hours and you are eligible.', '/student/jobs/' || r.id, 'job-deadline-' || r.id);
    n := n + 1;
  end loop;

  for r in
    select a.id, a.student_id, a.status, a.scheduled_at, j.title
    from public.applications a join public.jobs j on j.id = a.job_id
    where a.status in ('assessment', 'interview')
      and a.scheduled_at > now() and a.scheduled_at <= now() + interval '24 hours'
  loop
    perform private.notify(r.student_id, 'applications', 'Coming up: ' || r.title || ' (' || r.status::text || ')',
      'Your ' || r.status::text || ' is within 24 hours. Check the details and be ready.',
      '/student/calendar', 'app-sched-' || r.id || '-' || extract(epoch from r.scheduled_at)::bigint);
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke all on function private.send_reminders() from public, anon, authenticated;
