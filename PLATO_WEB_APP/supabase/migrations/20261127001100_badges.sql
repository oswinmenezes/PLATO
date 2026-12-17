-- Badges, derived from the XP ledger (verified activity only, nothing stored
-- twice). Each badge reports the local day it was earned.
--   first_contest  : first event/contest participation
--   contest_5      : 5 participations
--   podium         : a top-3 finish
--   streak_7       : a 7-day streak (ever)
--   streak_30      : a 30-day streak (ever)
--   level_5        : 1000 XP
--   level_10       : 4500 XP

create function private.badges(p_user uuid)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  with ledger as (
    select l.day, l.points, l.activity_type, l.id, r.counts_for_streak
    from public.xp_ledger l join public.xp_rules r on r.activity_type = l.activity_type
    where l.user_id = p_user
  ),
  contests as (
    select day, row_number() over (order by day, id) as n
    from ledger where activity_type = 'event_participated'
  ),
  cumulative as (
    select day, sum(points) over (order by day, id) as total from ledger
  ),
  days as (select distinct day from ledger where counts_for_streak),
  runs as (select day, day - (row_number() over (order by day))::integer as grp from days),
  spans as (select min(day) as first_day, count(*)::integer as len from runs group by grp),
  earned (badge, earned_on) as (
    select 'first_contest', (select day from contests where n = 1)
    union all select 'contest_5', (select day from contests where n = 5)
    union all select 'podium', (select min(day) from ledger where activity_type = 'event_top3')
    union all select 'streak_7', (select min(first_day + 6) from spans where len >= 7)
    union all select 'streak_30', (select min(first_day + 29) from spans where len >= 30)
    union all select 'level_5', (select min(day) from cumulative where total >= 1000)
    union all select 'level_10', (select min(day) from cumulative where total >= 4500)
  )
  select coalesce(jsonb_agg(jsonb_build_object('badge', badge, 'earned_on', earned_on) order by earned_on), '[]'::jsonb)
  from earned where earned_on is not null;
$$;
revoke all on function private.badges(uuid) from public, anon, authenticated;

-- Cards and the student's own summary now carry badges.
create or replace function public.public_profile_card(p_user uuid)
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
    'badges', private.badges(p.id),
    'is_me', p.id = v_uid,
    'following', exists (select 1 from public.follows where follower_id = v_uid and followee_id = p.id));
end;
$$;

create or replace function public.my_xp_summary()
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
    'today_xp', v_today, 'current_streak', s.current_streak, 'longest_streak', s.longest_streak,
    'badges', private.badges(v_uid));
end;
$$;

revoke execute on function public.public_profile_card(uuid) from public, anon;
revoke execute on function public.my_xp_summary() from public, anon;
grant execute on function public.public_profile_card(uuid) to authenticated;
grant execute on function public.my_xp_summary() to authenticated;
