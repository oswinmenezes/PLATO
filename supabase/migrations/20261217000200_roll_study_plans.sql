-- The watermark freezes completed history even after daily preferences rotate.
alter table public.study_plans add column rolled_through date;

create function private.rebalance_plan(
  original jsonb, first_day date, today date, budget integer,
  days_off jsonb, done jsonb, last_day date
) returns jsonb language plpgsql immutable set search_path = '' as $$
declare
  entry jsonb;
  task jsonb;
  pending jsonb := '[]';
  slots jsonb := '{}';
  target date := today;
  scheduled date;
  mins integer;
  result jsonb;
  missed boolean := false;
begin
  -- Keep history, completed work and upcoming deadlines in their existing slots.
  for entry in select value from jsonb_array_elements(original->'days') order by value->>'day' loop
    scheduled := (entry->>'day')::date;
    for task in select value from jsonb_array_elements(entry->'tasks') loop
      if scheduled < first_day or done ? (task->>'id')
         or (scheduled >= today and task->>'source' = 'deadline') then
        slots := jsonb_set(slots, array[scheduled::text],
          coalesce(slots->scheduled::text, '[]') || task);
      else
        missed := missed or scheduled < today;
        pending := pending || task;
      end if;
    end loop;
  end loop;
  if not missed then return original; end if;

  -- Oldest work first. A single long task gets its own day. A neighbouring
  -- plan is a hard boundary, so any excess stays visible as over budget.
  while last_day >= today and days_off ? last_day::text loop
    last_day := last_day - 1;
  end loop;
  if last_day < today then return original; end if;
  for task in select value from jsonb_array_elements(pending) loop
    while target < last_day loop
      if not (days_off ? target::text) then
        select coalesce(sum((value->>'minutes')::integer), 0) into mins
        from jsonb_array_elements(slots->target::text);
        exit when mins = 0 or mins + (task->>'minutes')::integer <= budget;
      end if;
      target := target + 1;
    end loop;
    -- Preserve the id used for checklist completion and XP.
    slots := jsonb_set(slots, array[target::text],
      coalesce(slots->target::text, '[]') || (task || jsonb_build_object('day', target)));
  end loop;

  select jsonb_agg(jsonb_build_object('day', key, 'tasks', value,
    'minutes', total, 'overBudget', total > budget) order by key)
  into result
  from jsonb_each(slots) s
  cross join lateral (
    select sum((t->>'minutes')::integer) as total from jsonb_array_elements(s.value) t
  ) m;
  return original || jsonb_build_object('days', result,
    'finishBy', greatest((original->>'finishBy')::date, target));
end;
$$;

create function private.roll_study_plans(student uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  row_plan record;
  completed jsonb;
  revised jsonb;
  boundary date;
  first_day date;
  finish date;
begin
  for row_plan in
    select sp.*, p.timezone, local_day, st.career_prefs as prefs
    from public.study_plans sp join public.profiles p on p.id = sp.user_id
    left join public.student_profiles st on st.user_id = sp.user_id
    cross join lateral (select (now() at time zone p.timezone)::date as local_day) d
    where (student is null or sp.user_id = student)
      and sp.start_date < local_day
      and (sp.finish_by >= local_day - 1 or sp.rolled_through < sp.finish_by)
      and coalesce(sp.rolled_through, sp.start_date - 1) < local_day - 1
    for update of sp
  loop
    first_day := coalesce(row_plan.rolled_through + 1, row_plan.start_date);
    select coalesce(min(start_date) - 1, date '9999-12-31') into boundary
    from public.study_plans where user_id = row_plan.user_id and start_date > row_plan.finish_by;

    -- Daily checkmarks include work completed after hitting the XP cap.
    select coalesce(jsonb_agg(t->>'id'), '[]') into completed
    from jsonb_array_elements(row_plan.plan->'days') d
    cross join lateral jsonb_array_elements(d->'tasks') t
    where (d->>'day')::date between first_day and row_plan.local_day and (
      (row_plan.prefs->>'checklist_plan_day' = d->>'day'
        and (row_plan.prefs->'checklist_plan_done') ? (row_plan.id::text || ':' || (t->>'id')))
      or (row_plan.prefs->>'checklist_day' = d->>'day'
        and (row_plan.prefs->'checklist_done') ? (t->>'lessonId'))
      or exists (select 1 from public.xp_ledger x where x.user_id = row_plan.user_id
        and x.ref_type = 'study_plan_task' and x.ref_id = row_plan.id::text || ':' || (t->>'id'))
      or exists (select 1 from public.lesson_progress l where l.student_id = row_plan.user_id
        and l.lesson_id::text = t->>'lessonId'
        and (l.completed_at at time zone row_plan.timezone)::date = (d->>'day')::date)
    );

    revised := private.rebalance_plan(row_plan.plan, first_day, row_plan.local_day,
      row_plan.daily_minutes, row_plan.request->'unavailableDates', completed, boundary);
    finish := (revised->>'finishBy')::date;
    update public.study_plans set plan = revised, finish_by = finish,
      request = request || jsonb_build_object('finishBy', finish),
      rolled_through = row_plan.local_day - 1
    where id = row_plan.id;
  end loop;
end;
$$;
revoke all on function private.roll_study_plans(uuid) from public, anon, authenticated;

-- Also catch up immediately when the app opens before the midnight job runs.
create function public.refresh_study_plans() returns void
language sql security definer set search_path = '' as $$
  select private.roll_study_plans(auth.uid()) where auth.uid() is not null;
$$;
revoke all on function public.refresh_study_plans() from public, anon;
grant execute on function public.refresh_study_plans() to authenticated;
select cron.schedule('roll-study-plans', '*/15 * * * *', 'select private.roll_study_plans()');
