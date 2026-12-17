-- Move existing tasks under a row lock so clearing a date cannot discard work
-- or reset the rollover watermark. Only the owner can change the schedule.
create function public.clear_study_plan_day(p_plan_id uuid, p_day date)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  student uuid := auth.uid();
  saved public.study_plans;
  local_day date;
  prefs jsonb;
  completed jsonb;
  days_off jsonb;
  boundary date;
  revised jsonb;
begin
  select * into strict saved from public.study_plans
    where id = p_plan_id and user_id = student for update;
  select (now() at time zone p.timezone)::date, st.career_prefs
    into strict local_day, prefs
    from public.profiles p left join public.student_profiles st on st.user_id = p.id
    where p.id = student and p.account_type = 'student';
  if p_day is null or p_day < local_day or p_day not between saved.start_date and saved.finish_by then
    raise exception 'invalid study day';
  end if;

  select coalesce(jsonb_agg(t->>'id'), '[]') into completed
    from jsonb_array_elements(saved.plan->'days') d
    cross join lateral jsonb_array_elements(d->'tasks') t
    where d->>'day' = p_day::text and (
      (prefs->>'checklist_plan_day' = p_day::text
       and (prefs->'checklist_plan_done') ? (saved.id::text || ':' || (t->>'id')))
      or (prefs->>'checklist_day' = p_day::text
       and (prefs->'checklist_done') ? (t->>'lessonId'))
    );
  select coalesce(min(start_date) - 1, date '9999-12-31') into boundary
    from public.study_plans where user_id = student and start_date > saved.finish_by;
  days_off := coalesce(saved.request->'unavailableDates', '[]');
  if days_off ? p_day::text then return to_jsonb(saved); end if;
  days_off := days_off || jsonb_build_array(p_day);
  revised := private.rebalance_plan(saved.plan, p_day, p_day + 1,
    saved.daily_minutes, days_off, completed, boundary);
  if revised = saved.plan then
    if exists (
      select 1 from jsonb_array_elements(saved.plan->'days') d
      cross join lateral jsonb_array_elements(d->'tasks') t
      where d->>'day' = p_day::text and not (completed ? (t->>'id'))
    ) then raise exception 'no later study day'; end if;
    raise exception 'no pending tasks';
  end if;
  update public.study_plans
    set plan = revised || jsonb_build_object('unavailableDates', days_off),
        finish_by = (revised->>'finishBy')::date,
        request = request || jsonb_build_object('finishBy', revised->'finishBy', 'unavailableDates', days_off)
    where id = saved.id returning * into saved;
  return to_jsonb(saved);
end;
$$;
revoke all on function public.clear_study_plan_day(uuid, date) from public, anon;
grant execute on function public.clear_study_plan_day(uuid, date) to authenticated;
