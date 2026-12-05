-- Tighten the cron-secret RPC and remove redundant indexes introduced during chat tuning.
revoke all on function public.verify_news_cron_secret(text) from public, anon, authenticated;
grant execute on function public.verify_news_cron_secret(text) to service_role;

drop index if exists public.community_chat_messages_created_at_idx;
drop index if exists public.community_chat_messages_sender_created_idx;
create index if not exists community_chat_members_user_id_idx
  on public.community_chat_members (user_id);
