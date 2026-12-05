-- Keep administrator email fingerprints private and reject accidental public publication.
create table if not exists private.admin_email_fingerprints (
  email_sha256 bytea primary key,
  created_at timestamptz not null default now()
);
revoke all on private.admin_email_fingerprints from public, anon, authenticated;

create or replace function private.refresh_admin_email_fingerprints()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from private.admin_email_fingerprints;
  insert into private.admin_email_fingerprints(email_sha256)
  select distinct extensions.digest(lower(u.email),'sha256')
  from auth.users u
  join private.user_roles r on r.user_id=u.id
  where r.role::text='admin' and u.email is not null
  on conflict do nothing;
  return null;
end;
$$;

drop trigger if exists refresh_admin_email_fingerprints_on_roles on private.user_roles;
create trigger refresh_admin_email_fingerprints_on_roles
after insert or update or delete on private.user_roles
for each statement execute function private.refresh_admin_email_fingerprints();

drop trigger if exists refresh_admin_email_fingerprints_on_auth_email on auth.users;
create trigger refresh_admin_email_fingerprints_on_auth_email
after update of email on auth.users
for each statement execute function private.refresh_admin_email_fingerprints();

insert into private.admin_email_fingerprints(email_sha256)
select distinct extensions.digest(lower(u.email),'sha256')
from auth.users u
join private.user_roles r on r.user_id=u.id
where r.role::text='admin' and u.email is not null
on conflict do nothing;

create or replace function private.reject_admin_email_public_content()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  content_text text;
  candidate text;
begin
  select coalesce(string_agg(value,' '),'')
  into content_text
  from jsonb_each_text(to_jsonb(new));

  for candidate in
    select match_parts[1]
    from regexp_matches(content_text,'([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})','gi') as match_parts
  loop
    if exists (
      select 1 from private.admin_email_fingerprints f
      where f.email_sha256=extensions.digest(lower(candidate),'sha256')
    ) then
      raise exception 'Publishing the administrator email address is not allowed.'
        using errcode='23514';
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists prevent_admin_email_publication_profiles on public.profiles;
create trigger prevent_admin_email_publication_profiles before insert or update on public.profiles
for each row execute function private.reject_admin_email_public_content();

drop trigger if exists prevent_admin_email_publication_posts on public.posts;
create trigger prevent_admin_email_publication_posts before insert or update on public.posts
for each row execute function private.reject_admin_email_public_content();

drop trigger if exists prevent_admin_email_publication_comments on public.comments;
create trigger prevent_admin_email_publication_comments before insert or update on public.comments
for each row execute function private.reject_admin_email_public_content();

drop trigger if exists prevent_admin_email_publication_news on public.news;
create trigger prevent_admin_email_publication_news before insert or update on public.news
for each row execute function private.reject_admin_email_public_content();

drop trigger if exists prevent_admin_email_publication_chat on public.community_chat_messages;
create trigger prevent_admin_email_publication_chat before insert or update on public.community_chat_messages
for each row execute function private.reject_admin_email_public_content();

drop trigger if exists prevent_admin_email_publication_notifications on public.notifications;
create trigger prevent_admin_email_publication_notifications before insert or update on public.notifications
for each row execute function private.reject_admin_email_public_content();
