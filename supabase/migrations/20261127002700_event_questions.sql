-- MCQ questions for assessment (mcq_contest) events, authored by the event manager.
create table public.event_questions (
  id            uuid primary key default gen_random_uuid(),
  event_id      uuid not null references public.events (id) on delete cascade,
  position      integer not null default 0 check (position >= 0),
  prompt        text not null check (char_length(trim(prompt)) between 1 and 2000),
  options       text[] not null check (array_length(options, 1) between 2 and 6),
  correct_index integer not null check (correct_index >= 0),
  explanation   text not null default '' check (char_length(explanation) <= 2000),
  created_at    timestamptz not null default now(),
  constraint event_questions_correct_index check (correct_index < array_length(options, 1))
);
create index event_questions_event_idx on public.event_questions (event_id, position);
alter table public.event_questions enable row level security;

revoke all on public.event_questions from anon, authenticated;
grant select, insert, update, delete on public.event_questions to authenticated;

-- Anyone who can see the event can read its questions? No - questions are sensitive before/during.
-- Managers can read/write. Students can read only when results are published (or when taking - handled by app later).
create policy "event_questions_select_manager" on public.event_questions
  for select to authenticated
  using (exists (
    select 1 from public.events e
    where e.id = event_questions.event_id
      and private.can_manage_events(e.owner_type, e.owner_id)
  ));

create policy "event_questions_select_published" on public.event_questions
  for select to authenticated
  using (exists (
    select 1 from public.events e
    where e.id = event_questions.event_id
      and e.results_published_at is not null
      and private.event_audience_includes_me(e.owner_type, e.owner_id)
  ));

create policy "event_questions_insert" on public.event_questions
  for insert to authenticated
  with check (exists (
    select 1 from public.events e
    where e.id = event_questions.event_id
      and private.can_manage_events(e.owner_type, e.owner_id)
  ));

create policy "event_questions_update" on public.event_questions
  for update to authenticated
  using (exists (
    select 1 from public.events e
    where e.id = event_questions.event_id
      and private.can_manage_events(e.owner_type, e.owner_id)
  ))
  with check (exists (
    select 1 from public.events e
    where e.id = event_questions.event_id
      and private.can_manage_events(e.owner_type, e.owner_id)
  ));

create policy "event_questions_delete" on public.event_questions
  for delete to authenticated
  using (exists (
    select 1 from public.events e
    where e.id = event_questions.event_id
      and private.can_manage_events(e.owner_type, e.owner_id)
  ));
