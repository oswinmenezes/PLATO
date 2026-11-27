-- "At least one registrar" only matters for approved (or suspended)
-- organizations; an unapproved request left without staff is simply dropped.
create or replace function public.org_members_keep_registrar()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare v_org uuid := coalesce(old.organization_id, new.organization_id);
begin
  if old.role = 'registrar'
     and (tg_op = 'DELETE' or new.role <> 'registrar')
     and exists (select 1 from public.profiles where id = old.user_id)                                  -- not an account deletion
     and exists (select 1 from public.organizations where id = v_org and status in ('approved', 'suspended'))
     and not exists (select 1 from public.org_members
                     where organization_id = v_org and role = 'registrar' and user_id <> old.user_id) then
    raise exception 'a college needs at least one registrar' using errcode = '23514';
  end if;
  return coalesce(new, old);
end;
$$;
revoke execute on function public.org_members_keep_registrar() from public, anon, authenticated;

-- The invite-link path behaves the same as the email-match path.
create or replace function public.accept_org_invite(p_token text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare v_id uuid;
begin
  select id into v_id from public.org_invites
   where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
  if v_id is null then
    return jsonb_build_object('ok', false, 'message', 'This invite is invalid or has expired. Ask the registrar for a new one.');
  end if;
  if (select email from public.org_invites where id = v_id) <> lower((select auth.jwt()) ->> 'email') then
    return jsonb_build_object('ok', false, 'message', 'This invite was sent to a different email address. Sign in with that address.');
  end if;
  return public.accept_my_org_invite(v_id);
end;
$$;
revoke execute on function public.accept_org_invite(text) from public, anon;
grant execute on function public.accept_org_invite(text) to authenticated;
