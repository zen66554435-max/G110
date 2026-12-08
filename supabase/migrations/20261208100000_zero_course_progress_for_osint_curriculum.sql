create table if not exists public.zero_course_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null,
  completed_lessons integer[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key(user_id,course_id),
  constraint zero_course_progress_course_id_check check(course_id='osint-foundations')
);
alter table public.zero_course_progress enable row level security;
revoke all on public.zero_course_progress from anon,authenticated;
grant select,insert,update on public.zero_course_progress to authenticated;
drop policy if exists "members read own course progress" on public.zero_course_progress;
drop policy if exists "members insert own course progress" on public.zero_course_progress;
drop policy if exists "members update own course progress" on public.zero_course_progress;
create policy "members read own course progress" on public.zero_course_progress
for select to authenticated using(user_id=(select auth.uid()));
create policy "members insert own course progress" on public.zero_course_progress
for insert to authenticated with check(user_id=(select auth.uid()));
create policy "members update own course progress" on public.zero_course_progress
for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
do $$
begin
  if not exists(select 1 from pg_constraint where conname='zero_course_progress_lessons_check' and conrelid='public.zero_course_progress'::regclass) then
    alter table public.zero_course_progress add constraint zero_course_progress_lessons_check
      check(completed_lessons <@ array[0,1,2,3,4,5,6,7,8,9,10,11]::integer[]);
  end if;
end $$;
