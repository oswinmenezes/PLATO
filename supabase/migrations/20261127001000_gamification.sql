-- =============================================================================
-- Phase 3 step 5: XP, levels, streaks, leaderboards, follows, privacy
-- Rules (PLAN.md "Gamification"):
--   * XP is an append-only ledger; totals, levels and boards are derived.
--   * XP only from verified activity, daily caps per activity type, enforced
--     here. No XP for registering. Bonus XP only for real improvement.
--   * Streak = consecutive local days with qualifying activity.
--   * Boards: overall, weekly, org-wise, following; XP / current / longest
--     streak. show_on_leaderboards (default on): hidden students are left out
--     of boards and cards but still see their own rank.
-- =============================================================================

alter table public.profiles add column show_on_leaderboards boolean not null default true;
grant update (show_on_leaderboards) on public.profiles to authenticated;

-- Tunable rules (values proposed in Phase 3 step 5).
create table public.xp_rules (
  activity_type     text primary key,
  points            integer not null check (points >= 0),
  daily_cap         integer not null check (daily_cap >= 0),
  counts_for_streak boolean not null default true,
  description       text not null
);
alter table public.xp_rules enable row level security;
insert into public.xp_rules (activity_type, points, daily_cap, counts_for_streak, description) values
  ('event_participated',       20, 40, true,  'Took part in an event or contest (result recorded)'),
  ('event_top3',               30, 30, false, 'Finished in the top 3 of an event'),
  ('quiz_completed',           10, 50, true,  'Completed a practice quiz'),
  ('quiz_improved',             5, 20, false, 'Beat your previous score on a topic'),
  ('mock_interview_completed', 25, 50, true,  'Completed a mock interview'),
  ('roadmap_lesson_completed', 15, 60, true,  'Completed a roadmap lesson'),
  ('topic_check_passed',       10, 40, true,  'Passed a topic check');

create table public.xp_ledger (
  id            bigint generated always as identity primary key,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  activity_type text not null references public.xp_rules (activity_type),
  points        integer not null check (points >= 0),
  ref_type      text not null,
  ref_id        text not null,
  day           date not null,             -- the student's local day of the activity
  created_at    timestamptz not null default now(),
  unique (user_id, activity_type, ref_type, ref_id)   -- never award the same thing twice
);
create index xp_ledger_user_day_idx on public.xp_ledger (user_id, day);
create index xp_ledger_day_idx on public.xp_ledger (day);
create index xp_ledger_activity_idx on public.xp_ledger (activity_type);
alter table public.xp_ledger enable row level security;

-- Append-only (account deletion cascades through the FK).
create function public.xp_ledger_append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'xp_ledger is append-only' using errcode = '42501';
end;
$$;
create trigger xp_ledger_no_update before update on public.xp_ledger
  for each row execute function public.xp_ledger_append_only();
revoke execute on function public.xp_ledger_append_only() from public, anon, authenticated;

create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower_id, followee_id),
  constraint follows_not_self check (follower_id <> followee_id)
);
create index follows_followee_idx on public.follows (followee_id);
alter table public.follows enable row level security;

-- -----------------------------------------------------------------------------
-- Awarding XP (internal only). Applies the daily cap; capped activity is still
-- recorded with 0 points so it counts for the streak.
-- -----------------------------------------------------------------------------
create function private.award_xp(
  p_user uuid, p_activity text, p_ref_type text, p_ref_id text, p_occurred_at timestamptz default now())
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_rule public.xp_rules;
  v_tz   text;
  v_day  date;
  v_used integer;
  v_pts  integer;
begin
  select * into v_rule from public.xp_rules where activity_type = p_activity;
  if not found then
    raise exception 'unknown activity %', p_activity;
  end if;
  select timezone into v_tz from public.profiles where id = p_user and account_type = 'student';
  if not found then
    return 0;                      -- only students earn XP
  end if;
  v_day := (p_occurred_at at time zone v_tz)::date;

  select coalesce(sum(points), 0) into v_used
    from public.xp_ledger where user_id = p_user and activity_type = p_activity and day = v_day;
  v_pts := greatest(least(v_rule.points, v_rule.daily_cap - v_used), 0);

  insert into public.xp_ledger (user_id, activity_type, points, ref_type, ref_id, day)
  values (p_user, p_activity, v_pts, p_ref_type, p_ref_id, v_day)
  on conflict (user_id, activity_type, ref_type, ref_id) do nothing;
  return v_pts;
end;
$$;
revoke all on function private.award_xp(uuid, text, text, text, timestamptz) from public, anon, authenticated;

-- Event results are verified activity (recorded by the organizer). XP is
-- awarded once, when results are published.
create function public.award_event_xp()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare r record;
begin
  if old.results_published_at is null and new.results_published_at is not null then
    for r in select student_id, rank from public.event_results where event_id = new.id loop
      perform private.award_xp(r.student_id, 'event_participated', 'event', new.id::text, new.starts_at);
      if r.rank is not null and r.rank <= 3 then
        perform private.award_xp(r.student_id, 'event_top3', 'event', new.id::text, new.starts_at);
      end if;
    end loop;
  end if;
  return new;
end;
$$;
create trigger events_award_xp after update of results_published_at on public.events
  for each row execute function public.award_event_xp();
revoke execute on function public.award_event_xp() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Derived numbers
-- -----------------------------------------------------------------------------
-- Level n needs 50 * n * (n - 1) XP: 0, 100, 300, 600, 1000, ...
create function public.xp_level(p_xp bigint)
returns integer
language sql immutable
set search_path = ''
as $$
  select greatest(1, floor((1 + sqrt(1 + 8 * greatest(p_xp, 0) / 100.0)) / 2)::integer);
$$;

-- Current streak (ending today or yesterday in the student's timezone) and
-- longest streak, from days with streak-qualifying activity.
create function private.streaks(p_user uuid)
returns table (current_streak integer, longest_streak integer)
language sql stable security definer
set search_path = ''
as $$
  with days as (
    select distinct l.day
    from public.xp_ledger l join public.xp_rules r on r.activity_type = l.activity_type
    where l.user_id = p_user and r.counts_for_streak
  ),
  runs as (
    select day, day - (row_number() over (order by day))::integer as grp from days
  ),
  spans as (
    select min(day) as first_day, max(day) as last_day, count(*)::integer as len from runs group by grp
  ),
  today as (
    select (now() at time zone coalesce((select timezone from public.profiles where id = p_user), 'Asia/Kolkata'))::date as d
  )
  select
    coalesce((select len from spans, today where last_day >= today.d - 1 order by last_day desc limit 1), 0),
    coalesce((select max(len) from spans), 0);
$$;
revoke all on function private.streaks(uuid) from public, anon, authenticated;

-- The signed-in student's own numbers.
create function public.my_xp_summary()
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_tz text;
  v_total bigint;
  v_today bigint;
  s record;
begin
  select timezone into v_tz from public.profiles where id = v_uid;
  select coalesce(sum(points), 0) into v_total from public.xp_ledger where user_id = v_uid;
  select coalesce(sum(points), 0) into v_today from public.xp_ledger
   where user_id = v_uid and day = (now() at time zone coalesce(v_tz, 'Asia/Kolkata'))::date;
  select * into s from private.streaks(v_uid);
  return jsonb_build_object(
    'xp', v_total, 'level', public.xp_level(v_total),
    'next_level_xp', 50 * (public.xp_level(v_total) + 1) * public.xp_level(v_total),
    'today_xp', v_today, 'current_streak', s.current_streak, 'longest_streak', s.longest_streak);
end;
$$;

-- -----------------------------------------------------------------------------
-- Leaderboards: board = overall | weekly | org | following,
--               metric = xp | current_streak | longest_streak.
-- Returns the top p_limit rows plus the caller's own row (is_me), even if the
-- caller is hidden from others or ranked lower.
-- -----------------------------------------------------------------------------
create function public.leaderboard(p_board text, p_metric text, p_limit integer default 50)
returns table (
  rank bigint, user_id uuid, display_name text, avatar_url text, level integer,
  xp bigint, current_streak integer, longest_streak integer, is_me boolean)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_org uuid;
  v_week_start date := date_trunc('week', now() at time zone 'Asia/Kolkata')::date;
begin
  if (select account_type from public.profiles where id = v_uid) <> 'student' then
    raise exception 'leaderboards are for students' using errcode = '42501';
  end if;
  if p_board not in ('overall', 'weekly', 'org', 'following') or p_metric not in ('xp', 'current_streak', 'longest_streak') then
    raise exception 'invalid board or metric' using errcode = '22023';
  end if;
  select organization_id into v_org from public.student_affiliations where student_id = v_uid and status = 'active';
  if p_board = 'org' and v_org is null then
    return;
  end if;

  return query
  with members as (
    select p.id, p.display_name, p.avatar_url
    from public.profiles p
    where p.account_type = 'student'
      and (p.show_on_leaderboards or p.id = v_uid)
      and (p_board <> 'org' or exists (select 1 from public.student_affiliations a
                                       where a.student_id = p.id and a.organization_id = v_org and a.status = 'active'))
      and (p_board <> 'following' or p.id = v_uid
           or exists (select 1 from public.follows f where f.follower_id = v_uid and f.followee_id = p.id))
  ),
  scored as (
    select m.id, m.display_name, m.avatar_url,
      coalesce((select sum(l.points) from public.xp_ledger l where l.user_id = m.id
                and (p_board <> 'weekly' or l.day >= v_week_start)), 0)::bigint as xp_val,
      coalesce((select sum(l.points) from public.xp_ledger l where l.user_id = m.id), 0)::bigint as total_xp,
      s.current_streak, s.longest_streak
    from members m cross join lateral private.streaks(m.id) s
  ),
  ranked as (
    select rank() over (order by case p_metric when 'xp' then sc.xp_val
                                               when 'current_streak' then sc.current_streak
                                               else sc.longest_streak end desc) as rnk,
           sc.*
    from scored sc
  )
  select r.rnk, r.id, r.display_name, r.avatar_url, public.xp_level(r.total_xp), r.xp_val,
         r.current_streak, r.longest_streak, r.id = v_uid
  from ranked r
  where r.rnk <= greatest(p_limit, 1) or r.id = v_uid
  order by r.rnk, r.display_name;
end;
$$;

-- Small public card: display name, avatar, level, XP, streaks. Nothing else.
create function public.public_profile_card(p_user uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  p public.profiles;
  v_xp bigint;
  s record;
begin
  if (select account_type from public.profiles where id = v_uid) <> 'student' then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into p from public.profiles where id = p_user and account_type = 'student';
  if not found or (not p.show_on_leaderboards and p.id <> v_uid) then
    return null;
  end if;
  select coalesce(sum(points), 0) into v_xp from public.xp_ledger where user_id = p.id;
  select * into s from private.streaks(p.id);
  return jsonb_build_object(
    'user_id', p.id, 'display_name', p.display_name, 'avatar_url', p.avatar_url,
    'level', public.xp_level(v_xp), 'xp', v_xp,
    'current_streak', s.current_streak, 'longest_streak', s.longest_streak,
    'badges', '[]'::jsonb,
    'is_me', p.id = v_uid,
    'following', exists (select 1 from public.follows where follower_id = v_uid and followee_id = p.id));
end;
$$;

-- -----------------------------------------------------------------------------
-- Grants and policies
-- -----------------------------------------------------------------------------
revoke all on public.xp_rules, public.xp_ledger, public.follows from anon, authenticated;
grant select on public.xp_rules to authenticated;
grant select on public.xp_ledger to authenticated;
grant select, insert, delete on public.follows to authenticated;

revoke execute on function public.my_xp_summary() from public, anon;
revoke execute on function public.leaderboard(text, text, integer) from public, anon;
revoke execute on function public.public_profile_card(uuid) from public, anon;
grant execute on function public.my_xp_summary() to authenticated;
grant execute on function public.leaderboard(text, text, integer) to authenticated;
grant execute on function public.public_profile_card(uuid) to authenticated;

create policy xp_rules_select on public.xp_rules for select to authenticated using (true);

-- Own ledger only (boards go through leaderboard()).
create policy xp_ledger_select on public.xp_ledger
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_platform_admin()));

-- Students who appear on boards can be followed (profiles RLS hides them otherwise).
create function private.is_followable(p_user uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = p_user and account_type = 'student' and show_on_leaderboards);
$$;
revoke all on function private.is_followable(uuid) from public, anon;
grant execute on function private.is_followable(uuid) to authenticated;

create policy follows_select on public.follows
  for select to authenticated
  using (follower_id = (select auth.uid()));
create policy follows_insert on public.follows
  for insert to authenticated
  with check (
    follower_id = (select auth.uid())
    and (select private.current_account_type()) = 'student'
    and private.is_followable(followee_id)
  );
create policy follows_delete on public.follows
  for delete to authenticated
  using (follower_id = (select auth.uid()));
