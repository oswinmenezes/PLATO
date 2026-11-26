-- Move RLS helper functions out of the API-exposed `public` schema.
-- They are SECURITY DEFINER; in `public` PostgREST exposes them as
-- /rest/v1/rpc/*, which lets anyone probe e.g. an org's approval status.
-- `private` is not exposed. Policies reference functions by OID, so they keep
-- working after the move. Signed-in users still need USAGE + EXECUTE because
-- policies run with the caller's privileges.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

alter function public.current_account_type()        set schema private;
alter function public.is_platform_admin()           set schema private;
alter function public.is_org_staff_of(uuid)         set schema private;
alter function public.is_org_registrar_of(uuid)     set schema private;
alter function public.is_company_staff_of(uuid)     set schema private;
alter function public.is_company_admin_of(uuid)     set schema private;
alter function public.org_is_approved(uuid)         set schema private;
alter function public.company_is_approved(uuid)     set schema private;

-- This trigger function called the admin check by its old qualified name.
create or replace function public.approval_entity_guard()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_entity text := case tg_table_name when 'organizations' then 'organization' else 'company' end;
  v_admin  boolean := private.is_platform_admin();
begin
  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.rejection_reason := null;
    new.verified_by := null;
    new.verified_at := null;
    new.created_by := coalesce((select auth.uid()), new.created_by);
    return new;
  end if;

  if new.created_by is distinct from old.created_by then
    raise exception 'created_by cannot be changed' using errcode = '42501';
  end if;

  if not v_admin then
    if new.status is distinct from old.status
       or new.rejection_reason is distinct from old.rejection_reason
       or new.verified_by is distinct from old.verified_by
       or new.verified_at is distinct from old.verified_at then
      raise exception 'only a Plato admin can change verification status' using errcode = '42501';
    end if;

    if old.status = 'rejected' then
      new.status := 'pending';
      perform public.audit_write(v_entity || '.resubmitted', v_entity, new.id::text,
        jsonb_build_object('status', old.status), jsonb_build_object('status', new.status), null);
    end if;
    return new;
  end if;

  if new.status is distinct from old.status then
    if new.status in ('rejected', 'suspended') and coalesce(trim(new.rejection_reason), '') = '' then
      raise exception 'a reason is required to reject or suspend' using errcode = '23514';
    end if;
    if new.status = 'approved' then
      new.rejection_reason := null;
    end if;
    new.verified_by := (select auth.uid());
    new.verified_at := now();
    perform public.audit_write(v_entity || '.status_changed', v_entity, new.id::text,
      jsonb_build_object('status', old.status),
      jsonb_build_object('status', new.status),
      new.rejection_reason);
  end if;
  return new;
end;
$$;
revoke execute on function public.approval_entity_guard() from public, anon, authenticated;
