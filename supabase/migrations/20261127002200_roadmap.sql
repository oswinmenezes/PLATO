-- Phase 5 step 1: Career roadmap.
--
--   topics            stable taxonomy IDs (dsa.recursion) shared by roadmap,
--                     quizzes and interviews
--   questions         MCQ bank. Correct answers never reach the client: no
--                     student policy, served only through topic_check().
--   roadmaps / roadmap_milestones / roadmap_lessons   curriculum
--   student_roadmaps  which roadmap a student follows (one active)
--   lesson_progress   a lesson completes only by passing its topic check
--   topic_check_attempts, topic_mastery   results; mastery drives "weak topics"
--                     and later the planner, quizzes and interviews.

create type public.question_source as enum ('verified', 'ai_generated');
create type public.question_validation as enum ('pending', 'validated', 'rejected');

create table public.topics (
  id          text primary key check (id ~ '^[a-z][a-z0-9_]*(\.[a-z0-9_]+)*$'),
  parent_id   text references public.topics (id),
  domain      text not null,
  name        text not null,
  description text
);
alter table public.topics enable row level security;
create policy topics_select on public.topics for select to authenticated using (true);

create table public.roadmaps (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique,
  domain       text not null,
  title        text not null,
  description  text not null,
  is_published boolean not null default false,
  created_at   timestamptz not null default now()
);
alter table public.roadmaps enable row level security;
create policy roadmaps_select on public.roadmaps for select to authenticated
  using (is_published or private.is_platform_admin());

create table public.roadmap_milestones (
  id          uuid primary key default gen_random_uuid(),
  roadmap_id  uuid not null references public.roadmaps (id) on delete cascade,
  position    integer not null check (position > 0),
  title       text not null,
  description text not null,
  unique (roadmap_id, position)
);
alter table public.roadmap_milestones enable row level security;
create policy roadmap_milestones_select on public.roadmap_milestones for select to authenticated
  using (exists (select 1 from public.roadmaps r where r.id = roadmap_id and (r.is_published or private.is_platform_admin())));

create table public.roadmap_lessons (
  id           uuid primary key default gen_random_uuid(),
  milestone_id uuid not null references public.roadmap_milestones (id) on delete cascade,
  position     integer not null check (position > 0),
  topic_id     text not null references public.topics (id),
  title        text not null,
  summary      text not null,
  key_points   text[] not null default '{}',
  resources    jsonb not null default '[]' check (jsonb_typeof(resources) = 'array'),
  est_minutes  integer not null check (est_minutes between 5 and 600),
  unique (milestone_id, position)
);
create index roadmap_lessons_topic_idx on public.roadmap_lessons (topic_id);
alter table public.roadmap_lessons enable row level security;
create policy roadmap_lessons_select on public.roadmap_lessons for select to authenticated
  using (exists (
    select 1 from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id
    where m.id = milestone_id and (r.is_published or private.is_platform_admin())));

create table public.questions (
  id                uuid primary key default gen_random_uuid(),
  topic_id          text not null references public.topics (id),
  difficulty        text not null default 'easy' check (difficulty in ('easy', 'medium', 'hard')),
  prompt            text not null,
  options           text[] not null check (array_length(options, 1) between 2 and 6),
  correct_index     integer not null,
  explanation       text not null,
  source            public.question_source not null,
  validation_status public.question_validation not null default 'pending',
  created_by        uuid references public.profiles (id) on delete set null,
  created_at        timestamptz not null default now(),
  check (correct_index >= 0 and correct_index < array_length(options, 1))
);
create index questions_topic_idx on public.questions (topic_id) where validation_status = 'validated';
alter table public.questions enable row level security;
-- Students never read this table (it holds answers). Admins curate it.
create policy questions_admin on public.questions for all to authenticated
  using (private.is_platform_admin()) with check (private.is_platform_admin());

create table public.student_roadmaps (
  student_id uuid not null references public.profiles (id) on delete cascade,
  roadmap_id uuid not null references public.roadmaps (id) on delete cascade,
  status     text not null default 'active' check (status in ('active', 'paused', 'ended')),
  started_at timestamptz not null default now(),
  primary key (student_id, roadmap_id)
);
create unique index student_roadmaps_one_active on public.student_roadmaps (student_id) where status = 'active';
alter table public.student_roadmaps enable row level security;
create policy student_roadmaps_select on public.student_roadmaps for select to authenticated
  using (student_id = (select auth.uid()));
create policy student_roadmaps_insert on public.student_roadmaps for insert to authenticated
  with check (
    student_id = (select auth.uid())
    and (select account_type from public.profiles where id = (select auth.uid())) = 'student'
    and exists (select 1 from public.roadmaps r where r.id = roadmap_id and r.is_published));
create policy student_roadmaps_update on public.student_roadmaps for update to authenticated
  using (student_id = (select auth.uid())) with check (student_id = (select auth.uid()));

create table public.lesson_progress (
  student_id   uuid not null references public.profiles (id) on delete cascade,
  lesson_id    uuid not null references public.roadmap_lessons (id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (student_id, lesson_id)
);
alter table public.lesson_progress enable row level security;
-- Written only by submit_topic_check(); students read their own.
create policy lesson_progress_select on public.lesson_progress for select to authenticated
  using (student_id = (select auth.uid()));

create table public.topic_check_attempts (
  id         uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  topic_id   text not null references public.topics (id),
  score      integer not null check (score >= 0),
  total      integer not null check (total > 0 and score <= total),
  passed     boolean not null,
  answers    jsonb not null,
  created_at timestamptz not null default now()
);
create index topic_check_attempts_student_idx on public.topic_check_attempts (student_id, created_at desc);
alter table public.topic_check_attempts enable row level security;
create policy topic_check_attempts_select on public.topic_check_attempts for select to authenticated
  using (student_id = (select auth.uid()));

create table public.topic_mastery (
  student_id  uuid not null references public.profiles (id) on delete cascade,
  topic_id    text not null references public.topics (id),
  score       numeric(4, 3) not null check (score between 0 and 1),
  signals     integer not null default 1,
  last_source text not null,
  updated_at  timestamptz not null default now(),
  primary key (student_id, topic_id)
);
alter table public.topic_mastery enable row level security;
create policy topic_mastery_select on public.topic_mastery for select to authenticated
  using (student_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- Mastery: one shared entry point for every signal (topic checks now; quizzes
-- and interviews later). Exponential moving average, newest result weighs 60%.
-- -----------------------------------------------------------------------------
create function private.record_topic_signal(p_student uuid, p_topic text, p_score numeric, p_source text)
returns void
language sql security definer
set search_path = ''
as $$
  insert into public.topic_mastery (student_id, topic_id, score, last_source)
  values (p_student, p_topic, round(greatest(least(p_score, 1), 0), 3), p_source)
  on conflict (student_id, topic_id) do update
    set score = round(0.6 * greatest(least(p_score, 1), 0) + 0.4 * public.topic_mastery.score, 3),
        signals = public.topic_mastery.signals + 1,
        last_source = excluded.last_source,
        updated_at = now();
$$;
revoke all on function private.record_topic_signal(uuid, text, numeric, text) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Topic checks
-- -----------------------------------------------------------------------------
-- Questions without answers, questions and options in random order. Each
-- option keeps its original index `i`, which is what the client submits.
create function public.topic_check(p_topic text)
returns table (id uuid, prompt text, options jsonb)
language sql volatile security definer
set search_path = ''
as $$
  select q.id, q.prompt,
         (select jsonb_agg(jsonb_build_object('i', o.ord - 1, 'text', o.opt) order by random())
          from unnest(q.options) with ordinality as o(opt, ord))
  from public.questions q
  where q.topic_id = p_topic and q.validation_status = 'validated'
    and (select account_type from public.profiles where id = (select auth.uid())) = 'student'
  order by random();
$$;

-- Grades against every validated question of the topic. Passing (>= 2/3)
-- completes the topic's lessons in the student's active roadmap and awards XP
-- once per lesson / topic. Answers are revealed only after submitting.
create function public.submit_topic_check(p_topic text, p_answers jsonb)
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
  v_lesson  uuid;
  v_new     integer := 0;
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

  if v_passed then
    for v_lesson in
      select l.id from public.roadmap_lessons l
      join public.roadmap_milestones m on m.id = l.milestone_id
      join public.student_roadmaps sr on sr.roadmap_id = m.roadmap_id and sr.student_id = v_uid and sr.status = 'active'
      where l.topic_id = p_topic
    loop
      insert into public.lesson_progress (student_id, lesson_id) values (v_uid, v_lesson)
      on conflict do nothing;
      if found then
        v_new := v_new + 1;
        perform private.award_xp(v_uid, 'roadmap_lesson_completed', 'roadmap_lesson', v_lesson::text);
      end if;
    end loop;
    perform private.award_xp(v_uid, 'topic_check_passed', 'topic', p_topic);
  end if;

  return jsonb_build_object('score', v_score, 'total', v_total, 'passed', v_passed,
                            'lessons_completed', v_new, 'results', v_results);
end;
$$;

revoke execute on function public.topic_check(text) from public, anon;
revoke execute on function public.submit_topic_check(text, jsonb) from public, anon;
grant execute on function public.topic_check(text) to authenticated;
grant execute on function public.submit_topic_check(text, jsonb) to authenticated;
