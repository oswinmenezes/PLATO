-- Test sync never sets verified_at. The verified handle index, rankings and
-- recruiter queries continue to require a genuine proof of ownership.
create table private.coding_settings (
  singleton boolean primary key default true check (singleton),
  test_mode boolean not null default false
);
revoke all on private.coding_settings from public, anon, authenticated;
insert into private.coding_settings default values;

create function public.coding_test_mode(p_enabled boolean default null)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_enabled is not null then
    if not coalesce(private.is_platform_admin(), false) then
      raise insufficient_privilege;
    end if;
    update private.coding_settings set test_mode = p_enabled where singleton;
  end if;
  return coalesce((select test_mode from private.coding_settings where singleton), false);
end $$;
revoke all on function public.coding_test_mode(boolean) from public, anon;
grant execute on function public.coding_test_mode(boolean) to authenticated;
