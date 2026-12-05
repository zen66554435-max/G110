-- ZERO DAY v2.0: foundational schema
-- Safe initial migration: creates application objects without dropping existing assets or data.
create extension if not exists pgcrypto;
create schema if not exists private;

do $$ begin
  create type public.app_role as enum ('admin', 'moderator', 'member');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.post_visibility as enum ('public', 'followers', 'private');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.content_status as enum ('published', 'pending', 'hidden', 'removed');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.conversation_kind as enum ('direct', 'group');
exception when duplicate_object then null; end $$;

create table if not exists public.ranks (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_ar text not null,
  name_en text not null,
  color text not null default '#008CFF',
  frame_style text not null default 'circle',
  icon text not null default 'sparkles',
  effects jsonb not null default '{}'::jsonb,
  animated boolean not null default false,
  priority integer not null default 0,
  is_system boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.ranks (slug,name_ar,name_en,color,frame_style,icon,priority,is_system)
values
 ('beginner','مبتدئ','Beginner','#70C8FF','circle','circle-dot',10,true),
 ('active','نشط','Active','#10B981','circle','activity',20,true),
 ('professional','محترف','Professional','#38BDF8','hexagon','star',30,true),
 ('expert','خبير','Expert','#A78BFA','architectural','award',40,true),
 ('legend','أسطورة','Legend','#F5C451','royal-double','crown',50,true),
 ('admin','مدير','Admin','#E0A52B','imperial','crown',100,true)
on conflict (slug) do nothing;

create table if not exists public.backgrounds (
  id uuid primary key default gen_random_uuid(),
  name_ar text not null,
  name_en text not null,
  image_url text not null,
  storage_path text,
  section text not null default 'profile',
  active boolean not null default true,
  sort_order integer not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-zA-Z0-9_]{3,24}$'),
  display_name text not null default '',
  bio text not null default '' check (char_length(bio) <= 500),
  avatar_url text,
  profile_background_id uuid references public.backgrounds(id) on delete set null,
  rank_id uuid references public.ranks(id) on delete set null,
  locale text not null default 'ar' check (locale in ('ar','en')),
  status text not null default 'active' check (status in ('active','suspended','banned')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists private.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null default 'member',
  granted_by uuid references auth.users(id) on delete set null,
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);
revoke all on schema private from public, anon, authenticated;
revoke all on private.user_roles from public, anon, authenticated;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from private.user_roles ur
    where ur.user_id = _user_id and ur.role = _role
  );
$$;
revoke all on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated;

create or replace function private.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  candidate text;
  default_rank uuid;
begin
  candidate := lower(coalesce(new.raw_user_meta_data->>'username', ''));
  if candidate !~ '^[a-z0-9_]{3,24}$' then
    candidate := 'member_' || replace(left(new.id::text, 8), '-', '');
  end if;
  select id into default_rank from public.ranks where slug = 'beginner' limit 1;
  insert into public.profiles (id, username, display_name, rank_id)
  values (new.id, candidate, coalesce(nullif(new.raw_user_meta_data->>'display_name',''), candidate), default_rank)
  on conflict (id) do nothing;
  insert into private.user_roles (user_id, role) values (new.id, 'member')
  on conflict do nothing;
  insert into public.user_settings (user_id) values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  locale text not null default 'ar' check (locale in ('ar','en')),
  theme text not null default 'dark',
  email_notifications boolean not null default true,
  push_notifications boolean not null default true,
  profile_visibility text not null default 'public' check (profile_visibility in ('public','members','private')),
  show_last_seen boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists on_auth_user_created_zero_day on auth.users;
create trigger on_auth_user_created_zero_day
after insert on auth.users
for each row execute function private.handle_new_user();

create table if not exists public.forum_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_ar text not null,
  name_en text not null,
  description_ar text not null default '',
  description_en text not null default '',
  icon text not null default 'code',
  sort_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
insert into public.forum_categories (slug,name_ar,name_en,icon,sort_order) values
 ('programming','البرمجة','Programming','code',10),
 ('software-engineering','هندسة البرمجيات','Software Engineering','workflow',20),
 ('cybersecurity','الأمن السيبراني الدفاعي','Defensive Cybersecurity','shield-check',30),
 ('technology-news','الأخبار التقنية','Technology News','newspaper',40),
 ('web-development','تطوير الويب','Web Development','globe',50),
 ('mobile-development','تطوير تطبيقات الهاتف','Mobile Development','smartphone',60),
 ('databases','قواعد البيانات','Databases','database',70),
 ('developer-lounge','مجتمع المطورين','Developer Lounge','users',80)
on conflict (slug) do nothing;

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  category_id uuid references public.forum_categories(id) on delete set null,
  body text not null check (char_length(body) between 1 and 20000),
  visibility public.post_visibility not null default 'public',
  status public.content_status not null default 'published',
  pinned boolean not null default false,
  view_count bigint not null default 0 check (view_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists posts_feed_idx on public.posts(status, visibility, created_at desc);
create index if not exists posts_author_idx on public.posts(author_id, created_at desc);
create index if not exists posts_category_idx on public.posts(category_id, created_at desc);

create table if not exists public.post_media (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null,
  media_type text not null check (media_type in ('image','video','file')),
  mime_type text not null,
  byte_size bigint not null check (byte_size > 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists post_media_post_idx on public.post_media(post_id, sort_order);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.comments(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 8000),
  status public.content_status not null default 'published',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists comments_post_idx on public.comments(post_id, created_at);
create index if not exists comments_parent_idx on public.comments(parent_id);

create table if not exists public.reactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  comment_id uuid references public.comments(id) on delete cascade,
  reaction text not null check (reaction in ('❤️','👍','😂','😮','😢','🔥','👏')),
  created_at timestamptz not null default now(),
  check ((post_id is not null)::integer + (comment_id is not null)::integer = 1)
);
create unique index if not exists reactions_user_post_unique on public.reactions(user_id,post_id) where post_id is not null;
create unique index if not exists reactions_user_comment_unique on public.reactions(user_id,comment_id) where comment_id is not null;

create table if not exists public.follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  following_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create index if not exists follows_following_idx on public.follows(following_id, created_at desc);

create table if not exists public.saved_posts (
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table if not exists public.news_sources (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  feed_url text not null unique,
  language text not null default 'en' check (language in ('ar','en')),
  enabled boolean not null default true,
  last_fetched_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);
create table if not exists public.news (
  id uuid primary key default gen_random_uuid(),
  source_id uuid references public.news_sources(id) on delete set null,
  external_id text not null,
  title text not null,
  summary text not null default '',
  image_url text,
  original_url text not null,
  source_name text not null,
  language text not null default 'en' check (language in ('ar','en')),
  published_at timestamptz,
  status public.content_status not null default 'published',
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  unique (source_id, external_id)
);
create index if not exists news_feed_idx on public.news(status, published_at desc);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  kind public.conversation_kind not null default 'direct',
  title text,
  avatar_url text,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  member_role text not null default 'member' check (member_role in ('owner','admin','member')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  last_read_at timestamptz,
  primary key (conversation_id, user_id)
);
create index if not exists conversation_members_user_idx on public.conversation_members(user_id, joined_at desc);

create table if not exists public.user_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_label text not null,
  identity_public_key text not null,
  signed_prekey text,
  signed_prekey_signature text,
  one_time_prekeys jsonb not null default '[]'::jsonb,
  protocol_version text not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists user_devices_user_idx on public.user_devices(user_id) where revoked_at is null;

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  sender_device_id uuid references public.user_devices(id) on delete set null,
  ciphertext text not null,
  nonce text not null,
  algorithm text not null,
  protocol_version text not null,
  key_epoch integer not null default 1,
  message_kind text not null default 'text' check (message_kind in ('text','image','file','audio','voice','system')),
  attachment_ciphertext text,
  attachment_nonce text,
  reply_to_id uuid references public.messages(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  edited_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists messages_conversation_idx on public.messages(conversation_id, created_at desc);
create index if not exists messages_sender_idx on public.messages(sender_id, created_at desc);

create table if not exists public.message_receipts (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  delivered_at timestamptz,
  read_at timestamptz,
  primary key (message_id, user_id)
);
create table if not exists public.encrypted_key_backups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  backup_ciphertext text not null,
  salt text not null,
  kdf_algorithm text not null,
  kdf_parameters jsonb not null,
  backup_version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, backup_version)
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  kind text not null,
  entity_type text,
  entity_id uuid,
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_feed_idx on public.notifications(user_id, created_at desc);
create index if not exists notifications_unread_idx on public.notifications(user_id) where read_at is null;

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('profile','post','comment','message','conversation','news')),
  target_id uuid not null,
  reason text not null,
  details text not null default '' check (char_length(details) <= 4000),
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists reports_status_idx on public.reports(status, created_at desc);

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_type text,
  target_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists admin_audit_created_idx on public.admin_audit_logs(created_at desc);

create or replace function private.notify_follow()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications(user_id, actor_id, kind, entity_type, entity_id)
  values (new.following_id, new.follower_id, 'follow', 'profile', new.follower_id);
  return new;
end;
$$;
create trigger follows_notify after insert on public.follows
for each row execute function private.notify_follow();

create or replace function private.notify_comment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare post_owner uuid;
begin
  select author_id into post_owner from public.posts where id = new.post_id;
  if post_owner is not null and post_owner <> new.author_id then
    insert into public.notifications(user_id, actor_id, kind, entity_type, entity_id)
    values (post_owner, new.author_id, case when new.parent_id is null then 'comment' else 'reply' end, 'post', new.post_id);
  end if;
  return new;
end;
$$;
create trigger comments_notify after insert on public.comments
for each row execute function private.notify_comment();

create or replace function private.notify_reaction()
returns trigger language plpgsql security definer set search_path = '' as $$
declare target_owner uuid; target_type text; target_id uuid;
begin
  if new.post_id is not null then
    select author_id into target_owner from public.posts where id = new.post_id;
    target_type := 'post'; target_id := new.post_id;
  else
    select author_id into target_owner from public.comments where id = new.comment_id;
    target_type := 'comment'; target_id := new.comment_id;
  end if;
  if target_owner is not null and target_owner <> new.user_id then
    insert into public.notifications(user_id, actor_id, kind, entity_type, entity_id, payload)
    values (target_owner, new.user_id, 'reaction', target_type, target_id, jsonb_build_object('reaction', new.reaction));
  end if;
  return new;
end;
$$;
create trigger reactions_notify after insert on public.reactions
for each row execute function private.notify_reaction();

create or replace function private.is_conversation_member(_conversation_id uuid, _user_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = _conversation_id and cm.user_id = _user_id and cm.left_at is null
  );
$$;
revoke all on function private.is_conversation_member(uuid,uuid) from public, anon, authenticated;
grant execute on function private.is_conversation_member(uuid,uuid) to authenticated;

alter table public.ranks enable row level security;
alter table public.backgrounds enable row level security;
alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.forum_categories enable row level security;
alter table public.posts enable row level security;
alter table public.post_media enable row level security;
alter table public.comments enable row level security;
alter table public.reactions enable row level security;
alter table public.follows enable row level security;
alter table public.saved_posts enable row level security;
alter table public.news_sources enable row level security;
alter table public.news enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.user_devices enable row level security;
alter table public.messages enable row level security;
alter table public.message_receipts enable row level security;
alter table public.encrypted_key_backups enable row level security;
alter table public.notifications enable row level security;
alter table public.reports enable row level security;
alter table public.admin_audit_logs enable row level security;

create policy "ranks_read_active" on public.ranks for select using (active or public.has_role((select auth.uid()), 'admin'));
create policy "ranks_admin_all" on public.ranks for all to authenticated using (public.has_role((select auth.uid()), 'admin')) with check (public.has_role((select auth.uid()), 'admin'));
create policy "backgrounds_read_active" on public.backgrounds for select using (active or public.has_role((select auth.uid()), 'admin'));
create policy "backgrounds_admin_all" on public.backgrounds for all to authenticated using (public.has_role((select auth.uid()), 'admin')) with check (public.has_role((select auth.uid()), 'admin'));

create policy "profiles_public_read" on public.profiles for select using (
  status = 'active' or id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin') or public.has_role((select auth.uid()), 'moderator')
);
create policy "profiles_owner_update" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "settings_owner_all" on public.user_settings for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "categories_read_active" on public.forum_categories for select using (active or public.has_role((select auth.uid()), 'admin'));
create policy "categories_admin_all" on public.forum_categories for all to authenticated using (public.has_role((select auth.uid()), 'admin')) with check (public.has_role((select auth.uid()), 'admin'));

create policy "posts_read_visible" on public.posts for select using (
  (status = 'published' and (
    visibility = 'public'
    or author_id = (select auth.uid())
    or (visibility = 'followers' and exists (
      select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.following_id = author_id
    ))
  ))
  or author_id = (select auth.uid())
  or public.has_role((select auth.uid()), 'admin')
  or public.has_role((select auth.uid()), 'moderator')
);
create policy "posts_owner_insert" on public.posts for insert to authenticated with check (author_id = (select auth.uid()));
create policy "posts_owner_update" on public.posts for update to authenticated using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
create policy "posts_owner_or_admin_delete" on public.posts for delete to authenticated using (author_id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin') or public.has_role((select auth.uid()), 'moderator'));

create policy "post_media_read_visible" on public.post_media for select using (
  exists (select 1 from public.posts p where p.id = post_id)
);
create policy "post_media_owner_insert" on public.post_media for insert to authenticated with check (
  owner_id = (select auth.uid()) and exists (select 1 from public.posts p where p.id = post_id and p.author_id = (select auth.uid()))
);
create policy "post_media_owner_delete" on public.post_media for delete to authenticated using (owner_id = (select auth.uid()));

create policy "comments_read_visible" on public.comments for select using (
  status = 'published' or author_id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin') or public.has_role((select auth.uid()), 'moderator')
);
create policy "comments_owner_insert" on public.comments for insert to authenticated with check (
  author_id = (select auth.uid()) and exists (select 1 from public.posts p where p.id = post_id)
);
create policy "comments_owner_update" on public.comments for update to authenticated using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
create policy "comments_owner_or_moderator_delete" on public.comments for delete to authenticated using (author_id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin') or public.has_role((select auth.uid()), 'moderator'));

create policy "reactions_read_all" on public.reactions for select using (true);
create policy "reactions_owner_insert" on public.reactions for insert to authenticated with check (user_id = (select auth.uid()));
create policy "reactions_owner_delete" on public.reactions for delete to authenticated using (user_id = (select auth.uid()));

create policy "follows_read_all" on public.follows for select using (true);
create policy "follows_owner_insert" on public.follows for insert to authenticated with check (follower_id = (select auth.uid()));
create policy "follows_owner_delete" on public.follows for delete to authenticated using (follower_id = (select auth.uid()));

create policy "saved_posts_owner_all" on public.saved_posts for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "news_read_published" on public.news for select using (
  status = 'published' or public.has_role((select auth.uid()), 'admin') or public.has_role((select auth.uid()), 'moderator')
);
create policy "news_admin_all" on public.news for all to authenticated using (public.has_role((select auth.uid()), 'admin')) with check (public.has_role((select auth.uid()), 'admin'));
create policy "news_sources_admin_all" on public.news_sources for all to authenticated using (public.has_role((select auth.uid()), 'admin')) with check (public.has_role((select auth.uid()), 'admin'));

create policy "conversations_member_read" on public.conversations for select to authenticated using (private.is_conversation_member(id, (select auth.uid())));
create policy "conversations_member_update" on public.conversations for update to authenticated using (
  exists (select 1 from public.conversation_members cm where cm.conversation_id = id and cm.user_id = (select auth.uid()) and cm.member_role in ('owner','admin') and cm.left_at is null)
) with check (
  exists (select 1 from public.conversation_members cm where cm.conversation_id = id and cm.user_id = (select auth.uid()) and cm.member_role in ('owner','admin') and cm.left_at is null)
);
create policy "conversations_creator_insert" on public.conversations for insert to authenticated with check (created_by = (select auth.uid()));
create policy "conversation_members_member_read" on public.conversation_members for select to authenticated using (
  user_id = (select auth.uid()) or private.is_conversation_member(conversation_id, (select auth.uid()))
);
create policy "conversation_members_creator_add" on public.conversation_members for insert to authenticated with check (
  user_id = (select auth.uid()) or exists (select 1 from public.conversations c where c.id = conversation_id and c.created_by = (select auth.uid()))
);
create policy "conversation_members_self_update" on public.conversation_members for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "messages_member_read" on public.messages for select to authenticated using (private.is_conversation_member(conversation_id, (select auth.uid())));
create policy "messages_member_insert" on public.messages for insert to authenticated with check (
  sender_id = (select auth.uid()) and private.is_conversation_member(conversation_id, (select auth.uid()))
);
create policy "messages_sender_update" on public.messages for update to authenticated using (
  sender_id = (select auth.uid()) and created_at > now() - interval '15 minutes'
) with check (sender_id = (select auth.uid()));
create policy "messages_sender_delete" on public.messages for delete to authenticated using (sender_id = (select auth.uid()));

create policy "receipts_member_read" on public.message_receipts for select to authenticated using (user_id = (select auth.uid()));
create policy "receipts_owner_insert" on public.message_receipts for insert to authenticated with check (user_id = (select auth.uid()));
create policy "receipts_owner_update" on public.message_receipts for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "devices_owner_all" on public.user_devices for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "key_backups_owner_all" on public.encrypted_key_backups for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "notifications_owner_all" on public.notifications for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "reports_owner_insert" on public.reports for insert to authenticated with check (reporter_id = (select auth.uid()));
create policy "reports_owner_read_or_staff" on public.reports for select to authenticated using (
  reporter_id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin') or public.has_role((select auth.uid()), 'moderator')
);
create policy "reports_staff_update" on public.reports for update to authenticated using (
  public.has_role((select auth.uid()), 'admin') or public.has_role((select auth.uid()), 'moderator')
) with check (
  public.has_role((select auth.uid()), 'admin') or public.has_role((select auth.uid()), 'moderator')
);
create policy "audit_admin_read" on public.admin_audit_logs for select to authenticated using (public.has_role((select auth.uid()), 'admin'));
create policy "audit_admin_insert" on public.admin_audit_logs for insert to authenticated with check (public.has_role((select auth.uid()), 'admin'));

-- Restrict profile edits to safe, user-controlled columns; roles/status/rank remain server-managed.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to anon, authenticated;
grant update (display_name, bio, avatar_url, profile_background_id, locale, updated_at) on public.profiles to authenticated;

grant select on public.ranks, public.backgrounds, public.forum_categories, public.news to anon, authenticated;
grant select, insert, update, delete on public.posts, public.post_media, public.comments, public.reactions, public.follows, public.saved_posts to authenticated;
grant select, insert, update, delete on public.user_settings, public.conversations, public.conversation_members, public.messages, public.message_receipts, public.user_devices, public.encrypted_key_backups, public.notifications, public.reports to authenticated;
grant select, insert, update, delete on public.ranks, public.backgrounds, public.forum_categories, public.news, public.news_sources, public.admin_audit_logs to authenticated;

-- Public media buckets; writes remain scoped to the owner's folder. Never store private chat plaintext here.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
 ('avatars','avatars',true,5242880,array['image/jpeg','image/png','image/webp']),
 ('post-media','post-media',true,15728640,array['image/jpeg','image/png','image/webp','video/mp4','application/pdf']),
 ('profile-backgrounds','profile-backgrounds',true,12582912,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "public_media_read" on storage.objects for select using (bucket_id in ('avatars','post-media','profile-backgrounds'));
create policy "users_upload_own_media" on storage.objects for insert to authenticated with check (
  bucket_id in ('avatars','post-media') and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy "users_update_own_media" on storage.objects for update to authenticated using (
  bucket_id in ('avatars','post-media') and (storage.foldername(name))[1] = (select auth.uid())::text
) with check (
  bucket_id in ('avatars','post-media') and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy "users_delete_own_media" on storage.objects for delete to authenticated using (
  bucket_id in ('avatars','post-media') and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy "admins_manage_profile_backgrounds" on storage.objects for all to authenticated using (
  bucket_id = 'profile-backgrounds' and public.has_role((select auth.uid()), 'admin')
) with check (
  bucket_id = 'profile-backgrounds' and public.has_role((select auth.uid()), 'admin')
);

create trigger backgrounds_updated_at before update on public.backgrounds for each row execute function private.set_updated_at();
create trigger profiles_updated_at before update on public.profiles for each row execute function private.set_updated_at();
create trigger posts_updated_at before update on public.posts for each row execute function private.set_updated_at();
create trigger comments_updated_at before update on public.comments for each row execute function private.set_updated_at();
create trigger conversations_updated_at before update on public.conversations for each row execute function private.set_updated_at();
create trigger settings_updated_at before update on public.user_settings for each row execute function private.set_updated_at();
create trigger key_backups_updated_at before update on public.encrypted_key_backups for each row execute function private.set_updated_at();

comment on table public.messages is 'Encrypted message envelopes only. The server stores ciphertext and never receives plaintext or user decryption keys. E2EE is not considered enabled until a vetted client protocol is integrated and audited.';
comment on table public.encrypted_key_backups is 'Client-encrypted key backup envelopes. Never store recovery phrases or plaintext private keys.';
