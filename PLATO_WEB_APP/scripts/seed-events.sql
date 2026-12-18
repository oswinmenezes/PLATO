do $$
declare host record; item record; eid uuid; start_time timestamptz; added int;
begin
for host in select id,'org'::public.event_owner_type kind from public.organizations where status='approved'
 union all select id,'company'::public.event_owner_type from public.companies where status='approved'
loop
 for item in select * from (values
 ('past','Data structures assessment',-5,'mcq_contest'::public.event_kind),
 ('next','Data structures practice test',3,'mcq_contest'::public.event_kind),
 ('workshop','Interview preparation workshop',6,'other'::public.event_kind)
 ) x(code,title,days,kind)
 loop
 eid := md5('plato-events-sample-v1/'||host.kind||'/'||host.id||'/'||item.code)::uuid;
 start_time := date_trunc('day',now())+interval '10 hours'+item.days*interval '1 day';
 insert into public.events(id,title,description,kind,owner_type,owner_id,mode,starts_at,ends_at,registration_closes_at,capacity,status,results_published_at,created_at)
 values(eid,'[Sample] '||item.title,'Synthetic event for dashboard testing.',item.kind,host.kind,host.id,'online',start_time,start_time+interval '30 minutes',start_time-interval '1 hour',40,'published',case when item.days<0 then start_time+interval '1 hour' end,least(now(),start_time-interval '4 days'))
 on conflict(id) do nothing;
 get diagnostics added = row_count;
 if added=0 then continue; end if;
 if item.kind='mcq_contest' then
 insert into public.event_questions(event_id,position,prompt,options,correct_index,explanation)
 select eid,pos,prompt,opts,answer,reason from (values
 (0,'Which structure uses FIFO order?',array['Stack','Queue','Set'],1,'A queue removes the oldest item first.'),
 (1,'Which operation removes the top of a stack?',array['Pop','Push','Peek'],0,'Pop removes the top item.'),
 (2,'What does binary search require of an array?',array['Unique keys','Sorted keys','An even length'],1,'Ordering lets each comparison discard half the search range.'),
 (3,'Which structure is typically used for breadth-first traversal?',array['Stack','Heap','Queue'],2,'A queue processes vertices in discovery order.'),
 (4,'What is the time complexity of scanning all n entries once?',array['O(1)','O(log n)','O(n)'],2,'The number of visits grows linearly.')
 ) q(pos,prompt,opts,answer,reason);
 end if;
 if item.days<0 then
 insert into public.event_registrations(event_id,student_id,registered_at)
 select eid,p.id,start_time-interval '2 days' from public.profiles p where p.account_type='student'
 and (host.kind='company' or exists(select from public.student_affiliations f where f.student_id=p.id and f.organization_id=host.id and f.status='active'));
 get diagnostics added = row_count;
 update public.events set registered_count=added where id=eid;
 insert into public.event_results(event_id,student_id,score,rank,remarks,created_at)
 select eid,student_id,score,rank() over(order by score desc),'Synthetic practice result', start_time+interval '30 minutes'
 from (select student_id,20*(1+(row_number() over(order by md5(student_id::text||eid::text)))%5) score
 from public.event_registrations where event_id=eid) s;
 end if;
 end loop;
end loop;
end $$;
