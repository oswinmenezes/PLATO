-- Fix: deleting an account failed when that person had created an
-- organization/company or decided on one, because approval_entity_guard
-- refused ANY change to created_by / verified_by, including the
-- ON DELETE SET NULL that account deletion performs. Allow those columns to
-- become null (and only null); everything else is unchanged.

create or replace function public.approval_entity_guard()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_entity text := case tg_table_name when 'organizations' then 'organization' else 'company' end;
  v_admin  boolean := private.is_platform_admin();
  -- Account deletion nulls these through foreign keys; that is allowed.
  v_unlink_only boolean;
begin
  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.rejection_reason := null;
    new.verified_by := null;
    new.verified_at := null;
    new.created_by := coalesce((select auth.uid()), new.created_by);
    return new;
  end if;

  if new.created_by is distinct from old.created_by and new.created_by is not null then
    raise exception 'created_by cannot be changed' using errcode = '42501';
  end if;

  v_unlink_only := new.verified_by is null and old.verified_by is not null
    and (new.status, new.rejection_reason, new.verified_at) is not distinct from (old.status, old.rejection_reason, old.verified_at);

  if not v_admin then
    if not v_unlink_only and (
         new.status is distinct from old.status
         or new.rejection_reason is distinct from old.rejection_reason
         or new.verified_by is distinct from old.verified_by
         or new.verified_at is distinct from old.verified_at) then
      raise exception 'only a Plato admin can change verification status' using errcode = '42501';
    end if;

    if old.status = 'rejected' and new.created_by is not distinct from old.created_by and not v_unlink_only then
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
