-- Badge tests. One transaction, rolled back. Success prints 'ALL BADGE TESTS PASSED'.

begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
values
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-a000-000000000501', 'authenticated', 'authenticated', 't7-a@plato.test', '{"account_type":"student"}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-a000-000000000502', 'authenticated', 'authenticated', 't7-b@plato.test', '{"account_type":"student"}', '{}', now(), now());

-- A: 5 contests on days -40..-36 (also a 5-day run), one podium on day -38,
-- a separate 7-day quiz run on days -20..-14, and enough XP for level 5.
insert into public.xp_ledger (user_id, activity_type, points, ref_type, ref_id, day)
select '00000000-0000-4000-a000-000000000501', 'event_participated', 20, 'event', 'e' || g, current_date - 40 + g
from generate_series(0, 4) g;
insert into public.xp_ledger (user_id, activity_type, points, ref_type, ref_id, day)
values ('00000000-0000-4000-a000-000000000501', 'event_top3', 30, 'event', 'e2', current_date - 38);
insert into public.xp_ledger (user_id, activity_type, points, ref_type, ref_id, day)
select '00000000-0000-4000-a000-000000000501', 'mock_interview_completed', 150, 'test', 'q' || g, current_date - 20 + g
from generate_series(0, 6) g;   -- 5*20 + 30 + 7*150 = 1180 XP

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000501","role":"authenticated"}', true);
do $$
declare b jsonb; keys text[];
begin
  b := public.my_xp_summary() -> 'badges';
  select array_agg(x->>'badge' order by x->>'badge') into keys from jsonb_array_elements(b) x;
  if keys is distinct from array['contest_5', 'first_contest', 'level_5', 'podium', 'streak_7'] then
    raise exception 'FAIL 1a: wrong badges: %', keys;
  end if;
  if (select (x->>'earned_on')::date from jsonb_array_elements(b) x where x->>'badge' = 'first_contest') <> current_date - 40
     or (select (x->>'earned_on')::date from jsonb_array_elements(b) x where x->>'badge' = 'contest_5') <> current_date - 36
     or (select (x->>'earned_on')::date from jsonb_array_elements(b) x where x->>'badge' = 'streak_7') <> current_date - 14 then
    raise exception 'FAIL 1b: wrong earned dates: %', b;
  end if;
end $$;

-- B sees A's badges on the card; B has none.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000502","role":"authenticated"}', true);
do $$
begin
  if jsonb_array_length(public.public_profile_card('00000000-0000-4000-a000-000000000501') -> 'badges') <> 5 then
    raise exception 'FAIL 2a: card badges missing';
  end if;
  if jsonb_array_length(public.my_xp_summary() -> 'badges') <> 0 then
    raise exception 'FAIL 2b: badges without activity';
  end if;
  begin
    perform private.badges('00000000-0000-4000-a000-000000000501');
    raise exception 'FAIL 2c: private.badges callable directly';
  exception when insufficient_privilege then null;
  end;
end $$;

select 'ALL BADGE TESTS PASSED' as result;

rollback;
