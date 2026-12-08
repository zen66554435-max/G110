create schema if not exists private;

create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 4 and 120),
  category text not null check (category in ('programming','defense','linux','forensics')),
  difficulty text not null check (difficulty in ('beginner','intermediate','advanced','expert')),
  points integer not null check (points between 10 and 1000),
  duration_minutes integer not null default 30 check (duration_minutes between 5 and 240),
  description text not null check (char_length(description) between 10 and 1000),
  instructions text not null check (char_length(instructions) between 10 and 5000),
  hints text[] not null default '{}',
  status text not null default 'published' check (status in ('draft','published','closed')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists private.challenge_answer_keys (
  challenge_id uuid primary key references public.challenges(id) on delete cascade,
  answer_hash text not null
);

create table if not exists public.challenge_submissions (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  answer text not null check (char_length(answer) between 1 and 500),
  is_correct boolean not null default false,
  points_awarded integer not null default 0 check (points_awarded >= 0),
  submitted_at timestamptz not null default now()
);

create index if not exists challenges_status_created_idx on public.challenges(status, created_at desc);
create index if not exists challenge_submissions_user_idx on public.challenge_submissions(user_id, submitted_at desc);
create index if not exists challenge_submissions_challenge_idx on public.challenge_submissions(challenge_id, submitted_at desc);

alter table public.challenges enable row level security;
alter table public.challenge_submissions enable row level security;
alter table private.challenge_answer_keys enable row level security;

revoke all on public.challenges from anon, authenticated;
grant select on public.challenges to authenticated;
revoke all on public.challenge_submissions from anon, authenticated;
grant select on public.challenge_submissions to authenticated;
revoke all on private.challenge_answer_keys from public, anon, authenticated;

drop policy if exists "published challenges visible to members" on public.challenges;
create policy "published challenges visible to members"
on public.challenges for select to authenticated
using (status = 'published' or public.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists "members read own challenge submissions" on public.challenge_submissions;
create policy "members read own challenge submissions"
on public.challenge_submissions for select to authenticated
using (user_id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin'::public.app_role));

create or replace function private.admin_create_challenge(
  _title text, _category text, _difficulty text, _points integer,
  _duration_minutes integer, _description text, _instructions text,
  _hints text[], _answer text, _status text default 'published'
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare new_id uuid;
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'admin_required' using errcode = '42501';
  end if;
  if length(trim(_title)) not between 4 and 120
    or _category not in ('programming','defense','linux','forensics')
    or _difficulty not in ('beginner','intermediate','advanced','expert')
    or _points not between 10 and 1000
    or _duration_minutes not between 5 and 240
    or length(trim(_description)) not between 10 and 1000
    or length(trim(_instructions)) not between 10 and 5000
    or length(trim(_answer)) not between 1 and 500
    or _status not in ('draft','published','closed') then
    raise exception 'invalid_challenge_data' using errcode = '22023';
  end if;
  insert into public.challenges(title,category,difficulty,points,duration_minutes,description,instructions,hints,status,created_by)
  values(trim(_title),_category,_difficulty,_points,_duration_minutes,trim(_description),trim(_instructions),
    coalesce(_hints,'{}'),_status,auth.uid()) returning id into new_id;
  insert into private.challenge_answer_keys(challenge_id,answer_hash)
  values(new_id, encode(extensions.digest(lower(trim(_answer)), 'sha256'),'hex'));
  insert into public.admin_audit_logs(action,target_type,target_id,metadata)
  values('challenge.create','challenge',new_id,jsonb_build_object('title',trim(_title),'category',_category,'difficulty',_difficulty));
  return new_id;
end;
$$;

create or replace function private.submit_challenge_answer(_challenge_id uuid, _answer text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare expected_hash text; challenge_row public.challenges%rowtype; prior_correct boolean; awarded integer := 0; submission_id uuid;
begin
  if auth.uid() is null then raise exception 'authentication_required' using errcode = '42501'; end if;
  if length(trim(coalesce(_answer,''))) not between 1 and 500 then raise exception 'invalid_answer' using errcode = '22023'; end if;
  select * into challenge_row from public.challenges where id = _challenge_id and status = 'published';
  if not found then raise exception 'challenge_not_available' using errcode = 'P0002'; end if;
  select answer_hash into expected_hash from private.challenge_answer_keys where challenge_id = _challenge_id;
  if expected_hash is null then raise exception 'answer_key_missing'; end if;
  select exists(select 1 from public.challenge_submissions where challenge_id=_challenge_id and user_id=auth.uid() and is_correct) into prior_correct;
  if encode(extensions.digest(lower(trim(_answer)), 'sha256'),'hex') = expected_hash then
    if not prior_correct then awarded := challenge_row.points; end if;
    insert into public.challenge_submissions(challenge_id,user_id,answer,is_correct,points_awarded)
    values(_challenge_id,auth.uid(),left(trim(_answer),500),true,awarded) returning id into submission_id;
    return jsonb_build_object('correct',true,'first_solve',not prior_correct,'points_awarded',awarded,'submission_id',submission_id);
  end if;
  insert into public.challenge_submissions(challenge_id,user_id,answer,is_correct,points_awarded)
  values(_challenge_id,auth.uid(),left(trim(_answer),500),false,0) returning id into submission_id;
  return jsonb_build_object('correct',false,'first_solve',false,'points_awarded',0,'submission_id',submission_id);
end;
$$;

create or replace function private.challenge_leaderboard()
returns table(user_id uuid, username text, display_name text, points bigint, solved_count bigint)
language sql stable security definer set search_path = ''
as $$
  select s.user_id, p.username, coalesce(nullif(p.display_name,''),p.username), sum(s.points_awarded)::bigint, count(distinct s.challenge_id)::bigint
  from public.challenge_submissions s
  join public.profiles p on p.id=s.user_id
  where s.is_correct
  group by s.user_id,p.username,p.display_name
  order by sum(s.points_awarded) desc,count(distinct s.challenge_id) desc
  limit 20
$$;

create or replace function public.admin_create_challenge(
  _title text, _category text, _difficulty text, _points integer,
  _duration_minutes integer, _description text, _instructions text,
  _hints text[], _answer text, _status text default 'published'
) returns uuid language sql security invoker set search_path = ''
as $$ select private.admin_create_challenge(_title,_category,_difficulty,_points,_duration_minutes,_description,_instructions,_hints,_answer,_status) $$;

create or replace function public.submit_challenge_answer(_challenge_id uuid, _answer text)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.submit_challenge_answer(_challenge_id,_answer) $$;

create or replace function public.get_challenge_leaderboard()
returns table(user_id uuid, username text, display_name text, points bigint, solved_count bigint)
language sql stable security invoker set search_path = ''
as $$ select * from private.challenge_leaderboard() $$;

revoke all on function private.admin_create_challenge(text,text,text,integer,integer,text,text,text[],text,text) from public;
revoke all on function private.submit_challenge_answer(uuid,text) from public;
revoke all on function private.challenge_leaderboard() from public;
grant usage on schema private to authenticated;
grant execute on function private.admin_create_challenge(text,text,text,integer,integer,text,text,text[],text,text) to authenticated;
grant execute on function private.submit_challenge_answer(uuid,text) to authenticated;
grant execute on function private.challenge_leaderboard() to authenticated;

revoke all on function public.admin_create_challenge(text,text,text,integer,integer,text,text,text[],text,text) from public, anon;
revoke all on function public.submit_challenge_answer(uuid,text) from public, anon;
revoke all on function public.get_challenge_leaderboard() from public, anon;
grant execute on function public.admin_create_challenge(text,text,text,integer,integer,text,text,text[],text,text) to authenticated;
grant execute on function public.submit_challenge_answer(uuid,text) to authenticated;
grant execute on function public.get_challenge_leaderboard() to authenticated;

insert into public.challenges(title,category,difficulty,points,duration_minutes,description,instructions,hints,status)
select 'اكتشف عنوان IP المشبوه','defense','beginner',50,20,
'حلّل سجل دخول تدريبي وحدد عنوان IP الذي تكرر منه فشل تسجيل الدخول.',
'سجل تدريبي:
09:01 login success user=ali ip=198.51.100.12
09:03 login failed user=admin ip=203.0.113.77
09:04 login failed user=admin ip=203.0.113.77
09:05 login failed user=admin ip=203.0.113.77
09:08 login success user=sara ip=198.51.100.24

أرسل عنوان IP الذي تكرر معه الفشل.',
array['قارن عناوين IP في أحداث login failed.','ابحث عن العنوان المتكرر ثلاث مرات.'],'published'
where not exists(select 1 from public.challenges where title='اكتشف عنوان IP المشبوه');

insert into private.challenge_answer_keys(challenge_id,answer_hash)
select id,encode(extensions.digest('203.0.113.77','sha256'),'hex') from public.challenges
where title='اكتشف عنوان IP المشبوه'
on conflict(challenge_id) do nothing;

insert into public.challenges(title,category,difficulty,points,duration_minutes,description,instructions,hints,status)
select 'أصلح نتيجة Python','programming','beginner',50,15,
'راجع المنطق البرمجي وحدد الناتج الصحيح بعد تنفيذ الحلقة.',
'الكود التدريبي:
total = 0
for n in [10, 12, 20]:
    total += n
print(total)

ما الرقم الذي سيطبعه البرنامج؟ أرسل الرقم فقط.',
array['اجمع عناصر القائمة الثلاثة.'],'published'
where not exists(select 1 from public.challenges where title='أصلح نتيجة Python');

insert into private.challenge_answer_keys(challenge_id,answer_hash)
select id,encode(extensions.digest('42','sha256'),'hex') from public.challenges
where title='أصلح نتيجة Python'
on conflict(challenge_id) do nothing;

insert into public.challenges(title,category,difficulty,points,duration_minutes,description,instructions,hints,status)
select 'أمر معرفة المجلد الحالي','linux','beginner',50,10,
'تحدٍّ سريع في أساسيات طرفية Linux.',
'تريد معرفة المسار الكامل للمجلد الذي تعمل داخله في الطرفية. ما الأمر القياسي الذي تستخدمه؟ أرسل الأمر فقط.',
array['يتكون من ثلاثة أحرف صغيرة.'],'published'
where not exists(select 1 from public.challenges where title='أمر معرفة المجلد الحالي');

insert into private.challenge_answer_keys(challenge_id,answer_hash)
select id,encode(extensions.digest('pwd','sha256'),'hex') from public.challenges
where title='أمر معرفة المجلد الحالي'
on conflict(challenge_id) do nothing;
