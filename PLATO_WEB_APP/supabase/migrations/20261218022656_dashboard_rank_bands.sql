create or replace function public.dashboard_insights(p_org uuid default null)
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
        count(*) filter(where position<=3) as "top3",
        count(*) filter(where position<=5) as "top5",
        count(*) filter(where position<=8) as total
      from public.organizations o
      left join public.student_affiliations f on f.organization_id=o.id and f.status='active'
      left join ranks on ranks.id=f.student_id
      where o.status='approved' group by o.id
    )
    select jsonb_build_object(
      'students',cohort,
      'colleges',(select jsonb_agg(colleges order by "top3" desc,college) from colleges),
      'scores',coalesce((select jsonb_agg(er.score) from public.events e
        join public.event_results er on er.event_id=e.id
        where e.owner_type='org' and e.owner_id=p_org and e.kind='mcq_contest'
          and e.status='published' and e.results_published_at <= now() and er.score is not null),'[]'::jsonb)
    )
  );
end $$;
