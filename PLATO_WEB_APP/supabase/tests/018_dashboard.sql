begin;
insert into auth.users(instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-a000-000000000318',
  'authenticated','authenticated','dashboard-fixture@plato.test','{"account_type":"student"}','{}',now(),now());
insert into private.synthetic_practice(student_id,role_slug,skills,accuracy)
values ('00000000-0000-4000-a000-000000000318','cloud-engineer',array[80,65,60,40,50,90],77);
select private.record_topic_signal('00000000-0000-4000-a000-000000000318','dsa.arrays',0.91,'topic_check');

set local role authenticated;
do $$
declare
  settings boolean;
  metrics jsonb;
begin
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-4000-a000-000000000318","aal":"aal1"}',true);
  settings := public.coding_test_mode();
  begin
    perform public.coding_test_mode(not settings);
    raise exception 'A student changed verification';
  exception when insufficient_privilege then null;
  end;
  assert public.coding_test_mode()=settings;
  begin
    perform public.dashboard_insights(gen_random_uuid());
    raise exception 'A student accessed organization analytics';
  exception when insufficient_privilege then null;
  end;
  metrics := public.dashboard_insights();
  assert not (metrics ? 'id');
  assert metrics->>'synthetic'='true';
  assert (metrics#>>'{skills,0}')::numeric=91;
  assert (metrics#>>'{skills,1}')::numeric=65;
  assert (metrics->>'assessment')::numeric=77;
end $$;
rollback;
