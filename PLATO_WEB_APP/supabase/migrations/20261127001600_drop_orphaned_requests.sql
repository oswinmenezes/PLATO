-- A pending or rejected college/company request whose last staff member is
-- gone (left or deleted their account) is useless: delete it. Approved ones
-- are kept because they can hold student records, jobs and history.

create function public.drop_orphaned_request()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'org_members' then
    if not exists (select 1 from public.org_members where organization_id = old.organization_id)
       and exists (select 1 from public.organizations where id = old.organization_id and status in ('pending', 'rejected')) then
      perform public.audit_write('organization.request_dropped', 'organization', old.organization_id::text, null, null,
        'No staff left on an unapproved request');
      delete from public.organizations where id = old.organization_id;
    end if;
  else
    if not exists (select 1 from public.company_members where company_id = old.company_id)
       and exists (select 1 from public.companies where id = old.company_id and status in ('pending', 'rejected')) then
      perform public.audit_write('company.request_dropped', 'company', old.company_id::text, null, null,
        'No staff left on an unapproved request');
      delete from public.companies where id = old.company_id;
    end if;
  end if;
  return old;
end;
$$;
revoke execute on function public.drop_orphaned_request() from public, anon, authenticated;

create trigger org_members_drop_orphaned_request after delete on public.org_members
  for each row execute function public.drop_orphaned_request();
create trigger company_members_drop_orphaned_request after delete on public.company_members
  for each row execute function public.drop_orphaned_request();

-- Clean up requests already orphaned before this fix.
delete from public.organizations o
 where o.status in ('pending', 'rejected')
   and not exists (select 1 from public.org_members m where m.organization_id = o.id);
delete from public.companies c
 where c.status in ('pending', 'rejected')
   and not exists (select 1 from public.company_members m where m.company_id = c.id);
