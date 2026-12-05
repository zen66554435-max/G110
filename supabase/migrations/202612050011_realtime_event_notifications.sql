-- Event-driven notifications. Message contents are deliberately excluded.
create or replace function private.notify_new_follow()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.follower_id <> new.following_id then
    insert into public.notifications(user_id,actor_id,kind,entity_type,entity_id,payload)
    values(new.following_id,new.follower_id,'follow','profile',new.follower_id,'{}'::jsonb);
  end if;
  return new;
end;
$$;
create or replace function private.notify_new_comment()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare post_owner uuid; parent_owner uuid;
begin
  select author_id into post_owner from public.posts where id=new.post_id;
  if post_owner is not null and post_owner <> new.author_id then
    insert into public.notifications(user_id,actor_id,kind,entity_type,entity_id,payload)
    values(post_owner,new.author_id,'comment','post',new.post_id,jsonb_build_object('comment_id',new.id));
  end if;
  if new.parent_id is not null then
    select author_id into parent_owner from public.comments where id=new.parent_id;
    if parent_owner is not null and parent_owner <> new.author_id and parent_owner is distinct from post_owner then
      insert into public.notifications(user_id,actor_id,kind,entity_type,entity_id,payload)
      values(parent_owner,new.author_id,'reply','comment',new.parent_id,jsonb_build_object('comment_id',new.id,'post_id',new.post_id));
    end if;
  end if;
  return new;
end;
$$;
create or replace function private.notify_new_reaction()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare recipient uuid; entity uuid; kind_name text;
begin
  if new.post_id is not null then
    select author_id into recipient from public.posts where id=new.post_id;
    entity:=new.post_id; kind_name:='reaction';
  elsif new.comment_id is not null then
    select author_id,post_id into recipient,entity from public.comments where id=new.comment_id;
    kind_name:='comment_reaction';
  end if;
  if recipient is not null and recipient <> new.user_id then
    insert into public.notifications(user_id,actor_id,kind,entity_type,entity_id,payload)
    values(recipient,new.user_id,kind_name,case when new.post_id is not null then 'post' else 'comment' end,entity,jsonb_build_object('reaction',new.reaction));
  end if;
  return new;
end;
$$;
revoke all on function private.notify_new_follow() from public,anon,authenticated;
revoke all on function private.notify_new_comment() from public,anon,authenticated;
revoke all on function private.notify_new_reaction() from public,anon,authenticated;
drop trigger if exists notify_follow_created on public.follows;
create trigger notify_follow_created after insert on public.follows for each row execute function private.notify_new_follow();
drop trigger if exists notify_comment_created on public.comments;
create trigger notify_comment_created after insert on public.comments for each row when (new.status='published') execute function private.notify_new_comment();
drop trigger if exists notify_reaction_created on public.reactions;
create trigger notify_reaction_created after insert on public.reactions for each row execute function private.notify_new_reaction();
do $$
begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='notifications') then
  alter publication supabase_realtime add table public.notifications;
 end if;
end $$;
