-- Community room performance and animated rank presentation.
update public.ranks
set animated = true,
    effects = coalesce(effects, '{}'::jsonb) || jsonb_build_object('shine', true, 'emblem_spin', true, 'glow', true)
where active = true;

create index if not exists community_chat_messages_created_at_idx
  on public.community_chat_messages (created_at desc);
create index if not exists community_chat_messages_sender_created_idx
  on public.community_chat_messages (sender_id, created_at desc);
create index if not exists posts_public_feed_created_idx
  on public.posts (created_at desc)
  where status = 'published' and visibility = 'public';
create index if not exists follows_following_id_idx
  on public.follows (following_id);
