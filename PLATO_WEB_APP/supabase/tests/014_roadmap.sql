-- Roadmap: answers stay on the server, progress only via passing checks,
-- XP once, privacy of progress. Rolled back.
-- Success prints 'ALL ROADMAP TESTS PASSED'.

begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.email, u.meta::jsonb, '{}', now(), now()
from (values
  ('00000000-0000-4000-a000-000000000f01', 'r-st1@plato.test', '{"account_type":"student"}'),
  ('00000000-0000-4000-a000-000000000f02', 'r-st2@plato.test', '{"account_type":"student"}'),
  ('00000000-0000-4000-a000-000000000f03', 'r-co@plato.test',  '{"account_type":"company_staff"}')
) as u(id, email, meta);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000f01","role":"authenticated"}', true);

do $$
declare
  v_road uuid := (select id from public.roadmaps where slug = 'software-engineering');
  r jsonb;
  v_right jsonb := '{}';
  v_wrong jsonb := '{}';
  q record;
begin
  -- 1. Curriculum readable; answers are not.
  if (select count(*) from public.roadmap_lessons) < 20 then raise exception 'FAIL 1a: lessons not readable'; end if;
  if exists (select 1 from public.questions) then raise exception 'FAIL 1b: student can read the question bank'; end if;
  if exists (select 1 from public.topic_check('dsa.complexity') t where t.options::text like '%correct%') then
    raise exception 'FAIL 1c: check leaks answers';
  end if;
  if (select count(*) from public.topic_check('dsa.complexity')) <> 3 then raise exception 'FAIL 1d: wrong question count'; end if;

  -- 2. Students may self-mark ('self', no XP) but never fake a passed check.
  begin
    insert into public.lesson_progress (student_id, lesson_id, source)
    values (auth.uid(), (select id from public.roadmap_lessons where topic_id = 'dsa.complexity' limit 1), 'check');
    raise exception 'FAIL 2a: student inserted a passed check directly';
  exception when insufficient_privilege then null;
  end;
  insert into public.lesson_progress (student_id, lesson_id, source)
  select auth.uid(), id, 'self' from public.roadmap_lessons where topic_id = 'dsa.hashing';
  if exists (select 1 from public.xp_ledger where user_id = auth.uid()) then raise exception 'FAIL 2b: self-mark earned XP'; end if;
  begin
    update public.lesson_progress set source = 'check' where student_id = auth.uid();
    if exists (select 1 from public.lesson_progress where source = 'check') then raise exception 'FAIL 2c: self-mark upgraded'; end if;
  end;

  insert into public.student_roadmaps (student_id, roadmap_id) values (auth.uid(), v_road);

  -- Build right and wrong answer sets (as the owner would know them).
  reset role;
  for q in select id, correct_index from public.questions where topic_id = 'dsa.complexity' loop
    v_right := v_right || jsonb_build_object(q.id::text, q.correct_index);
    v_wrong := v_wrong || jsonb_build_object(q.id::text, (q.correct_index + 1) % 4);
  end loop;
  set local role authenticated;

  -- 3. Failing: no progress, mastery low, answers revealed afterwards.
  r := public.submit_topic_check('dsa.complexity', v_wrong);
  if (r->>'passed')::boolean or (r->>'score')::int <> 0 then raise exception 'FAIL 3a: %', r; end if;
  if jsonb_array_length(r->'results') <> 3 or (r->'results'->0->>'correct') is null then raise exception 'FAIL 3b: results missing'; end if;
  if exists (select 1 from public.lesson_progress where source = 'check') then raise exception 'FAIL 3c: failed check completed a lesson'; end if;
  if (select score from public.topic_mastery where topic_id = 'dsa.complexity') <> 0 then raise exception 'FAIL 3d: mastery'; end if;

  -- 4. Passing completes the lesson and awards XP once.
  r := public.submit_topic_check('dsa.complexity', v_right);
  if not (r->>'passed')::boolean or (r->>'lessons_completed')::int < 1 then raise exception 'FAIL 4a: %', r; end if;
  if (r->>'xp_awarded')::int <> 25 or (r->>'xp_total')::int <> 25 then raise exception 'FAIL 4e: xp report %', r; end if;
  r := public.submit_topic_check('dsa.complexity', v_right);
  if (r->>'lessons_completed')::int <> 0 then raise exception 'FAIL 4b: lesson completed twice'; end if;
  if (r->>'xp_awarded')::int <> 0 then raise exception 'FAIL 4f: repeat reported XP %', r; end if;
  if (select count(*) from public.xp_ledger where user_id = auth.uid()) <> 2 then
    raise exception 'FAIL 4c: expected 2 XP rows (lesson + topic), got %', (select count(*) from public.xp_ledger where user_id = auth.uid());
  end if;
  if (select score from public.topic_mastery where topic_id = 'dsa.complexity') <= 0.5 then raise exception 'FAIL 4d: mastery not raised'; end if;

  -- 5. Garbage input is refused.
  begin
    perform public.submit_topic_check('dsa.complexity', '[1,2]'::jsonb);
    raise exception 'FAIL 5a: array answers accepted';
  exception when invalid_parameter_value then null;
  end;
end $$;

-- 6. Another student sees none of it.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000f02","role":"authenticated"}', true);
do $$
begin
  if exists (select 1 from public.lesson_progress) or exists (select 1 from public.topic_mastery)
     or exists (select 1 from public.topic_check_attempts) or exists (select 1 from public.student_roadmaps) then
    raise exception 'FAIL 6a: another student sees progress';
  end if;
end $$;

-- 7. Non-students get no questions and cannot submit.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000f03","role":"authenticated"}', true);
do $$
begin
  if exists (select 1 from public.topic_check('dsa.complexity')) then raise exception 'FAIL 7a: company sees a check'; end if;
  begin
    perform public.submit_topic_check('dsa.complexity', '{}'::jsonb);
    raise exception 'FAIL 7b: company submitted a check';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.student_roadmaps (student_id, roadmap_id)
    values (auth.uid(), (select id from public.roadmaps where slug = 'software-engineering'));
    raise exception 'FAIL 7c: company started a roadmap';
  exception when insufficient_privilege then null;
  end;
end $$;

select 'ALL ROADMAP TESTS PASSED' as result;

rollback;
