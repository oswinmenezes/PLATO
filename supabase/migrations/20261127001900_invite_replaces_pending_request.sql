-- Accepting an invite while you have only an unapproved registration of your
-- own (pending/rejected) moves you over; the abandoned request is then dropped
-- by drop_orphaned_request. Membership of an approved organization still blocks.

create or replace function public.accept_my_org_invite(p_invite uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_email text := lower((select auth.jwt()) ->> 'email');
  inv public.org_invites;
  v_current uuid;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  select * into inv from public.org_invites
   where id = p_invite and email = v_email
     and accepted_at is null and revoked_at is null and expires_at > now()
   for update;
  if not found then
    return jsonb_build_object('ok', false, 'message', 'This invite is no longer valid. Ask the registrar for a new one.');
  end if;
  if (select account_type from public.profiles where id = v_uid) <> 'org_staff' then
    return jsonb_build_object('ok', false, 'message', 'Only organization staff accounts can accept this invite.');
  end if;
  if not private.org_is_approved(inv.organization_id) then
    return jsonb_build_object('ok', false, 'message', 'This organization is not verified.');
  end if;

  select organization_id into v_current from public.org_members where user_id = v_uid;
  if v_current is not null then
    if exists (select 1 from public.organizations where id = v_current and status in ('pending', 'rejected')) then
      delete from public.org_members where user_id = v_uid;   -- abandons the unapproved registration
    else
      return jsonb_build_object('ok', false, 'message', 'Your account already belongs to an organization.');
    end if;
  end if;

  insert into public.org_members (user_id, organization_id, role, added_by)
  values (v_uid, inv.organization_id, inv.role, inv.invited_by);
  update public.org_invites set accepted_at = now(), accepted_by = v_uid where id = inv.id;
  perform public.audit_write('org_invite.accepted', 'organization', inv.organization_id::text, null,
    jsonb_build_object('role', inv.role, 'via', 'email match'), null);
  return jsonb_build_object('ok', true, 'message', 'Welcome aboard.');
end;
$$;
revoke execute on function public.accept_my_org_invite(uuid) from public, anon;
grant execute on function public.accept_my_org_invite(uuid) to authenticated;
