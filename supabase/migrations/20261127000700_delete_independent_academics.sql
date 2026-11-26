-- Account deletion (DPDP): an independent student's self-reported/verified
-- academic record is personal data owned only by them, so it is deleted with
-- the account. College records (organization_id set) belong to the college's
-- roster and are only unlinked (user_id -> null) by the existing foreign key.
create function public.delete_independent_academics()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  delete from public.student_academics where user_id = old.id and organization_id is null;
  return old;
end;
$$;
revoke execute on function public.delete_independent_academics() from public, anon, authenticated;

create trigger profiles_delete_independent_academics
  before delete on public.profiles
  for each row execute function public.delete_independent_academics();
