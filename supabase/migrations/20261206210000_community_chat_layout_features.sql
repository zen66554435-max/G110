alter table public.community_chat_messages
  add column if not exists reply_to_id uuid references public.community_chat_messages(id) on delete set null,
  add column if not exists media_path text,
  add column if not exists media_type text,
  add column if not exists media_name text;
alter table public.community_chat_members
  add column if not exists last_seen_at timestamptz not null default now();

drop policy if exists community_chat_members_read_own on public.community_chat_members;
create policy community_chat_members_read_room on public.community_chat_members
for select to authenticated using (room_slug='zero-day-chat');
drop policy if exists community_chat_members_update_self on public.community_chat_members;
create policy community_chat_members_update_self on public.community_chat_members
for update to authenticated using (user_id=(select auth.uid()) and room_slug='zero-day-chat')
with check (user_id=(select auth.uid()) and room_slug='zero-day-chat');

create table if not exists public.community_chat_reactions (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.community_chat_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null check (emoji in ('👍','❤️','😂','🔥','😮','👏')),
  created_at timestamptz not null default now(),
  unique(message_id,user_id,emoji)
);
alter table public.community_chat_reactions enable row level security;
drop policy if exists community_chat_reactions_read on public.community_chat_reactions;
create policy community_chat_reactions_read on public.community_chat_reactions
for select to authenticated using (exists(select 1 from public.community_chat_messages m where m.id=message_id and m.deleted_at is null));
drop policy if exists community_chat_reactions_insert on public.community_chat_reactions;
create policy community_chat_reactions_insert on public.community_chat_reactions
for insert to authenticated with check (user_id=(select auth.uid()) and exists(select 1 from public.community_chat_members cm where cm.room_slug='zero-day-chat' and cm.user_id=(select auth.uid())));
drop policy if exists community_chat_reactions_delete on public.community_chat_reactions;
create policy community_chat_reactions_delete on public.community_chat_reactions
for delete to authenticated using (user_id=(select auth.uid()) or public.has_role((select auth.uid()),'admin'::public.app_role) or public.has_role((select auth.uid()),'moderator'::public.app_role));
grant select,insert,delete on public.community_chat_reactions to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('community-chat-media','community-chat-media',true,20971520,array[
'image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm',
'audio/webm','audio/mp4','audio/mpeg','application/pdf','text/plain',
'application/zip','application/vnd.openxmlformats-officedocument.wordprocessingml.document'
])
on conflict(id) do update set public=true,file_size_limit=20971520,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists community_chat_media_upload on storage.objects;
create policy community_chat_media_upload on storage.objects for insert to authenticated
with check(bucket_id='community-chat-media' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists community_chat_media_delete on storage.objects;
create policy community_chat_media_delete on storage.objects for delete to authenticated
using(bucket_id='community-chat-media' and owner_id=(select auth.uid())::text);
drop policy if exists community_chat_media_read on storage.objects;
create policy community_chat_media_read on storage.objects for select to public
using(bucket_id='community-chat-media');

do $$
begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='community_chat_reactions') then
  alter publication supabase_realtime add table public.community_chat_reactions;
 end if;
end $$;
create index if not exists community_chat_members_presence_idx on public.community_chat_members(room_slug,last_seen_at desc);
create index if not exists community_chat_messages_reply_idx on public.community_chat_messages(reply_to_id);
