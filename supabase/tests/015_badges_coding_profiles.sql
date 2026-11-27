-- Skill badge applications and verify-first coding profiles. Rolled back.
-- Success prints 'ALL BADGE AND PROFILE TESTS PASSED'.

begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.email, u.meta::jsonb, '{}', now(), now()
from (values
  ('00000000-0000-4000-a000-000000000b01', 'b-st1@plato.test', '{"account_type":"student"}'),
  ('00000000-0000-4000-a000-000000000b02', 'b-st2@plato.test', '{"account_type":"student"}'),
  ('00000000-0000-4000-a000-000000000b03', 'b-co@plato.test',  '{"account_type":"company_staff"}')
) as u(id, email, meta);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000b01","role":"authenticated"}', true);
do $$
declare v_tok text;
begin
  -- Badges: apply once, can't self-pass, can withdraw.
  if (select count(*) from public.skill_badges) < 9 then raise exception 'FAIL 1a: badge catalogue missing'; end if;
  insert into public.skill_badge_applications (student_id, badge_slug) values (auth.uid(), 'dsa-fundamentals');
  begin
    insert into public.skill_badge_applications (student_id, badge_slug) values (auth.uid(), 'dsa-fundamentals');
    raise exception 'FAIL 1b: duplicate open application';
  exception when unique_violation then null;
  end;
  begin
    insert into public.skill_badge_applications (student_id, badge_slug, status) values (auth.uid(), 'cs-core', 'passed');
    raise exception 'FAIL 1c: student inserted a passed badge';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.skill_badge_applications set status = 'passed' where student_id = auth.uid();
    raise exception 'FAIL 1d: student self-passed a badge';
  exception when insufficient_privilege then null;
  end;
  update public.skill_badge_applications set status = 'withdrawn' where student_id = auth.uid();
  if not exists (select 1 from public.skill_badge_applications where status = 'withdrawn') then raise exception 'FAIL 1e: withdraw failed'; end if;

  -- Coding profiles: the student can't mark themselves verified or plant stats.
  insert into public.external_profiles (student_id, platform, handle, verified_at, stats, verify_token)
  values (auth.uid(), 'leetcode', 'someone', now(), '{"solved":999}', 'plato-chosen');
  if exists (select 1 from public.external_profiles where verified_at is not null or stats is not null or verify_token = 'plato-chosen') then
    raise exception 'FAIL 2a: insert set protected columns';
  end if;
  v_tok := (select verify_token from public.external_profiles where platform = 'leetcode');
  update public.external_profiles set verified_at = now(), stats = '{"x":1}', verify_token = 'plato-x' where platform = 'leetcode';
  if exists (select 1 from public.external_profiles where verified_at is not null or stats is not null)
     or (select verify_token from public.external_profiles where platform = 'leetcode') <> v_tok then
    raise exception 'FAIL 2b: update set protected columns';
  end if;
  begin
    insert into public.external_profiles (student_id, platform, handle) values (auth.uid(), 'github', 'bad handle!');
    raise exception 'FAIL 2c: invalid handle accepted';
  exception when check_violation then null;
  end;
end $$;

-- Trusted server (service role) verifies; changing the handle resets it.
reset role;
update public.external_profiles set verified_at = now(), stats = '{"solved":10}'
where student_id = '00000000-0000-4000-a000-000000000b01' and platform = 'leetcode';
set local role authenticated;
do $$
begin
  update public.external_profiles set handle = 'someone-else' where platform = 'leetcode';
  if exists (select 1 from public.external_profiles where verified_at is not null or stats is not null) then
    raise exception 'FAIL 3a: new handle kept old verification';
  end if;
end $$;

-- Others see nothing; companies can't apply.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000b02","role":"authenticated"}', true);
do $$
begin
  if exists (select 1 from public.external_profiles) or exists (select 1 from public.skill_badge_applications) then
    raise exception 'FAIL 4a: another student sees private rows';
  end if;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000b03","role":"authenticated"}', true);
do $$
begin
  begin
    insert into public.skill_badge_applications (student_id, badge_slug) values (auth.uid(), 'aptitude');
    raise exception 'FAIL 4b: company applied for a badge';
  exception when insufficient_privilege then null;
  end;
end $$;

select 'ALL BADGE AND PROFILE TESTS PASSED' as result;

rollback;
