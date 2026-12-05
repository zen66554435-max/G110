update public.ranks set animated=true, effects=coalesce(effects,'{}'::jsonb)||'{"shine":true,"emblemSpin":true}'::jsonb where slug in ('beginner','active','professional','expert','legend','admin');

-- ZERO DAY community v2: open member chat room with explicit public-message semantics.
-- This room is intentionally public to authenticated members; it is NOT E2EE.
create table if not exists public.community_chat_members (
  room_slug text not null default 'zero-day-chat' check (room_slug = 'zero-day-chat'),
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (room_slug, user_id)
);
create table if not exists public.community_chat_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists community_chat_messages_feed_idx on public.community_chat_messages(created_at desc) where deleted_at is null;
create index if not exists community_chat_messages_sender_idx on public.community_chat_messages(sender_id, created_at desc);
alter table public.community_chat_members enable row level security;
alter table public.community_chat_messages enable row level security;
grant select, insert on public.community_chat_members to authenticated;
grant select, insert, delete on public.community_chat_messages to authenticated;
drop policy if exists community_chat_members_read_own on public.community_chat_members;
create policy community_chat_members_read_own on public.community_chat_members for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists community_chat_members_join_self on public.community_chat_members;
create policy community_chat_members_join_self on public.community_chat_members for insert to authenticated with check (user_id = (select auth.uid()) and room_slug = 'zero-day-chat');
drop policy if exists community_chat_messages_read on public.community_chat_messages;
create policy community_chat_messages_read on public.community_chat_messages for select to authenticated using (deleted_at is null or public.has_role((select auth.uid()), 'admin') or public.has_role((select auth.uid()), 'moderator'));
drop policy if exists community_chat_messages_send on public.community_chat_messages;
create policy community_chat_messages_send on public.community_chat_messages for insert to authenticated with check (sender_id = (select auth.uid()) and exists (select 1 from public.community_chat_members m where m.room_slug = 'zero-day-chat' and m.user_id = (select auth.uid())));
drop policy if exists community_chat_messages_delete on public.community_chat_messages;
create policy community_chat_messages_delete on public.community_chat_messages for delete to authenticated using (sender_id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin') or public.has_role((select auth.uid()), 'moderator'));
create or replace function private.enforce_community_chat_rate_limit()
returns trigger language plpgsql set search_path = '' as $$
declare recent_count integer;
begin
 select count(*) into recent_count from public.community_chat_messages where sender_id = new.sender_id and created_at > now() - interval '10 seconds';
 if recent_count >= 8 then raise exception 'تم تجاوز حد الإرسال. انتظر قليلاً ثم حاول مجدداً.' using errcode = 'P0001'; end if;
 return new;
end; $$;
drop trigger if exists community_chat_rate_limit on public.community_chat_messages;
create trigger community_chat_rate_limit before insert on public.community_chat_messages for each row execute function private.enforce_community_chat_rate_limit();
do $$ begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='community_chat_messages') then
  alter publication supabase_realtime add table public.community_chat_messages;
 end if;
end $$;
