-- Notify the recipient of a direct message without exposing message content.
create or replace function private.notify_new_direct_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  recipient_id uuid;
  is_direct boolean;
begin
  select c.kind = 'direct'
    into is_direct
  from public.conversations c
  where c.id = new.conversation_id;

  if coalesce(is_direct, false) then
    select cm.user_id
      into recipient_id
    from public.conversation_members cm
    where cm.conversation_id = new.conversation_id
      and cm.user_id <> new.sender_id
      and cm.left_at is null
    order by cm.joined_at asc
    limit 1;

    if recipient_id is not null then
      insert into public.notifications(user_id, actor_id, kind, entity_type, entity_id, payload)
      values (
        recipient_id,
        new.sender_id,
        'direct_message',
        'conversation',
        new.conversation_id,
        jsonb_build_object('message_id', new.id)
      );
    end if;
  end if;

  return new;
end;
$$;

revoke all on function private.notify_new_direct_message() from public, anon, authenticated;
drop trigger if exists notify_direct_message_created on public.messages;
create trigger notify_direct_message_created
after insert on public.messages
for each row
when (new.deleted_at is null)
execute function private.notify_new_direct_message();
