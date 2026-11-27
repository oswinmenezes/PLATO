-- Student onboarding: pick your organization from a directory of verified
-- ones, then enter the join code for it.

-- Names and locations of approved organizations (no contact details).
create function public.organization_directory()
returns table (id uuid, name text, city text, state text)
language sql stable security definer
set search_path = ''
as $$
  select o.id, o.name, o.registration_details ->> 'city', o.registration_details ->> 'state'
  from public.organizations o
  where o.status = 'approved'
    and (select account_type from public.profiles where id = (select auth.uid())) = 'student'
  order by o.name;
$$;

-- Redeem a code for a chosen organization. A code that exists but belongs to a
-- different organization gets the same generic answer and counts as a failed
-- attempt, so this reveals nothing extra and stays rate-limited.
create function public.redeem_join_code_for(p_org uuid, p_code text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if exists (select 1 from public.student_join_codes
             where code_hash = private.join_code_hash(p_code) and organization_id <> p_org) then
    insert into public.join_code_attempts (user_id, ip, success) values (v_uid, public.request_ip(), false);
    return jsonb_build_object('ok', false, 'message', 'That code is not valid. Check it and try again, or ask your college for a new one.');
  end if;
  return public.redeem_join_code(p_code);
end;
$$;

revoke execute on function public.organization_directory() from public, anon;
revoke execute on function public.redeem_join_code_for(uuid, text) from public, anon;
grant execute on function public.organization_directory() to authenticated;
grant execute on function public.redeem_join_code_for(uuid, text) to authenticated;
