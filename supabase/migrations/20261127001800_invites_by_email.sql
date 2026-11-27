-- Invited staff shouldn't need the link: when they sign in with the invited
-- email, show their pending invites and let them accept directly.

create function public.my_org_invites()
returns table (id uuid, organization_name text, role public.org_role, expires_at timestamptz)
language sql stable security definer
set search_path = ''
as $$
  select i.id, o.name, i.role, i.expires_at
  from public.org_invites i
  join public.organizations o on o.id = i.organization_id and o.status = 'approved'
  where i.email = lower((select auth.jwt()) ->> 'email')
    and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
  order by i.created_at desc;
$$;

create function public.accept_my_org_invite(p_invite uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_email text := lower((select auth.jwt()) ->> 'email');
  inv public.org_invites;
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
  if exists (select 1 from public.org_members where user_id = v_uid) then
    return jsonb_build_object('ok', false, 'message', 'Your account already belongs to an organization.');
  end if;
  if not private.org_is_approved(inv.organization_id) then
    return jsonb_build_object('ok', false, 'message', 'This organization is not verified.');
  end if;
  -- If they had started registering a new organization, that request is dropped
  -- automatically once they leave it (drop_orphaned_request).
  insert into public.org_members (user_id, organization_id, role, added_by)
  values (v_uid, inv.organization_id, inv.role, inv.invited_by);
  update public.org_invites set accepted_at = now(), accepted_by = v_uid where id = inv.id;
  perform public.audit_write('org_invite.accepted', 'organization', inv.organization_id::text, null,
    jsonb_build_object('role', inv.role, 'via', 'email match'), null);
  return jsonb_build_object('ok', true, 'message', 'Welcome aboard.');
end;
$$;

revoke execute on function public.my_org_invites() from public, anon;
revoke execute on function public.accept_my_org_invite(uuid) from public, anon;
grant execute on function public.my_org_invites() to authenticated;
grant execute on function public.accept_my_org_invite(uuid) to authenticated;
