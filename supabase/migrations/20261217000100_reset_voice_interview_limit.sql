-- Keep all interview history and timers intact. Only the counting window moves.
create table private.voice_interview_resets (
  student_id uuid primary key references auth.users(id) on delete cascade,
  reset_at timestamptz not null
);
alter table private.voice_interview_resets enable row level security;
revoke all on private.voice_interview_resets from public, anon, authenticated;

create function public.reset_voice_interview_limit()
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('voice:' || v_uid, 0));
  insert into private.voice_interview_resets(student_id, reset_at)
  values (v_uid, clock_timestamp())
  on conflict (student_id) do update set reset_at = excluded.reset_at;
end;
$$;
revoke all on function public.reset_voice_interview_limit() from public, anon;
grant execute on function public.reset_voice_interview_limit() to authenticated;

create or replace function public.start_voice_interview(p_session_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_session public.interview_sessions;
  v_recent integer;
  v_start timestamptz;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  select * into v_session from public.interview_sessions
  where id = p_session_id and student_id = v_uid and mode = 'voice'
  for update;
  if not found then
    raise exception 'session not found';
  end if;
  if v_session.status <> 'in_progress' then
    raise exception 'session already finished';
  end if;

  if v_session.started_at is null then
    -- Serialize concurrent first starts and resets for this student.
    perform pg_advisory_xact_lock(hashtextextended('voice:' || v_uid, 0));
    v_start := clock_timestamp();
    select count(*) into v_recent from public.interview_sessions
    where student_id = v_uid and mode = 'voice'
      and started_at > greatest(
        v_start - interval '24 hours',
        (select reset_at from private.voice_interview_resets where student_id = v_uid)
      );
    if v_recent >= 5 then
      raise exception 'daily voice interview limit reached';
    end if;
    update public.interview_sessions set started_at = v_start
    where id = p_session_id returning * into v_session;
  elsif now() > v_session.started_at + make_interval(mins => v_session.duration_minutes + 5) then
    raise exception 'session expired';
  end if;

  return jsonb_build_object('started_at', v_session.started_at, 'duration_minutes', v_session.duration_minutes);
end;
$$;
