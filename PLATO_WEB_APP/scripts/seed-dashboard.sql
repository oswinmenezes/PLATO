-- Run explicitly on a test project after the dashboard_insights migration.
-- Reruns only fill missing fixtures. To undo, clear private.synthetic_practice.
with cohort as (
  select p.id, row_number() over(partition by f.organization_id order by p.id) - 1 as n
  from public.profiles p
  left join public.student_affiliations f on f.student_id=p.id and f.status='active'
  where p.account_type='student'
), generated as (
  select id, n,
    array(select least(99, 43 + 19*(n%3)::int + get_byte(decode(md5(id::text),'hex'),i)%31 - 15)
      from generate_series(0,5) i order by i) as skills
  from cohort
)
insert into private.synthetic_practice(student_id,role_slug,skills,accuracy)
select id, (array['software-engineering','cloud-engineer','ai-ml-engineer','devops-engineer'])[
  1+(n::int+get_byte(decode(md5(id::text),'hex'),7))%4],
  skills, (select round(avg(x)) from unnest(skills) x)
from generated
on conflict(student_id) do nothing
returning true as seeded;
