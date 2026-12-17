-- =============================================================================
-- Phase 3 step 7: Notifications
--   notifications (in-app inbox + email queue), notification_preferences,
--   private.notify(), event-driven triggers, pg_cron reminders.
-- In-app by default; email optional per category (sent by the app when an
-- email provider is configured; otherwise marked 'skipped').
-- =============================================================================

create table public.notifications (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  category     text not null check (category in ('applications', 'verification', 'events', 'deadlines', 'invites', 'planner')),
  title        text not null check (char_length(title) <= 200),
  body         text not null default '' check (char_length(body) <= 1000),
  link         text check (link is null or link ~ '^/[^/]'),
  dedupe_key   text not null,
  show_in_app  boolean not null default true,
  email_status text not null default 'skipped' check (email_status in ('pending', 'sent', 'failed', 'skipped')),
  created_at   timestamptz not null default now(),
  read_at      timestamptz,
  unique (user_id, dedupe_key)
);
create index notifications_inbox_idx on public.notifications (user_id, created_at desc) where show_in_app;
create index notifications_email_queue_idx on public.notifications (created_at) where email_status = 'pending';
alter table public.notifications enable row level security;

create table public.notification_preferences (
  user_id  uuid not null references public.profiles (id) on delete cascade,
  category text not null check (category in ('applications', 'verification', 'events', 'deadlines', 'invites', 'planner')),
  in_app   boolean not null default true,
  email    boolean not null default false,
  primary key (user_id, category)
);
alter table public.notification_preferences enable row level security;

-- -----------------------------------------------------------------------------
-- The one way notifications are created (internal).
-- -----------------------------------------------------------------------------
create function private.notify(
  p_user uuid, p_category text, p_title text, p_body text, p_link text, p_dedupe text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_in_app boolean := true;
  v_email boolean := false;
begin
  if p_user is null then
    return;
  end if;
  select in_app, email into v_in_app, v_email
    from public.notification_preferences where user_id = p_user and category = p_category;
  v_in_app := coalesce(v_in_app, true);
  v_email := coalesce(v_email, false);
  if not v_in_app and not v_email then
    return;
  end if;
  insert into public.notifications (user_id, category, title, body, link, dedupe_key, show_in_app, email_status)
  values (p_user, p_category, left(p_title, 200), left(coalesce(p_body, ''), 1000), p_link, p_dedupe,
          v_in_app, case when v_email then 'pending' else 'skipped' end)
  on conflict (user_id, dedupe_key) do nothing;
end;
$$;
revoke all on function private.notify(uuid, text, text, text, text, text) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Triggers
-- -----------------------------------------------------------------------------
create function public.notify_application_changes()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_job public.jobs;
  v_company text;
  m record;
  v_label text;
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

  if new.status is distinct from old.status and new.status <> 'withdrawn' then
    v_label := initcap(new.status::text);
    perform private.notify(new.student_id, 'applications',
      v_job.title || ': ' || v_label,
      case new.status
        when 'selected' then 'Congratulations! ' || v_company || ' selected you.'
        when 'rejected' then v_company || ' decided not to move forward this time.'
        else 'Your application at ' || v_company || ' moved to ' || v_label || '.'
      end,
      '/student/applications', 'app-status-' || new.id || '-' || new.status);
  end if;
  return new;
end;
$$;
create trigger applications_notify after insert or update of status on public.applications
  for each row execute function public.notify_application_changes();

create function public.notify_approval_decision()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_is_org boolean := tg_table_name = 'organizations';
  m record;
  v_title text;
  v_body text;
begin
  if new.status is not distinct from old.status or new.status = 'pending' then
    return new;
  end if;
  v_title := case new.status
    when 'approved' then new.name || ' is verified'
    when 'rejected' then new.name || ' was not approved'
    else new.name || ' is suspended' end;
  v_body := case new.status
    when 'approved' then 'You can now ' || case when v_is_org then 'onboard students and staff.' else 'post jobs and add staff.' end
    else coalesce(new.rejection_reason, 'Please contact the Plato team.') end;
  for m in
    select user_id from public.org_members where v_is_org and organization_id = new.id
    union select user_id from public.company_members where not v_is_org and company_id = new.id
  loop
    perform private.notify(m.user_id, 'verification', v_title, v_body,
      case when new.status = 'approved' then case when v_is_org then '/org' else '/company' end else '/pending-verification' end,
      tg_table_name || '-status-' || new.id || '-' || new.status || '-' || extract(epoch from now())::bigint);
  end loop;
  return new;
end;
$$;
create trigger organizations_notify after update of status on public.organizations
  for each row execute function public.notify_approval_decision();
create trigger companies_notify after update of status on public.companies
  for each row execute function public.notify_approval_decision();

create function public.notify_document_decision()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status and new.status in ('approved', 'rejected') then
    perform private.notify(new.student_id, 'verification',
      case when new.status = 'approved' then 'Your academics are verified' else 'Your document was not accepted' end,
      case when new.status = 'approved' then 'You can now apply to jobs you are eligible for.'
           else coalesce(new.rejection_reason, 'Please upload a clearer document.') end,
      '/student/profile', 'doc-' || new.id || '-' || new.status);
  end if;
  return new;
end;
$$;
create trigger verification_documents_notify after update of status on public.verification_documents
  for each row execute function public.notify_document_decision();

create function public.notify_event_changes()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare r record;
begin
  if old.results_published_at is null and new.results_published_at is not null then
    for r in select student_id from public.event_registrations where event_id = new.id and status = 'registered' loop
      perform private.notify(r.student_id, 'events', 'Results are out: ' || new.title,
        'See how you did.', '/student/events/' || new.id, 'event-results-' || new.id);
    end loop;
  end if;
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    for r in select student_id from public.event_registrations where event_id = new.id and status = 'registered' loop
      perform private.notify(r.student_id, 'events', 'Cancelled: ' || new.title,
        'The organizer cancelled this event.', '/student/events/' || new.id, 'event-cancelled-' || new.id);
    end loop;
  end if;
  return new;
end;
$$;
create trigger events_notify after update of results_published_at, status on public.events
  for each row execute function public.notify_event_changes();

revoke execute on function public.notify_application_changes() from public, anon, authenticated;
revoke execute on function public.notify_approval_decision() from public, anon, authenticated;
revoke execute on function public.notify_document_decision() from public, anon, authenticated;
revoke execute on function public.notify_event_changes() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Scheduled reminders (pg_cron, every 15 minutes). Idempotent via dedupe keys.
-- -----------------------------------------------------------------------------
create function private.send_reminders()
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  r record;
  n integer := 0;
begin
  -- Registered events starting within 24 hours.
  for r in
    select e.id, e.title, reg.student_id
    from public.events e join public.event_registrations reg on reg.event_id = e.id and reg.status = 'registered'
    where e.status = 'published' and e.starts_at > now() and e.starts_at <= now() + interval '24 hours'
  loop
    perform private.notify(r.student_id, 'events', 'Starting soon: ' || r.title,
      'Your event starts within 24 hours.', '/student/events/' || r.id, 'event-start-' || r.id);
    n := n + 1;
  end loop;

  -- Open jobs closing within 24 hours: verified, eligible students who haven't applied.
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
  return n;
end;
$$;
revoke all on function private.send_reminders() from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.schedule('plato-reminders', '*/15 * * * *', 'select private.send_reminders()');

-- -----------------------------------------------------------------------------
-- Grants and policies
-- -----------------------------------------------------------------------------
revoke all on public.notifications, public.notification_preferences from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant select, insert, update on public.notification_preferences to authenticated;

create policy notifications_select on public.notifications
  for select to authenticated
  using (user_id = (select auth.uid()) and show_in_app);
create policy notifications_mark_read on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy notification_preferences_select on public.notification_preferences
  for select to authenticated using (user_id = (select auth.uid()));
create policy notification_preferences_insert on public.notification_preferences
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy notification_preferences_update on public.notification_preferences
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
