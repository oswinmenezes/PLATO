-- Roadmap v2 (a real roadmap, not just checks), skill badges, coding profiles.
--
-- * Topics carry "what to learn" subtopics and can be optional.
-- * Students mark topics done themselves (source 'self', no XP). Passing the
--   topic check upgrades it to 'check' and is still the only way to earn XP.
-- * Skill badges: catalogue + applications. The badge tests themselves run in
--   the Plato Test App (Phase 7); until then students can only apply.
-- * Coding profiles (LeetCode, GitHub): verify-first. Students set a handle;
--   only trusted server code (service role) can mark it verified or store stats.

-- -----------------------------------------------------------------------------
-- Roadmap v2
-- -----------------------------------------------------------------------------
alter table public.roadmap_lessons
  add column subtopics   text[]  not null default '{}',
  add column is_optional boolean not null default false;

alter table public.lesson_progress
  add column source text not null default 'check' check (source in ('self', 'check'));

create policy lesson_progress_insert_self on public.lesson_progress for insert to authenticated
  with check (
    student_id = (select auth.uid())
    and source = 'self'
    and (select account_type from public.profiles where id = (select auth.uid())) = 'student');
create policy lesson_progress_delete_self on public.lesson_progress for delete to authenticated
  using (student_id = (select auth.uid()) and source = 'self');

-- Passing a check completes the topic in every roadmap that has it. XP is
-- awarded per topic (so a topic shared by two roadmaps pays once).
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
  end if;

  return jsonb_build_object('score', v_score, 'total', v_total, 'passed', v_passed,
                            'lessons_completed', v_new, 'results', v_results);
end;
$$;

-- -----------------------------------------------------------------------------
-- Skill badges
-- -----------------------------------------------------------------------------
create table public.skill_badges (
  slug           text primary key check (slug ~ '^[a-z0-9-]+$'),
  name           text not null,
  description    text not null,
  icon           text not null,
  roadmap_slug   text references public.roadmaps (slug),
  topic_ids      text[] not null default '{}',
  question_count integer not null check (question_count > 0),
  minutes        integer not null check (minutes > 0),
  pass_percent   integer not null check (pass_percent between 1 and 100),
  is_active      boolean not null default true,
  sort           integer not null default 0
);
alter table public.skill_badges enable row level security;
create policy skill_badges_select on public.skill_badges for select to authenticated using (true);

create table public.skill_badge_applications (
  id         uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  badge_slug text not null references public.skill_badges (slug),
  status     text not null default 'applied' check (status in ('applied', 'scheduled', 'passed', 'failed', 'withdrawn')),
  applied_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index skill_badge_applications_open on public.skill_badge_applications (student_id, badge_slug)
  where status in ('applied', 'scheduled', 'passed');
alter table public.skill_badge_applications enable row level security;
create policy skill_badge_applications_select on public.skill_badge_applications for select to authenticated
  using (student_id = (select auth.uid()));
create policy skill_badge_applications_insert on public.skill_badge_applications for insert to authenticated
  with check (
    student_id = (select auth.uid())
    and status = 'applied'
    and (select account_type from public.profiles where id = (select auth.uid())) = 'student'
    and exists (select 1 from public.skill_badges b where b.slug = badge_slug and b.is_active));
-- Students can only withdraw an open application; results come from the Test App.
create policy skill_badge_applications_withdraw on public.skill_badge_applications for update to authenticated
  using (student_id = (select auth.uid()) and status = 'applied')
  with check (student_id = (select auth.uid()) and status = 'withdrawn');

create function public.skill_badge_applications_touch()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.student_id := old.student_id;
    new.badge_slug := old.badge_slug;
    new.applied_at := old.applied_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger skill_badge_applications_touch before update on public.skill_badge_applications
  for each row execute function public.skill_badge_applications_touch();

-- -----------------------------------------------------------------------------
-- Coding profiles (verify-first)
-- -----------------------------------------------------------------------------
create table public.external_profiles (
  student_id      uuid not null references public.profiles (id) on delete cascade,
  platform        text not null check (platform in ('leetcode', 'github')),
  handle          text not null check (handle ~ '^[A-Za-z0-9][A-Za-z0-9_.-]{0,38}$'),
  verify_token    text not null default ('plato-' || substr(md5(gen_random_uuid()::text), 1, 10)),
  verified_at     timestamptz,
  stats           jsonb,
  last_fetched_at timestamptz,
  last_checked_at timestamptz,
  created_at      timestamptz not null default now(),
  primary key (student_id, platform)
);
-- One verified owner per external account.
create unique index external_profiles_verified_handle on public.external_profiles (platform, lower(handle))
  where verified_at is not null;
alter table public.external_profiles enable row level security;
create policy external_profiles_select on public.external_profiles for select to authenticated
  using (student_id = (select auth.uid()));
create policy external_profiles_insert on public.external_profiles for insert to authenticated
  with check (
    student_id = (select auth.uid())
    and (select account_type from public.profiles where id = (select auth.uid())) = 'student');
create policy external_profiles_update on public.external_profiles for update to authenticated
  using (student_id = (select auth.uid())) with check (student_id = (select auth.uid()));
create policy external_profiles_delete on public.external_profiles for delete to authenticated
  using (student_id = (select auth.uid()));

-- API callers may only set the handle. Changing it starts verification over.
create function public.external_profiles_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.verify_token := 'plato-' || substr(md5(gen_random_uuid()::text), 1, 10);
    new.verified_at := null; new.stats := null; new.last_fetched_at := null; new.last_checked_at := null;
    return new;
  end if;
  new.student_id := old.student_id;
  new.platform := old.platform;
  new.created_at := old.created_at;
  if new.handle is distinct from old.handle then
    new.verify_token := 'plato-' || substr(md5(gen_random_uuid()::text), 1, 10);
    new.verified_at := null; new.stats := null; new.last_fetched_at := null;
  else
    new.verify_token := old.verify_token;
    new.verified_at := old.verified_at;
    new.stats := old.stats;
    new.last_fetched_at := old.last_fetched_at;
  end if;
  new.last_checked_at := old.last_checked_at;
  return new;
end;
$$;
create trigger external_profiles_guard before insert or update on public.external_profiles
  for each row execute function public.external_profiles_guard();
