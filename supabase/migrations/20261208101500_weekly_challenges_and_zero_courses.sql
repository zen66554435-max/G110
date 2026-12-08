-- ZERO DAY: weekly challenge rotation, per-member progression, and OSINT course progress

alter table public.challenges
  add column if not exists sequence_no integer,
  add column if not exists weekly_release boolean not null default false,
  add column if not exists published_at timestamptz;

with ordered as (
  select id,row_number() over(order by case title
    when 'أمر معرفة المجلد الحالي' then 1
    when 'أصلح نتيجة Python' then 2
    when 'اكتشف عنوان IP المشبوه' then 3
    else 100 end,created_at,id)::integer as seq
  from public.challenges
)
update public.challenges c set sequence_no=o.seq,published_at=coalesce(c.published_at,c.created_at)
from ordered o where c.id=o.id and c.sequence_no is null;

create unique index if not exists challenges_sequence_no_uidx on public.challenges(sequence_no) where sequence_no is not null;
create index if not exists challenges_weekly_queue_idx on public.challenges(status,weekly_release,sequence_no);

create or replace function private.admin_create_challenge(
  _title text,_category text,_difficulty text,_points integer,_duration_minutes integer,
  _description text,_instructions text,_hints text[],_answer text,_status text default 'published'
) returns uuid language plpgsql security definer set search_path=''
as $$
declare new_id uuid; next_seq integer;
begin
 if auth.uid() is null or not public.has_role(auth.uid(),'admin'::public.app_role) then
  raise exception 'admin_required' using errcode='42501';
 end if;
 if length(trim(_title)) not between 4 and 120 or _category not in ('programming','defense','linux','forensics')
  or _difficulty not in ('beginner','intermediate','advanced','expert') or _points not between 10 and 1000
  or _duration_minutes not between 5 and 240 or length(trim(_description)) not between 10 and 1000
  or length(trim(_instructions)) not between 10 and 5000 or length(trim(_answer)) not between 1 and 500
  or _status not in ('draft','published','closed') then
  raise exception 'invalid_challenge_data' using errcode='22023';
 end if;
 perform pg_advisory_xact_lock(hashtext('zero-day-challenge-sequence'));
 select coalesce(max(sequence_no),0)+1 into next_seq from public.challenges;
 insert into public.challenges(title,category,difficulty,points,duration_minutes,description,instructions,hints,status,created_by,sequence_no,weekly_release,published_at)
 values(trim(_title),_category,_difficulty,_points,_duration_minutes,trim(_description),trim(_instructions),coalesce(_hints,'{}'),
  _status,auth.uid(),next_seq,_status='draft',case when _status='published' then now() else null end)
 returning id into new_id;
 insert into private.challenge_answer_keys(challenge_id,answer_hash)
 values(new_id,encode(extensions.digest(lower(trim(_answer)),'sha256'),'hex'));
 insert into public.admin_audit_logs(action,target_type,target_id,metadata)
 values('challenge.create','challenge',new_id,jsonb_build_object('title',trim(_title),'sequence_no',next_seq,'status',_status));
 return new_id;
end;
$$;

create or replace function private.submit_challenge_answer(_challenge_id uuid,_answer text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare expected_hash text; challenge_row public.challenges%rowtype; prior_correct boolean; blocked_count integer;
 awarded integer:=0; submission_id uuid;
begin
 if auth.uid() is null then raise exception 'authentication_required' using errcode='42501'; end if;
 if length(trim(coalesce(_answer,''))) not between 1 and 500 then raise exception 'invalid_answer' using errcode='22023'; end if;
 select * into challenge_row from public.challenges where id=_challenge_id and status='published';
 if not found then raise exception 'challenge_not_available' using errcode='P0002'; end if;
 select count(*) into blocked_count from public.challenges prior
 where prior.status='published' and prior.sequence_no<challenge_row.sequence_no
 and not exists(select 1 from public.challenge_submissions s where s.challenge_id=prior.id and s.user_id=auth.uid() and s.is_correct);
 if blocked_count>0 then raise exception 'complete_previous_challenges_first' using errcode='42501'; end if;
 select answer_hash into expected_hash from private.challenge_answer_keys where challenge_id=_challenge_id;
 if expected_hash is null then raise exception 'answer_key_missing'; end if;
 select exists(select 1 from public.challenge_submissions where challenge_id=_challenge_id and user_id=auth.uid() and is_correct) into prior_correct;
 if encode(extensions.digest(lower(trim(_answer)),'sha256'),'hex')=expected_hash then
  if not prior_correct then awarded:=challenge_row.points; end if;
  insert into public.challenge_submissions(challenge_id,user_id,answer,is_correct,points_awarded)
  values(_challenge_id,auth.uid(),left(trim(_answer),500),true,awarded) returning id into submission_id;
  return jsonb_build_object('correct',true,'first_solve',not prior_correct,'points_awarded',awarded,'submission_id',submission_id,'next_sequence_no',challenge_row.sequence_no+1);
 end if;
 insert into public.challenge_submissions(challenge_id,user_id,answer,is_correct,points_awarded)
 values(_challenge_id,auth.uid(),left(trim(_answer),500),false,0) returning id into submission_id;
 return jsonb_build_object('correct',false,'first_solve',false,'points_awarded',0,'submission_id',submission_id);
end;
$$;

create or replace function private.publish_next_weekly_challenge()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_id uuid; v_title text; v_seq integer;
begin
 perform pg_advisory_xact_lock(hashtext('zero-day-weekly-challenge-release'));
 select id,title,sequence_no into v_id,v_title,v_seq from public.challenges
 where status='draft' and weekly_release=true order by sequence_no asc nulls last,created_at asc limit 1 for update skip locked;
 if v_id is null then return jsonb_build_object('released',false,'reason','queue_empty'); end if;
 update public.challenges set status='published',published_at=now() where id=v_id;
 insert into public.admin_audit_logs(action,target_type,target_id,metadata)
 values('challenge.weekly_release','challenge',v_id,jsonb_build_object('title',v_title,'sequence_no',v_seq,'released_at',now()));
 return jsonb_build_object('released',true,'challenge_id',v_id,'title',v_title,'sequence_no',v_seq);
end;
$$;

create or replace function public.admin_create_challenge(
 _title text,_category text,_difficulty text,_points integer,_duration_minutes integer,
 _description text,_instructions text,_hints text[],_answer text,_status text default 'published'
) returns uuid language sql security invoker set search_path=''
as $$ select private.admin_create_challenge(_title,_category,_difficulty,_points,_duration_minutes,_description,_instructions,_hints,_answer,_status) $$;

create or replace function public.submit_challenge_answer(_challenge_id uuid,_answer text)
returns jsonb language sql security invoker set search_path=''
as $$ select private.submit_challenge_answer(_challenge_id,_answer) $$;

revoke all on function private.admin_create_challenge(text,text,text,integer,integer,text,text,text[],text,text) from public;
revoke all on function private.submit_challenge_answer(uuid,text) from public;
revoke all on function private.publish_next_weekly_challenge() from public,anon,authenticated;
grant execute on function private.admin_create_challenge(text,text,text,integer,integer,text,text,text[],text,text) to authenticated;
grant execute on function private.submit_challenge_answer(uuid,text) to authenticated;
revoke all on function public.admin_create_challenge(text,text,text,integer,integer,text,text,text[],text,text) from public,anon;
revoke all on function public.submit_challenge_answer(uuid,text) from public,anon;
grant execute on function public.admin_create_challenge(text,text,text,integer,integer,text,text,text[],text,text) to authenticated;
grant execute on function public.submit_challenge_answer(uuid,text) to authenticated;

-- Release one queued draft every Monday at 09:00 UTC.
do $$
begin
 if not exists(select 1 from cron.job where jobname='zero-day-weekly-challenge') then
  perform cron.schedule('zero-day-weekly-challenge','0 9 * * 1','select private.publish_next_weekly_challenge();');
 end if;
end $$;

-- Private per-member course progress.
create table if not exists public.zero_course_progress(
 user_id uuid not null references auth.users(id) on delete cascade,
 course_id text not null check(course_id in ('osint-foundations')),
 completed_lessons integer[] not null default '{}',
 updated_at timestamptz not null default now(),
 primary key(user_id,course_id)
);
alter table public.zero_course_progress enable row level security;
revoke all on public.zero_course_progress from anon,authenticated;
grant select,insert,update on public.zero_course_progress to authenticated;
drop policy if exists "members read own course progress" on public.zero_course_progress;
create policy "members read own course progress" on public.zero_course_progress for select to authenticated using(user_id=(select auth.uid()));
drop policy if exists "members insert own course progress" on public.zero_course_progress;
create policy "members insert own course progress" on public.zero_course_progress for insert to authenticated with check(user_id=(select auth.uid()));
drop policy if exists "members update own course progress" on public.zero_course_progress;
create policy "members update own course progress" on public.zero_course_progress for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

-- Keep broadcast destinations in sync with the new forum sections.
create or replace function public.admin_broadcast_notification(_title text,_message text,_target_path text)
returns integer language plpgsql security definer set search_path=''
as $function$
declare v_actor uuid := (select auth.uid()); v_announcement_id uuid := gen_random_uuid(); v_count integer:=0;
 v_title text:=btrim(coalesce(_title,'')); v_message text:=btrim(coalesce(_message,'')); v_target text:=coalesce(_target_path,'');
begin
 if not public.has_role(v_actor,'admin'::public.app_role) then raise exception 'administrator role required' using errcode='42501'; end if;
 if v_title='' or length(v_title)>120 then raise exception 'title must contain 1 to 120 characters' using errcode='22023'; end if;
 if v_message='' or length(v_message)>2000 then raise exception 'message must contain 1 to 2000 characters' using errcode='22023'; end if;
 if v_target not in ('/home','/home?compose=1','/store','/academy','/cyber-hub','/tools','/cases','/news','/reels','/zero-app','/chat/group','/members','/challenges','/zero-courses','/zero-day-courses') then
  raise exception 'unsupported notification destination' using errcode='22023';
 end if;
 insert into public.notifications(user_id,actor_id,kind,entity_type,entity_id,payload)
 select p.id,v_actor,'admin_announcement','announcement',v_announcement_id,jsonb_build_object('title',v_title,'message',v_message,'target_path',v_target,'sent_at',now())
 from public.profiles p where p.status='active';
 get diagnostics v_count=row_count;
 insert into public.admin_audit_logs(actor_id,action,target_type,target_id,metadata)
 values(v_actor,'notification.broadcast','announcement',v_announcement_id,jsonb_build_object('title',v_title,'target_path',v_target,'recipient_count',v_count));
 return v_count;
end;
$function$;
revoke all on function public.admin_broadcast_notification(text,text,text) from public,anon;
grant execute on function public.admin_broadcast_notification(text,text,text) to authenticated;
