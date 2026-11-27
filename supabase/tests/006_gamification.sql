-- Phase 3 step 5 policy tests: XP ledger, caps, levels, streaks, leaderboards,
-- privacy, follows. One transaction, rolled back.
-- Success prints 'ALL GAMIFICATION TESTS PASSED'.

begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.email, u.meta::jsonb, '{}', now(), now()
from (values
  ('00000000-0000-4000-a000-000000000401', 't6-a@plato.test', '{"account_type":"student","display_name":"Asha"}'),
  ('00000000-0000-4000-a000-000000000402', 't6-b@plato.test', '{"account_type":"student","display_name":"Bala"}'),
  ('00000000-0000-4000-a000-000000000403', 't6-c@plato.test', '{"account_type":"student","display_name":"Chitra"}'),  -- hidden
  ('00000000-0000-4000-a000-000000000404', 't6-ad@plato.test', '{}'),
  ('00000000-0000-4000-a000-000000000405', 't6-cs@plato.test', '{"account_type":"company_staff"}'),
  ('00000000-0000-4000-a000-000000000406', 't6-rg@plato.test', '{"account_type":"org_staff"}')
) as u(id, email, meta);
update public.profiles set account_type = 'platform_admin' where id = '00000000-0000-4000-a000-000000000404';
update public.profiles set show_on_leaderboards = false where id = '00000000-0000-4000-a000-000000000403';

-- A and C study at the same college; B is independent.
insert into public.organizations (id, name, official_email, created_by)
values ('00000000-0000-4000-b000-000000000401', 'Streak College', 's@college.test', '00000000-0000-4000-a000-000000000406');
insert into public.student_affiliations (student_id, organization_id) values
  ('00000000-0000-4000-a000-000000000401', '00000000-0000-4000-b000-000000000401'),
  ('00000000-0000-4000-a000-000000000403', '00000000-0000-4000-b000-000000000401');

-- 1. Levels -----------------------------------------------------------------------------
do $$
begin
  if public.xp_level(0) <> 1 or public.xp_level(99) <> 1 or public.xp_level(100) <> 2
     or public.xp_level(299) <> 2 or public.xp_level(300) <> 3 or public.xp_level(1000) <> 5 then
    raise exception 'FAIL 1a: level thresholds wrong';
  end if;
end $$;

-- 2. XP from published event results, with caps --------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000404","role":"authenticated","aal":"aal2"}', true);
insert into public.events (id, title, starts_at, ends_at, registration_closes_at, status) values
  ('00000000-0000-4000-d000-000000000401', 'Contest one',   now() - interval '3 hours', now() - interval '2 hours', now() - interval '4 hours', 'published'),
  ('00000000-0000-4000-d000-000000000402', 'Contest two',   now() - interval '3 hours', now() - interval '2 hours', now() - interval '4 hours', 'published'),
  ('00000000-0000-4000-d000-000000000403', 'Contest three', now() - interval '3 hours', now() - interval '2 hours', now() - interval '4 hours', 'published');
select set_config('request.jwt.claims', '', true);
insert into public.event_registrations (event_id, student_id, registered_at)
select e, s, now() - interval '5 hours'
from unnest(array['00000000-0000-4000-d000-000000000401', '00000000-0000-4000-d000-000000000402', '00000000-0000-4000-d000-000000000403']::uuid[]) e,
     unnest(array['00000000-0000-4000-a000-000000000401', '00000000-0000-4000-a000-000000000402']::uuid[]) s;
insert into public.event_results (event_id, student_id, rank)
select e, '00000000-0000-4000-a000-000000000401'::uuid, 1
from unnest(array['00000000-0000-4000-d000-000000000401', '00000000-0000-4000-d000-000000000402', '00000000-0000-4000-d000-000000000403']::uuid[]) e;
insert into public.event_results (event_id, student_id, rank)
values ('00000000-0000-4000-d000-000000000401', '00000000-0000-4000-a000-000000000402', 5);

-- Not yet published: no XP for registering or for unpublished results.
do $$
begin
  if exists (select 1 from public.xp_ledger where user_id::text like '00000000-0000-4000-a000-0000000004%') then raise exception 'FAIL 2a: XP before results were published'; end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000404","role":"authenticated","aal":"aal2"}', true);
update public.events set results_published_at = now()
where id in ('00000000-0000-4000-d000-000000000401', '00000000-0000-4000-d000-000000000402', '00000000-0000-4000-d000-000000000403');
-- Re-publishing (new timestamp) must not award again.
update public.events set results_published_at = now() + interval '1 second' where id = '00000000-0000-4000-d000-000000000401';
select set_config('request.jwt.claims', '', true);

do $$
declare a_xp bigint; b_xp bigint;
begin
  select sum(points) into a_xp from public.xp_ledger where user_id = '00000000-0000-4000-a000-000000000401';
  select sum(points) into b_xp from public.xp_ledger where user_id = '00000000-0000-4000-a000-000000000402';
  -- A: participation 20+20+0 (cap 40) + top3 30+0+0 (cap 30) = 70. B: 20.
  if a_xp <> 70 then raise exception 'FAIL 2b: caps not applied (A has %)', a_xp; end if;
  if b_xp <> 20 then raise exception 'FAIL 2c: B should have 20, has %', b_xp; end if;
  if (select count(*) from public.xp_ledger where user_id = '00000000-0000-4000-a000-000000000401' and activity_type = 'event_participated') <> 3 then
    raise exception 'FAIL 2d: capped activity not recorded (needed for streaks)';
  end if;
end $$;

-- 3. Streaks: A also has an older 5-day run, and C was active today and yesterday.
insert into public.xp_ledger (user_id, activity_type, points, ref_type, ref_id, day)
select '00000000-0000-4000-a000-000000000401', 'quiz_completed', 10, 'test', 'old-' || g,
       (now() at time zone 'Asia/Kolkata')::date - 20 + g
from generate_series(0, 4) g;
insert into public.xp_ledger (user_id, activity_type, points, ref_type, ref_id, day)
select '00000000-0000-4000-a000-000000000403', 'quiz_completed', 10, 'test', 'c-' || g,
       (now() at time zone 'Asia/Kolkata')::date - g
from generate_series(0, 1) g;
insert into public.xp_ledger (user_id, activity_type, points, ref_type, ref_id, day)
values ('00000000-0000-4000-a000-000000000401', 'quiz_completed', 10, 'test', 'yesterday', (now() at time zone 'Asia/Kolkata')::date - 1),
       ('00000000-0000-4000-a000-000000000401', 'quiz_completed', 10, 'test', 'today', (now() at time zone 'Asia/Kolkata')::date);
-- (Event XP lands on the event's local day, which may be today or yesterday
--  depending on the clock; both sit inside the today/yesterday run.)

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000401","role":"authenticated"}', true);
do $$
declare s jsonb;
begin
  s := public.my_xp_summary();
  if (s->>'current_streak')::int <> 2 or (s->>'longest_streak')::int <> 5 then
    raise exception 'FAIL 3a: streaks wrong: %', s;
  end if;
  if (s->>'xp')::int <> 140 or (s->>'level')::int <> 2 then raise exception 'FAIL 3b: totals wrong: %', s; end if;

  -- 4. Ledger is read-only and private.
  if exists (select 1 from public.xp_ledger where user_id <> auth.uid()) then raise exception 'FAIL 4a: sees others'' ledger'; end if;
  begin
    insert into public.xp_ledger (user_id, activity_type, points, ref_type, ref_id, day)
    values (auth.uid(), 'quiz_completed', 999, 'x', 'x', current_date);
    raise exception 'FAIL 4b: student wrote XP';
  exception when insufficient_privilege then null;
  end;
  begin
    perform private.award_xp(auth.uid(), 'quiz_completed', 'x', 'x');
    raise exception 'FAIL 4c: student called award_xp';
  exception when insufficient_privilege then null;
  end;
end $$;

-- 5. Leaderboards and privacy ---------------------------------------------------------------
do $$
begin
  -- Overall XP: A (140) first, B (20). C is hidden from others.
  if (select user_id from public.leaderboard('overall', 'xp') where rank = 1) <> '00000000-0000-4000-a000-000000000401' then
    raise exception 'FAIL 5a: wrong overall leader';
  end if;
  if exists (select 1 from public.leaderboard('overall', 'xp') where user_id = '00000000-0000-4000-a000-000000000403') then
    raise exception 'FAIL 5b: hidden student on the board';
  end if;
  if public.public_profile_card('00000000-0000-4000-a000-000000000403') is not null then
    raise exception 'FAIL 5c: hidden student''s card visible';
  end if;
  -- Org board: only A (C hidden, B not in the college).
  if (select count(*) from public.leaderboard('org', 'xp')) <> 1 then raise exception 'FAIL 5d: org board membership wrong'; end if;
  -- Cards show only public fields.
  if (public.public_profile_card('00000000-0000-4000-a000-000000000402') ?| array['email', 'cgpa', 'organization_id']) then
    raise exception 'FAIL 5e: card leaks private fields';
  end if;
  -- Following: only me until I follow B.
  if (select count(*) from public.leaderboard('following', 'xp')) <> 1 then raise exception 'FAIL 5f: following board wrong'; end if;
  insert into public.follows (follower_id, followee_id) values (auth.uid(), '00000000-0000-4000-a000-000000000402');
  if (select count(*) from public.leaderboard('following', 'xp')) <> 2 then raise exception 'FAIL 5g: followee not on following board'; end if;
  begin
    insert into public.follows (follower_id, followee_id) values (auth.uid(), '00000000-0000-4000-a000-000000000403');
    raise exception 'FAIL 5h: followed a hidden student';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.follows (follower_id, followee_id) values ('00000000-0000-4000-a000-000000000402', auth.uid());
    raise exception 'FAIL 5i: created a follow for someone else';
  exception when insufficient_privilege then null;
  end;
end $$;

-- The hidden student still sees their own rank.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000403","role":"authenticated"}', true);
do $$
begin
  if not exists (select 1 from public.leaderboard('overall', 'current_streak') where is_me) then
    raise exception 'FAIL 5j: hidden student cannot see own rank';
  end if;
  update public.profiles set account_type = 'org_staff' where id = auth.uid();
  raise exception 'FAIL 5k: account_type changed via the privacy grant';
exception when insufficient_privilege then null;
end $$;

-- Non-students cannot use boards.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000405","role":"authenticated"}', true);
do $$
begin
  perform public.leaderboard('overall', 'xp');
  raise exception 'FAIL 5l: company staff read a leaderboard';
exception when insufficient_privilege then null;
end $$;

-- 6. Append-only even for the owner.
reset role;
do $$
begin
  update public.xp_ledger set points = 1000;
  raise exception 'FAIL 6a: ledger updated';
exception when insufficient_privilege then null;
end $$;

select 'ALL GAMIFICATION TESTS PASSED' as result;

rollback;
