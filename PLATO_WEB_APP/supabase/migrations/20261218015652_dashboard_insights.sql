-- Optional, removable practice fixtures. No writes to academic, assessment,
-- consent, XP or credential records. Production starts with an empty table.
create table private.synthetic_practice (
  student_id uuid primary key references public.profiles on delete cascade,
  role_slug text not null references public.roadmaps(slug),
  skills integer[] not null check (array_length(skills,1)=6 and 0 <= all(skills) and 100 >= all(skills)),
  accuracy integer not null check (accuracy between 0 and 100),
  created_at timestamptz not null default now()
);
revoke all on private.synthetic_practice from public, anon, authenticated;

-- Keep the same six dimensions across all dashboards. For each dimension,
-- measured mastery replaces the generated value as soon as it exists.
create view private.practice_metrics as
with proficiency as (
  select student_id, array[
    round(100*avg(score) filter(where topic_id like 'dsa.%'),1),
    round(100*avg(score) filter(where topic_id ~ '^(python|ml|dl|devops|cloud)[.]|^cs[.](oop|system_design)$'),1),
    round(100*avg(score) filter(where topic_id in ('apt.quant','math.probability_stats','math.linear_algebra')),1),
    round(100*avg(score) filter(where topic_id ~ '^(cs|os)[.]' and topic_id not in ('cs.oop','cs.system_design')),1),
    round(100*avg(score) filter(where topic_id in ('apt.verbal','career.hr')),1),
    round(100*avg(score) filter(where topic_id='apt.logical'),1)
  ] as skills from public.topic_mastery group by student_id
), checks as (
  select student_id, round(100.0*sum(score)/nullif(sum(total),0),1) as accuracy
  from public.topic_check_attempts group by student_id
)
select p.id, coalesce(r.slug, f.role_slug) as role,
  array(select coalesce(m.skills[i],f.skills[i]) from generate_series(1,6) i order by i) as skills,
  coalesce(c.accuracy, f.accuracy) as assessment,
  f.student_id is not null and (r.slug is null or m.skills is null or
    array_position(m.skills,null) is not null or c.accuracy is null) as synthetic
from public.profiles p
left join proficiency m on m.student_id=p.id
left join checks c on c.student_id=p.id
left join public.student_roadmaps sr on sr.student_id=p.id and sr.status='active'
left join public.roadmaps r on r.id=sr.roadmap_id
left join private.synthetic_practice f on f.student_id=p.id
where p.account_type='student';
revoke all on private.practice_metrics from public, anon, authenticated;

create function public.dashboard_insights(p_org uuid default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  cohort jsonb;
begin
  if p_org is null then
    return (select to_jsonb(m)-'id' from private.practice_metrics m where id=auth.uid());
  end if;
  if not coalesce(private.is_org_staff_of(p_org) and private.org_is_approved(p_org),false) then
    raise insufficient_privilege;
  end if;
  select coalesce(jsonb_agg(to_jsonb(m)-'id'),'[]'::jsonb) into cohort
  from private.practice_metrics m join public.student_affiliations f on f.student_id=m.id
  where f.organization_id=p_org and f.status='active';

  return (
    with ranks as (
      select p.id, rank() over(order by coalesce(sum(l.points),0) desc) as position
      from public.profiles p left join public.xp_ledger l on l.user_id=p.id
      where p.account_type='student' and p.show_on_leaderboards group by p.id
    ), colleges as (
      select o.name as college, o.id=p_org as mine,
        count(*) filter(where position<=100) as "top100",
        count(*) filter(where position<=500) as "top500",
        count(*) filter(where position<=1000) as total
      from public.organizations o
      left join public.student_affiliations f on f.organization_id=o.id and f.status='active'
      left join ranks on ranks.id=f.student_id
      where o.status='approved' group by o.id
    )
    select jsonb_build_object(
      'students',cohort,
      'colleges',(select jsonb_agg(colleges order by total desc,college) from colleges),
      'scores',coalesce((select jsonb_agg(er.score) from public.events e
        join public.event_results er on er.event_id=e.id
        where e.owner_type='org' and e.owner_id=p_org and e.kind='mcq_contest'
          and e.status='published' and e.results_published_at <= now() and er.score is not null),'[]'::jsonb)
    )
  );
end $$;
revoke all on function public.dashboard_insights(uuid) from public, anon;
grant execute on function public.dashboard_insights(uuid) to authenticated;

create or replace function public.company_talent(p_company uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(private.is_company_staff_of(p_company) and private.company_is_approved(p_company),false) then
    raise insufficient_privilege;
  end if;
  return (
    with ranks as (
      select p.id, rank() over(order by coalesce(sum(l.points),0) desc) as position
      from public.profiles p left join public.xp_ledger l on l.user_id=p.id
      where p.account_type='student' and p.show_on_leaderboards group by p.id
    ), talent as (
      select p.id, coalesce(nullif(trim(p.display_name),''),'Student') as name,
        o.id as "collegeId", o.name as college, m.role, m.synthetic, ranks.position as rank,
        saved.student_id is not null as saved,
        (select (stats #>> '{solved,all}')::int from public.external_profiles
          where student_id=p.id and platform='leetcode' and verified_at is not null) as leetcode,
        (select (stats->>'contributions')::int from public.external_profiles
          where student_id=p.id and platform='github' and verified_at is not null) as github,
        array(select b.name from public.skill_badge_applications a join public.skill_badges b on b.slug=a.badge_slug
          where a.student_id=p.id and a.status='passed' order by b.name) as badges,
        m.assessment,
        (select round(avg(er.score),1) from public.event_results er join public.events e on e.id=er.event_id
          where er.student_id=p.id and e.results_published_at <= now() and e.kind='mock_session') as mock, m.skills
      from private.recruitment_visibility v join public.profiles p on p.id=v.student_id
      left join public.student_affiliations f on f.student_id=p.id and f.status='active'
      left join public.organizations o on o.id=f.organization_id and o.status='approved'
      join private.practice_metrics m on m.id=p.id
      left join ranks on ranks.id=p.id
      left join private.talent_shortlist saved on saved.student_id=p.id and saved.company_id=p_company
      where p.account_type='student'
    )
    select jsonb_build_object('targets',(select targets from private.industry_targets where company_id=p_company),
      -- Provide only a synthetic aggregate if nobody has opted in.
      'practiceAverages',case when count(*)=0 then
        (select array(select round(avg(f.skills[i]),1) from private.synthetic_practice f
          cross join generate_series(1,6) i group by i order by i)) end,
      'students',coalesce(jsonb_agg(talent order by rank,name,id),'[]'::jsonb)) from talent
  );
end $$;

