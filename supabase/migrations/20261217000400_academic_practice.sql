-- PDF-derived questions and answer keys must stay out of the shared question bank.
create table public.academic_practice_runs (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  subject text not null check (length(subject) between 1 and 120),
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  questions jsonb not null check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) = 5),
  answers jsonb,
  correct_count smallint check (correct_count between 0 and 5),
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  check ((answers is null) = (completed_at is null) and (correct_count is null) = (completed_at is null))
);
create index academic_practice_student on public.academic_practice_runs(student_id, created_at desc);
alter table public.academic_practice_runs enable row level security;
revoke all on public.academic_practice_runs from public, anon, authenticated;
grant select, insert, update on public.academic_practice_runs to service_role;
-- Only non-sensitive history fields can be read directly by the owner.
grant select(id, student_id, subject, difficulty, created_at, completed_at, correct_count)
  on public.academic_practice_runs to authenticated;
create policy academic_practice_history on public.academic_practice_runs
  for select to authenticated using (student_id = (select auth.uid()));
