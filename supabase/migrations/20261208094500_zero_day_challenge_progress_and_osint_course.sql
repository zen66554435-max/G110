-- ZERO DAY: member-specific challenge progression, weekly release notifications,
-- expanded admin broadcast destinations, and persistent OSINT course progress.

drop policy if exists "published challenges visible to members" on public.challenges;
create policy "published challenges visible in member sequence"
on public.challenges for select to authenticated
using (
  public.has_role((select auth.uid()), 'admin'::public.app_role)
  or (
    status = 'published'
    and not exists (
      select 1 from public.challenges prior
      where prior.status='published'
        and prior.sequence_no < challenges.sequence_no
        and not exists (
          select 1 from public.challenge_submissions s
          where s.challenge_id=prior.id and s.user_id=(select auth.uid()) and s.is_correct=true
        )
    )
  )
);

create or replace function private.publish_next_weekly_challenge()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_id uuid; v_title text; v_seq integer; v_actor uuid; v_count integer:=0;
begin
  perform pg_advisory_xact_lock(hashtext('zero-day-weekly-challenge-release'));
  select id,title,sequence_no,created_by into v_id,v_title,v_seq,v_actor
  from public.challenges where status='draft' and weekly_release=true
  order by sequence_no asc nulls last,created_at asc limit 1 for update skip locked;
  if v_id is null then return jsonb_build_object('released',false,'reason','queue_empty'); end if;
  update public.challenges set status='published',published_at=now() where id=v_id;
  insert into public.notifications(user_id,actor_id,kind,entity_type,entity_id,payload)
  select p.id,v_actor,'admin_announcement','challenge',v_id,
    jsonb_build_object('title','تحدي أسبوعي جديد: '||v_title,
      'message','تم نشر تحدٍ جديد في ساحة التحديات. افتح القسم وابدأ الحل.',
      'target_path','/challenges','challenge_id',v_id,'sequence_no',v_seq,'sent_at',now())
  from public.profiles p where p.status='active';
  get diagnostics v_count=row_count;
  insert into public.admin_audit_logs(action,target_type,target_id,metadata)
  values('challenge.weekly_release','challenge',v_id,
    jsonb_build_object('title',v_title,'sequence_no',v_seq,'released_at',now(),'recipient_count',v_count));
  return jsonb_build_object('released',true,'challenge_id',v_id,'title',v_title,'sequence_no',v_seq,'notified',v_count);
end;
$$;

create or replace function public.admin_broadcast_notification(_title text,_message text,_target_path text)
returns integer language plpgsql security definer set search_path=''
as $$
declare
  v_actor uuid:=(select auth.uid()); v_announcement_id uuid:=gen_random_uuid();
  v_count integer:=0; v_title text:=btrim(coalesce(_title,'')); v_message text:=btrim(coalesce(_message,''));
  v_target text:=coalesce(_target_path,'');
begin
  if not public.has_role(v_actor,'admin'::public.app_role) then raise exception 'administrator role required' using errcode='42501'; end if;
  if v_title='' or length(v_title)>120 then raise exception 'title must contain 1 to 120 characters' using errcode='22023'; end if;
  if v_message='' or length(v_message)>2000 then raise exception 'message must contain 1 to 2000 characters' using errcode='22023'; end if;
  if v_target not in ('/home','/home?compose=1','/store','/academy','/zero-day-courses','/challenges','/cyber-hub','/tools','/cases','/news','/reels','/zero-app','/chat/group','/members') then
    raise exception 'unsupported notification destination' using errcode='22023';
  end if;
  insert into public.notifications(user_id,actor_id,kind,entity_type,entity_id,payload)
  select p.id,v_actor,'admin_announcement','announcement',v_announcement_id,
    jsonb_build_object('title',v_title,'message',v_message,'target_path',v_target,'sent_at',now())
  from public.profiles p where p.status='active';
  get diagnostics v_count=row_count;
  insert into public.admin_audit_logs(actor_id,action,target_type,target_id,metadata)
  values(v_actor,'notification.broadcast','announcement',v_announcement_id,
    jsonb_build_object('title',v_title,'target_path',v_target,'recipient_count',v_count));
  return v_count;
end;
$$;
revoke all on function public.admin_broadcast_notification(text,text,text) from public,anon;
grant execute on function public.admin_broadcast_notification(text,text,text) to authenticated;

create table if not exists public.zero_day_course_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  course_slug text not null check(course_slug='osint-intelligence'),
  completed_lessons integer[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key(user_id,course_slug),
  constraint zero_day_course_progress_lessons_check check(completed_lessons <@ array[0,1,2,3,4,5,6,7]::integer[])
);
alter table public.zero_day_course_progress enable row level security;
revoke all on public.zero_day_course_progress from anon,authenticated;
grant select,insert,update on public.zero_day_course_progress to authenticated;
drop policy if exists "members manage own Zero Day course progress" on public.zero_day_course_progress;
create policy "members manage own Zero Day course progress"
on public.zero_day_course_progress for all to authenticated
using(user_id=(select auth.uid()))
with check(user_id=(select auth.uid()));
