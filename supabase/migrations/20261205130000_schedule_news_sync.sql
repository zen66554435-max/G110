-- Securely schedule RSS sync through Supabase Vault + pg_cron + pg_net.
create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
begin
  if not exists(select 1 from vault.secrets where name='zero_day_project_url') then
    perform vault.create_secret('https://vkuminotiezhvwomcjiv.supabase.co','zero_day_project_url','Supabase project URL for scheduled news sync');
  end if;
  if not exists(select 1 from vault.secrets where name='zero_day_publishable_key') then
    perform vault.create_secret('sb_publishable_wM1DEmNEmwWOkfPYoTf3Lw_d_HzzPGS','zero_day_publishable_key','Publishable API key for scheduled news sync');
  end if;
  if not exists(select 1 from vault.secrets where name='zero_day_news_cron_secret') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'zero_day_news_cron_secret','Private bearer token for scheduled news sync');
  end if;
end $$;

create or replace function public.verify_news_cron_secret(_token text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    length(_token)=64
    and exists (
      select 1 from vault.decrypted_secrets
      where name='zero_day_news_cron_secret' and decrypted_secret=_token
    ),
    false
  );
$$;
revoke all on function public.verify_news_cron_secret(text) from public, anon, authenticated;
grant execute on function public.verify_news_cron_secret(text) to anon;

select cron.schedule(
  'zero-day-news-sync',
  '0 */4 * * *',
  $job$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name='zero_day_project_url') || '/functions/v1/sync-news',
      headers := jsonb_build_object(
        'Content-Type','application/json',
        'apikey',(select decrypted_secret from vault.decrypted_secrets where name='zero_day_publishable_key'),
        'x-news-cron-secret',(select decrypted_secret from vault.decrypted_secrets where name='zero_day_news_cron_secret')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 120000
    );
  $job$
);
