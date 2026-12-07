create or replace function private.notify_new_reaction()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  recipient uuid;
  entity uuid;
  related_post uuid;
  kind_name text;
begin
  if new.post_id is not null then
    select author_id into recipient from public.posts where id = new.post_id;
    entity := new.post_id;
    related_post := new.post_id;
    kind_name := 'reaction';
  elsif new.comment_id is not null then
    select author_id, post_id into recipient, related_post
    from public.comments where id = new.comment_id;
    entity := new.comment_id;
    kind_name := 'comment_reaction';
  end if;

  if recipient is not null and recipient <> new.user_id then
    insert into public.notifications(user_id, actor_id, kind, entity_type, entity_id, payload)
    values (
      recipient,
      new.user_id,
      kind_name,
      case when new.post_id is not null then 'post' else 'comment' end,
      entity,
      case
        when new.comment_id is not null then jsonb_build_object(
          'reaction', new.reaction,
          'post_id', related_post,
          'comment_id', new.comment_id
        )
        else jsonb_build_object('reaction', new.reaction, 'post_id', related_post)
      end
    );
  end if;
  return new;
end;
$$;

revoke all on function private.notify_new_reaction() from public, anon, authenticated;