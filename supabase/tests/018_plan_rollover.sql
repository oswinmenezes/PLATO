do $$
declare
  sample jsonb := '{"finishBy":"2026-12-20","days":[
    {"day":"2026-12-16","tasks":[{"id":"done","minutes":10},{"id":"a","minutes":20}]},
    {"day":"2026-12-17","tasks":[{"id":"b","minutes":15}]},
    {"day":"2026-12-18","tasks":[{"id":"c","minutes":30}]},
    {"day":"2026-12-20","tasks":[{"id":"d","source":"deadline","minutes":15}]}
  ]}';
  result jsonb;
begin
  result := private.rebalance_plan(sample, '2026-12-16', '2026-12-18', 30,
    '["2026-12-19"]', '["done"]', '2027-01-01');
  if result->>'finishBy' is distinct from '2026-12-21'
    or result#>>'{days,0,tasks,0,id}' is distinct from 'done'
    or result#>>'{days,1,tasks,0,day}' is distinct from '2026-12-18'
    or result#>>'{days,1,tasks,0,id}' is distinct from 'a'
    or result#>>'{days,2,tasks,0,id}' is distinct from 'd'
    or result#>>'{days,2,tasks,1,id}' is distinct from 'b'
    or result#>>'{days,2,minutes}' is distinct from '30'
    or result#>>'{days,3,tasks,0,id}' is distinct from 'c'
    or jsonb_array_length(jsonb_path_query_array(result, '$.days[*].tasks[*]')) <> 5
  then raise exception 'incorrect rollover: %', result; end if;
  if private.rebalance_plan(result, '2026-12-18', '2026-12-18', 30,
    '[]', '[]', '2027-01-01') is distinct from result then raise exception 'duplicate rollover'; end if;
  result := private.rebalance_plan(sample, '2026-12-16', '2026-12-18', 30,
    '["2026-12-19"]', '["done"]', '2026-12-20');
  if result#>>'{days,2,overBudget}' is distinct from 'true'
    or result->>'finishBy' is distinct from '2026-12-20' then raise exception 'overlap'; end if;
  if private.rebalance_plan(sample, '2026-12-16', '2026-12-18', 30,
    '[]', '["done","a","b"]', '2027-01-01') is distinct from sample then raise exception 'all done'; end if;
end;
$$;
