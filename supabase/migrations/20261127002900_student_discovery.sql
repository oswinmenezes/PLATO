-- Apply the same visibility check to searches and individual lookups.
-- Rank before filtering so search terms and recruitment consent do not change XP ranks.
create function public.discover_students(p_query text default '', p_user uuid default null, p_offset int default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  viewer uuid := auth.uid();
  kind public.account_type;
begin
  select account_type into kind from public.profiles where id=viewer and role_confirmed_at is not null;
  if not coalesce(case kind
    when 'student' then true
    when 'platform_admin' then private.is_platform_admin()
    when 'company_staff' then exists (
      select from public.company_members m where m.user_id=viewer and private.company_is_approved(m.company_id))
    when 'org_staff' then exists (
      select from public.org_members m where m.user_id=viewer and private.org_is_approved(m.organization_id))
    else false end, false) then
    raise insufficient_privilege;
  end if;

  return (
    with scored as (
      select p.id, p.display_name, p.show_on_leaderboards,
        coalesce(sum(l.points),0)::bigint as xp
      from public.profiles p left join public.xp_ledger l on l.user_id=p.id
      where p.account_type='student'
      group by p.id
    ), ranked as (
      select *, case when show_on_leaderboards then
        rank() over(partition by show_on_leaderboards order by xp desc) end as rank
      from scored
    ), matches as materialized (
      select r.* from ranked r
      where case when kind='company_staff' then
        exists(select from private.recruitment_visibility v where v.student_id=r.id)
        else r.show_on_leaderboards or r.id=viewer end
      and case when p_user is not null then r.id=p_user
        else r.id<>viewer and strpos(lower(coalesce(r.display_name,'Student')),lower(trim(p_query)))>0 end
      order by r.xp desc,r.display_name,r.id
      limit 25 offset greatest(p_offset,0)
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'user_id',m.id, 'display_name',m.display_name, 'xp',m.xp, 'level',public.xp_level(m.xp),
      'rank',m.rank, 'is_me',m.id=viewer,
      'current_streak',s.current_streak, 'longest_streak',s.longest_streak,
      'following',exists(select from public.follows f where f.follower_id=viewer and f.followee_id=m.id)
    ) || case when p_user is null then '{}'::jsonb else jsonb_build_object(
      'followers',(select count(*) from public.follows where followee_id=m.id),
      'followingCount',(select count(*) from public.follows where follower_id=m.id),
      'badges',private.badges(m.id),
      'activeDays', (select jsonb_object_agg(weekday,days) from (
        select extract(dow from day)::int weekday, count(distinct day) days
        from public.xp_ledger where user_id=m.id and day between current_date-364 and current_date
        group by 1
      ) weekly),
      'skills',array(select b.name from public.skill_badge_applications a
        join public.skill_badges b on b.slug=a.badge_slug
        where a.student_id=m.id and a.status='passed' order by b.name),
      'coding',(select jsonb_object_agg(e.platform,jsonb_build_object(
        'stats',e.stats,'handle',e.handle,'fetchedAt',e.last_fetched_at))
        from public.external_profiles e where e.student_id=m.id and e.verified_at is not null),
      'codingRanks',case when m.show_on_leaderboards then (
        select jsonb_object_agg(t.metric,t.position) from (
          select ep.student_id, metric, rank() over(partition by metric order by amount desc) as position
          from public.external_profiles ep join public.profiles p on p.id=ep.student_id
          cross join lateral (values
            ('dsa',(ep.stats #>> '{solved,all}')::int),
            ('github_contributions',(ep.stats->>'contributions')::int),
            ('github_stars',(ep.stats->>'stars')::int)
          ) as metrics(metric,amount)
          where p.account_type='student' and p.show_on_leaderboards and ep.verified_at is not null and amount>0
        ) t where t.student_id=m.id
      ) end
    ) end order by m.xp desc,m.display_name,m.id),'[]'::jsonb)
    from matches m cross join lateral private.streaks(m.id) s
  );
end $$;
revoke all on function public.discover_students(text,uuid,int) from public, anon;
grant execute on function public.discover_students(text,uuid,int) to authenticated;
