-- Restrict sensitive helper RPCs after moving news cron authentication into the Edge Function.
-- Direct chat creation is only meaningful for an authenticated forum member.
revoke all on function public.create_direct_conversation(uuid) from public, anon;
grant execute on function public.create_direct_conversation(uuid) to authenticated;

-- Only the server-side service role may validate the scheduled-news secret from Vault.
revoke all on function public.verify_news_cron_secret(text) from public, anon, authenticated;
grant execute on function public.verify_news_cron_secret(text) to service_role;
