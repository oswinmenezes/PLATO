-- Discovery is a separate opt-in from applying to a job or joining a leaderboard.
create table private.recruitment_visibility (
  student_id uuid primary key references public.profiles on delete cascade,
  granted_at timestamptz not null default now()
);
create table private.talent_shortlist (
  company_id uuid references public.companies on delete cascade,
  student_id uuid references private.recruitment_visibility on delete cascade,
  primary key (company_id, student_id)
);
create table private.industry_targets (
  company_id uuid primary key references public.companies on delete cascade,
  targets jsonb not null
);
revoke all on private.recruitment_visibility, private.talent_shortlist, private.industry_targets from public, anon, authenticated;

create function public.recruitment_visibility(p_visible boolean default null)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not exists(select from public.profiles where id = auth.uid() and account_type = 'student') then
    raise insufficient_privilege;
  end if;
  if p_visible then
    insert into private.recruitment_visibility(student_id) values(auth.uid()) on conflict do nothing;
  elsif p_visible = false then
    delete from private.recruitment_visibility where student_id = auth.uid();
  end if;
  return exists(select from private.recruitment_visibility where student_id = auth.uid());
end $$;

create function public.save_talent(p_company uuid, p_student uuid, p_save boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(private.is_company_staff_of(p_company) and private.company_is_approved(p_company),false) then
    raise insufficient_privilege;
  end if;
  if p_save then
    insert into private.talent_shortlist values(p_company,p_student) on conflict do nothing;
  else
    delete from private.talent_shortlist where company_id=p_company and student_id=p_student;
  end if;
end $$;

create function public.save_industry_targets(p_company uuid, p_targets jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(private.is_company_staff_of(p_company) and private.company_is_approved(p_company),false) then
    raise insufficient_privilege;
  end if;
  if jsonb_typeof(p_targets) <> 'array' or jsonb_array_length(p_targets) <> 6
    or exists(select from jsonb_array_elements(p_targets) x where jsonb_typeof(x) <> 'number'
      or x::text !~ '^([1-9][0-9]?|100)$') then
    raise invalid_parameter_value;
  end if;
  insert into private.industry_targets values(p_company,p_targets)
    on conflict(company_id) do update set targets=excluded.targets;
end $$;

create function public.company_talent(p_company uuid)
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
        o.id as "collegeId", o.name as college, r.slug as role, ranks.position as rank,
        saved.student_id is not null as saved,
        (select (stats #>> '{solved,all}')::int from public.external_profiles
          where student_id=p.id and platform='leetcode' and verified_at is not null) as leetcode,
        (select (stats->>'contributions')::int from public.external_profiles
          where student_id=p.id and platform='github' and verified_at is not null) as github,
        array(select b.name from public.skill_badge_applications a join public.skill_badges b on b.slug=a.badge_slug
          where a.student_id=p.id and a.status='passed' order by b.name) as badges,
        (select round(100.0*sum(score)/nullif(sum(total),0),1) from public.topic_check_attempts
          where student_id=p.id) as assessment,
        (select round(avg(er.score),1) from public.event_results er join public.events e on e.id=er.event_id
          where er.student_id=p.id and e.results_published_at <= now() and e.kind='mock_session') as mock,
        (select array[
          round(100*avg(score) filter(where topic_id like 'dsa.%'),1),
          round(100*avg(score) filter(where topic_id ~ '^(python|ml|dl|devops|cloud)[.]|^cs[.](oop|system_design)$'),1),
          round(100*avg(score) filter(where topic_id in ('apt.quant','math.probability_stats','math.linear_algebra')),1),
          round(100*avg(score) filter(where topic_id ~ '^(cs|os)[.]' and topic_id not in ('cs.oop','cs.system_design')),1),
          round(100*avg(score) filter(where topic_id in ('apt.verbal','career.hr')),1),
          round(100*avg(score) filter(where topic_id='apt.logical'),1)
        ] from public.topic_mastery where student_id=p.id) as skills
      from private.recruitment_visibility v join public.profiles p on p.id=v.student_id
      left join public.student_affiliations f on f.student_id=p.id and f.status='active'
      left join public.organizations o on o.id=f.organization_id and o.status='approved'
      left join public.student_roadmaps sr on sr.student_id=p.id and sr.status='active'
      left join public.roadmaps r on r.id=sr.roadmap_id
      left join ranks on ranks.id=p.id
      left join private.talent_shortlist saved on saved.student_id=p.id and saved.company_id=p_company
      where p.account_type='student'
    )
    select jsonb_build_object('targets',(select targets from private.industry_targets where company_id=p_company),
      'students',coalesce(jsonb_agg(talent order by rank,name,id),'[]'::jsonb)) from talent
  );
end $$;

revoke all on function public.company_talent(uuid), public.save_industry_targets(uuid,jsonb),
 public.save_talent(uuid,uuid,boolean), public.recruitment_visibility(boolean) from public, anon;
grant execute on function public.company_talent(uuid), public.save_industry_targets(uuid,jsonb),
 public.save_talent(uuid,uuid,boolean), public.recruitment_visibility(boolean) to authenticated;
