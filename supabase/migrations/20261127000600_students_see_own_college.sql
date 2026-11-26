-- Students may read the organization they are actively affiliated with
-- (to show "Verified by <College>" on their profile).
create function private.is_active_student_of(p_org uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.student_affiliations
    where student_id = (select auth.uid()) and organization_id = p_org and status = 'active'
  );
$$;
revoke all on function private.is_active_student_of(uuid) from public, anon;
grant execute on function private.is_active_student_of(uuid) to authenticated;

create policy organizations_select_own_students on public.organizations
  for select to authenticated
  using (private.is_active_student_of(id));
