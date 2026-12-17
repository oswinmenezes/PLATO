-- Invites accepted without the link, matched on the signed-in email. Rolled back.
-- Success prints 'ALL INVITE EMAIL TESTS PASSED'.

begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.email, u.meta::jsonb, '{}', now(), now()
from (values
  ('00000000-0000-4000-a000-000000000d01', 'i-rg@plato.test',  '{"account_type":"org_staff"}'),
  ('00000000-0000-4000-a000-000000000d02', 'i-po@plato.test',  '{"account_type":"org_staff"}'),
  ('00000000-0000-4000-a000-000000000d03', 'i-x@plato.test',   '{"account_type":"org_staff"}'),
  ('00000000-0000-4000-a000-000000000d04', 'i-ad@plato.test',  '{}')
) as u(id, email, meta);
update public.profiles set account_type = 'platform_admin' where id = '00000000-0000-4000-a000-000000000d04';
insert into public.organizations (id, name, official_email, created_by)
values ('00000000-0000-4000-b000-000000000d01', 'Invite Org', 'i@org.test', '00000000-0000-4000-a000-000000000d01');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000d04","role":"authenticated","aal":"aal2"}', true);
update public.organizations set status = 'approved' where id = '00000000-0000-4000-b000-000000000d01';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000d01","role":"authenticated","email":"i-rg@plato.test"}', true);
select public.create_org_invite('00000000-0000-4000-b000-000000000d01', 'I-PO@plato.test', 'placement_officer');

-- Someone else sees nothing and cannot accept it.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000d03","role":"authenticated","email":"i-x@plato.test"}', true);
do $$
begin
  if exists (select 1 from public.my_org_invites()) then raise exception 'FAIL 1a: sees another person''s invite'; end if;
  if (public.accept_my_org_invite((select id from public.org_invites limit 1))->>'ok')::boolean then
    raise exception 'FAIL 1b: accepted another person''s invite';
  end if;
end $$;

-- The invited person had started registering a new org; accepting drops it.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000d02","role":"authenticated","email":"i-po@plato.test"}', true);
insert into public.organizations (id, name, official_email) values ('00000000-0000-4000-b000-000000000d02', 'Accidental Org', 'a@org.test');
do $$
declare inv uuid;
begin
  select id into inv from public.my_org_invites();
  if inv is null or (select organization_name from public.my_org_invites()) <> 'Invite Org' then
    raise exception 'FAIL 2a: own invite not listed';
  end if;
  if not (public.accept_my_org_invite(inv)->>'ok')::boolean then raise exception 'FAIL 2b: could not accept own invite'; end if;
  if (select organization_id from public.org_members where user_id = auth.uid()) <> '00000000-0000-4000-b000-000000000d01' then
    raise exception 'FAIL 2c: not a member of the inviting org';
  end if;
  if exists (select 1 from public.my_org_invites()) then raise exception 'FAIL 2d: accepted invite still listed'; end if;
end $$;

reset role;
do $$
begin
  if exists (select 1 from public.organizations where id = '00000000-0000-4000-b000-000000000d02') then
    raise exception 'FAIL 3a: abandoned registration not dropped';
  end if;
end $$;

select 'ALL INVITE EMAIL TESTS PASSED' as result;

rollback;
