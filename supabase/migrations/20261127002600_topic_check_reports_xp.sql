-- submit_topic_check also reports the XP it actually added (0 on repeats or
-- when the daily cap is reached) and the new total, for the '+XP' animation.

create or replace function public.submit_topic_check(p_topic text, p_answers jsonb)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid     uuid := (select auth.uid());
  v_total   integer;
  v_score   integer;
  v_passed  boolean;
  v_results jsonb;
  v_new     integer := 0;
  v_before  bigint;
  v_xp      bigint := 0;
begin
  if v_uid is null or (select account_type from public.profiles where id = v_uid) is distinct from 'student' then
    raise exception 'students only' using errcode = '42501';
  end if;
  if jsonb_typeof(p_answers) is distinct from 'object' then
    raise exception 'answers must be an object' using errcode = '22023';
  end if;
  if (select count(*) from public.topic_check_attempts
      where student_id = v_uid and created_at > now() - interval '1 hour') >= 60 then
    raise exception 'too many attempts, try again later' using errcode = '54000';
  end if;

  select count(*),
         count(*) filter (where (p_answers ->> q.id::text) ~ '^\d+$' and (p_answers ->> q.id::text)::integer = q.correct_index),
         coalesce(jsonb_agg(jsonb_build_object(
           'id', q.id,
           'chosen', case when (p_answers ->> q.id::text) ~ '^\d+$' then (p_answers ->> q.id::text)::integer end,
           'correct', q.correct_index,
           'explanation', q.explanation) order by q.id), '[]')
    into v_total, v_score, v_results
  from public.questions q
  where q.topic_id = p_topic and q.validation_status = 'validated';

  if v_total = 0 then
    raise exception 'no check for this topic' using errcode = 'P0002';
  end if;
  v_passed := v_score * 3 >= v_total * 2;

  insert into public.topic_check_attempts (student_id, topic_id, score, total, passed, answers)
  values (v_uid, p_topic, v_score, v_total, v_passed, p_answers);
  perform private.record_topic_signal(v_uid, p_topic, v_score::numeric / v_total, 'topic_check');

  select coalesce(sum(points), 0) into v_before from public.xp_ledger where user_id = v_uid;
  if v_passed then
    with up as (
      insert into public.lesson_progress (student_id, lesson_id, source)
      select v_uid, l.id, 'check' from public.roadmap_lessons l where l.topic_id = p_topic
      on conflict (student_id, lesson_id) do update
        set source = 'check', completed_at = now()
        where public.lesson_progress.source = 'self'
      returning 1
    )
    select count(*) into v_new from up;
    perform private.award_xp(v_uid, 'roadmap_lesson_completed', 'roadmap_topic', p_topic);
    perform private.award_xp(v_uid, 'topic_check_passed', 'topic', p_topic);
    select coalesce(sum(points), 0) - v_before into v_xp from public.xp_ledger where user_id = v_uid;
  end if;

  return jsonb_build_object('score', v_score, 'total', v_total, 'passed', v_passed,
                            'lessons_completed', v_new, 'xp_awarded', v_xp,
                            'xp_total', v_before + v_xp, 'results', v_results);
end;
$$;
