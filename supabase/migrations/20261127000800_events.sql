-- =============================================================================
-- Phase 3 step 3: Events
--   events, event_registrations, event_results
-- Shared model (PLAN.md "Contests and assessments"): kind, owner_type/owner_id,
-- window, recurrence. Authoring tools arrive in Phase 6; for now Plato admins
-- (and, in the database, approved org staff for their own college) can create
-- events and upload results manually.
-- =============================================================================

create type public.event_kind as enum ('mcq_contest', 'mock_session', 'other');
create type public.event_owner_type as enum ('platform', 'org', 'company');
create type public.event_status as enum ('draft', 'published', 'cancelled');
create type public.registration_status as enum ('registered', 'cancelled');

create table public.events (
  id                     uuid primary key default gen_random_uuid(),
  title                  text not null check (char_length(trim(title)) between 3 and 140),
  description            text not null default '' check (char_length(description) <= 5000),
  kind                   public.event_kind not null default 'other',
  owner_type             public.event_owner_type not null default 'platform',
  owner_id               uuid,                                   -- org/company id; null for platform
  domains                text[] not null default '{}',
  mode                   text not null default 'online' check (mode in ('online', 'offline')),
  location               text check (char_length(location) <= 300),
  join_url               text check (join_url is null or join_url ~* '^https://'),
  starts_at              timestamptz not null,
  ends_at                timestamptz not null,
  registration_closes_at timestamptz not null,
  capacity               integer check (capacity is null or capacity > 0),
  registered_count       integer not null default 0 check (registered_count >= 0),
  recurrence             text,                                   -- Phase 6
  status                 public.event_status not null default 'draft',
  results_published_at   timestamptz,
  created_by             uuid references public.profiles (id) on delete set null,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  constraint events_window check (ends_at > starts_at),
  constraint events_registration_window check (registration_closes_at <= starts_at),
  constraint events_owner check ((owner_type = 'platform') = (owner_id is null))
);
create index events_listing_idx on public.events (status, starts_at);
create index events_owner_idx on public.events (owner_type, owner_id);
create index events_created_by_idx on public.events (created_by);
alter table public.events enable row level security;
create trigger events_updated_at before update on public.events
  for each row execute function public.set_updated_at();

create table public.event_registrations (
  id            uuid primary key default gen_random_uuid(),
  event_id      uuid not null references public.events (id) on delete cascade,
  student_id    uuid not null references public.profiles (id) on delete cascade,
  status        public.registration_status not null default 'registered',
  registered_at timestamptz not null default now(),
  cancelled_at  timestamptz,
  unique (event_id, student_id)
);
create index event_registrations_student_idx on public.event_registrations (student_id, status);
alter table public.event_registrations enable row level security;

create table public.event_results (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references public.events (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  rank       integer check (rank is null or rank > 0),
  score      numeric(8, 2),
  remarks    text check (char_length(remarks) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, student_id)
);
create index event_results_student_idx on public.event_results (student_id);
alter table public.event_results enable row level security;
create trigger event_results_updated_at before update on public.event_results
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------
-- Can the caller manage (create/edit/upload results for) this owner's events?
create function private.can_manage_events(p_owner_type public.event_owner_type, p_owner_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select case p_owner_type
    when 'platform' then private.is_platform_admin()
    when 'org' then private.is_platform_admin()
      or (private.is_org_staff_of(p_owner_id) and private.org_is_approved(p_owner_id))
    when 'company' then private.is_platform_admin()
      or (private.is_company_staff_of(p_owner_id) and private.company_is_approved(p_owner_id))
  end;
$$;

-- Can the caller (a student) see this event? Platform/company events: all
-- students. College events: only that college's active students.
create function private.event_audience_includes_me(p_owner_type public.event_owner_type, p_owner_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select case p_owner_type
    when 'org' then private.is_active_student_of(p_owner_id)
    else (select account_type from public.profiles where id = (select auth.uid())) = 'student'
  end;
$$;

revoke all on function private.can_manage_events(public.event_owner_type, uuid) from public, anon;
revoke all on function private.event_audience_includes_me(public.event_owner_type, uuid) from public, anon;
grant execute on function private.can_manage_events(public.event_owner_type, uuid) to authenticated;
grant execute on function private.event_audience_includes_me(public.event_owner_type, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Guards
-- -----------------------------------------------------------------------------
-- Owners cannot forge counters, ownership or result publication timing.
create function public.events_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.registered_count := 0;
    new.created_by := (select auth.uid());
    new.results_published_at := null;
    return new;
  end if;
  if new.registered_count is distinct from old.registered_count then
    raise exception 'registered_count is maintained by the system' using errcode = '42501';
  end if;
  if (new.owner_type, new.owner_id, new.created_by) is distinct from (old.owner_type, old.owner_id, old.created_by) then
    raise exception 'event ownership cannot be changed' using errcode = '42501';
  end if;
  if old.status = 'cancelled' and new.status <> 'cancelled' then
    raise exception 'a cancelled event cannot be reopened' using errcode = '23514';
  end if;
  if new.status is distinct from old.status then
    perform private.audit('event.status_changed', 'event', new.id::text,
      jsonb_build_object('status', old.status), jsonb_build_object('status', new.status), null);
  end if;
  if new.results_published_at is distinct from old.results_published_at then
    if new.results_published_at is not null and now() < old.ends_at then
      raise exception 'results can be published only after the event ends' using errcode = '23514';
    end if;
    perform private.audit('event.results_published', 'event', new.id::text, null,
      jsonb_build_object('results_published_at', new.results_published_at), null);
  end if;
  return new;
end;
$$;
create trigger events_guard before insert or update on public.events
  for each row execute function public.events_guard();

-- Results only for people who registered.
create function public.event_results_guard()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.event_registrations
                 where event_id = new.event_id and student_id = new.student_id and status = 'registered') then
    raise exception 'results can only be recorded for registered participants' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger event_results_guard before insert or update on public.event_results
  for each row execute function public.event_results_guard();

-- -----------------------------------------------------------------------------
-- Register / cancel (atomic capacity check, counter maintained here)
-- -----------------------------------------------------------------------------
create function public.register_for_event(p_event_id uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_event public.events;
  v_reg public.event_registrations;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  select * into v_event from public.events where id = p_event_id for update;
  if not found or v_event.status <> 'published'
     or not private.event_audience_includes_me(v_event.owner_type, v_event.owner_id) then
    return jsonb_build_object('ok', false, 'message', 'This event is not open to you.');
  end if;
  if now() >= v_event.registration_closes_at then
    return jsonb_build_object('ok', false, 'message', 'Registration for this event has closed.');
  end if;

  select * into v_reg from public.event_registrations where event_id = p_event_id and student_id = v_uid for update;
  if found and v_reg.status = 'registered' then
    return jsonb_build_object('ok', true, 'message', 'You are already registered.');
  end if;
  if v_event.capacity is not null and v_event.registered_count >= v_event.capacity then
    return jsonb_build_object('ok', false, 'message', 'This event is full.');
  end if;

  if found then
    update public.event_registrations
       set status = 'registered', registered_at = now(), cancelled_at = null
     where id = v_reg.id;
  else
    insert into public.event_registrations (event_id, student_id) values (p_event_id, v_uid);
  end if;
  update public.events set registered_count = registered_count + 1 where id = p_event_id;
  return jsonb_build_object('ok', true, 'message', 'You are registered.');
end;
$$;

create function public.cancel_event_registration(p_event_id uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_event public.events;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  select * into v_event from public.events where id = p_event_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'message', 'Event not found.');
  end if;
  if now() >= v_event.starts_at then
    return jsonb_build_object('ok', false, 'message', 'The event has already started.');
  end if;
  update public.event_registrations
     set status = 'cancelled', cancelled_at = now()
   where event_id = p_event_id and student_id = v_uid and status = 'registered';
  if found then
    update public.events set registered_count = greatest(registered_count - 1, 0) where id = p_event_id;
  end if;
  return jsonb_build_object('ok', true, 'message', 'Your registration is cancelled.');
end;
$$;

-- -----------------------------------------------------------------------------
-- Grants and policies
-- -----------------------------------------------------------------------------
revoke all on public.events, public.event_registrations, public.event_results from anon, authenticated;
grant select, insert, update on public.events to authenticated;
grant select on public.event_registrations to authenticated;
grant select, insert, update, delete on public.event_results to authenticated;

revoke execute on function public.events_guard() from public, anon, authenticated;
revoke execute on function public.event_results_guard() from public, anon, authenticated;
revoke execute on function public.register_for_event(uuid) from public, anon;
revoke execute on function public.cancel_event_registration(uuid) from public, anon;
grant execute on function public.register_for_event(uuid) to authenticated;
grant execute on function public.cancel_event_registration(uuid) to authenticated;

-- events: audience sees published/cancelled events; managers see all of theirs.
create policy events_select on public.events
  for select to authenticated
  using (
    (status <> 'draft' and private.event_audience_includes_me(owner_type, owner_id))
    or private.can_manage_events(owner_type, owner_id)
  );
create policy events_insert on public.events
  for insert to authenticated
  with check (private.can_manage_events(owner_type, owner_id));
create policy events_update on public.events
  for update to authenticated
  using (private.can_manage_events(owner_type, owner_id))
  with check (private.can_manage_events(owner_type, owner_id));

-- registrations: own rows; event managers see their events' participants.
create policy event_registrations_select on public.event_registrations
  for select to authenticated
  using (
    student_id = (select auth.uid())
    or exists (select 1 from public.events e
               where e.id = event_id and private.can_manage_events(e.owner_type, e.owner_id))
  );

-- results: managers write; a student sees their own once published.
create policy event_results_select on public.event_results
  for select to authenticated
  using (
    exists (select 1 from public.events e
            where e.id = event_id
              and (private.can_manage_events(e.owner_type, e.owner_id)
                   or (student_id = (select auth.uid()) and e.results_published_at is not null)))
  );
create policy event_results_write on public.event_results
  for all to authenticated
  using (exists (select 1 from public.events e where e.id = event_id and private.can_manage_events(e.owner_type, e.owner_id)))
  with check (exists (select 1 from public.events e where e.id = event_id and private.can_manage_events(e.owner_type, e.owner_id)));

-- Managers need participants' names.
create function private.is_event_participant_for_manager(p_student uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.event_registrations r
    join public.events e on e.id = r.event_id
    where r.student_id = p_student and private.can_manage_events(e.owner_type, e.owner_id)
  );
$$;
revoke all on function private.is_event_participant_for_manager(uuid) from public, anon;
grant execute on function private.is_event_participant_for_manager(uuid) to authenticated;

create policy profiles_select_event_participants on public.profiles
  for select to authenticated
  using (private.is_event_participant_for_manager(id));
