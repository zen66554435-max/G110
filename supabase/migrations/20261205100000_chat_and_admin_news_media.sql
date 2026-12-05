-- Storage and RPC support for admin-uploaded article covers and client-side direct-chat key discovery.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('news-images','news-images',true,10485760,array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public=true,file_size_limit=10485760,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "news_images_admin_insert" on storage.objects;
create policy "news_images_admin_insert" on storage.objects for insert to authenticated
with check (bucket_id='news-images' and public.has_role((select auth.uid()),'admin'::public.app_role));
drop policy if exists "news_images_admin_update" on storage.objects;
create policy "news_images_admin_update" on storage.objects for update to authenticated
using (bucket_id='news-images' and public.has_role((select auth.uid()),'admin'::public.app_role))
with check (bucket_id='news-images' and public.has_role((select auth.uid()),'admin'::public.app_role));
drop policy if exists "news_images_admin_delete" on storage.objects;
create policy "news_images_admin_delete" on storage.objects for delete to authenticated
using (bucket_id='news-images' and public.has_role((select auth.uid()),'admin'::public.app_role));

drop policy if exists "news_images_public_read" on storage.objects;
create policy "news_images_public_read" on storage.objects for select to public using (bucket_id='news-images');

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('profile-backgrounds','profile-backgrounds',true,12582912,array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set allowed_mime_types=excluded.allowed_mime_types;

create or replace function private.get_active_device_keys(_user_id uuid)
returns table(id uuid, identity_public_key text, protocol_version text)
language sql stable security definer set search_path=''
as $$
  select d.id,d.identity_public_key,d.protocol_version
  from public.user_devices d
  where d.user_id=_user_id and d.revoked_at is null
    and (select auth.uid()) is not null
  order by d.last_seen_at desc;
$$;
revoke all on function private.get_active_device_keys(uuid) from public,anon;
grant execute on function private.get_active_device_keys(uuid) to authenticated;
create or replace function public.get_active_device_keys(_user_id uuid)
returns table(id uuid, identity_public_key text, protocol_version text)
language sql stable security invoker set search_path=''
as $$ select * from private.get_active_device_keys(_user_id); $$;
revoke all on function public.get_active_device_keys(uuid) from public,anon;
grant execute on function public.get_active_device_keys(uuid) to authenticated;

do $$
begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='messages') then
   alter publication supabase_realtime add table public.messages;
 end if;
end $$;

-- Keep direct conversation activity timestamps in sync without granting members broad conversation updates.
create or replace function private.touch_conversation_after_message()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  update public.conversations set updated_at=now() where id=new.conversation_id;
  return new;
end;
$$;
drop trigger if exists messages_touch_conversation on public.messages;
create trigger messages_touch_conversation after insert on public.messages
for each row execute function private.touch_conversation_after_message();
