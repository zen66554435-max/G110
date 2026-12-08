-- Admin-only broadcast notifications with safe in-app destinations.
create or replace function public.admin_broadcast_notification(
  _title text,
  _message text,
  _target_path text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_announcement_id uuid := gen_random_uuid();
  v_count integer := 0;
  v_title text := btrim(coalesce(_title, ''));
  v_message text := btrim(coalesce(_message, ''));
  v_target text := coalesce(_target_path, '');
begin
  if not public.has_role(v_actor, 'admin'::public.app_role) then
    raise exception 'administrator role required' using errcode = '42501';
  end if;

  if v_title = '' or length(v_title) > 120 then
    raise exception 'title must contain 1 to 120 characters' using errcode = '22023';
  end if;
  if v_message = '' or length(v_message) > 2000 then
    raise exception 'message must contain 1 to 2000 characters' using errcode = '22023';
  end if;
  if v_target not in (
    '/home',
    '/home?compose=1',
    '/store',
    '/academy',
    '/cyber-hub',
    '/tools',
    '/cases',
    '/news',
    '/reels',
    '/zero-app',
    '/chat/group',
    '/members'
  ) then
    raise exception 'unsupported notification destination' using errcode = '22023';
  end if;

  insert into public.notifications (
    user_id, actor_id, kind, entity_type, entity_id, payload
  )
  select
    p.id,
    v_actor,
    'admin_announcement',
    'announcement',
    v_announcement_id,
    jsonb_build_object(
      'title', v_title,
      'message', v_message,
      'target_path', v_target,
      'sent_at', now()
    )
  from public.profiles p
  where p.status = 'active';

  get diagnostics v_count = row_count;

  insert into public.admin_audit_logs (
    actor_id, action, target_type, target_id, metadata
  ) values (
    v_actor,
    'notification.broadcast',
    'announcement',
    v_announcement_id,
    jsonb_build_object(
      'title', v_title,
      'target_path', v_target,
      'recipient_count', v_count
    )
  );

  return v_count;
end;
$$;

revoke all on function public.admin_broadcast_notification(text, text, text) from public;
revoke all on function public.admin_broadcast_notification(text, text, text) from anon;
grant execute on function public.admin_broadcast_notification(text, text, text) to authenticated;
