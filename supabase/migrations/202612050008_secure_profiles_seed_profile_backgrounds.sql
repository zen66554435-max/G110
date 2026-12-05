-- Applied to Supabase project vkuminotiezhvwomcjiv.
-- Profile owners can update presentation fields only. Rank and moderation status are protected by a database trigger.
revoke update on table public.profiles from authenticated;
grant update (username, display_name, bio, avatar_url, profile_background_id, locale, updated_at)
  on table public.profiles to authenticated;

create or replace function private.guard_profile_privilege_fields()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if (new.rank_id is distinct from old.rank_id or new.status is distinct from old.status)
     and not public.has_role((select auth.uid()), 'admin'::public.app_role) then
    raise exception 'rank and account status can only be changed by an administrator' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_profile_privilege_fields() from public, anon, authenticated;
drop trigger if exists guard_profile_privilege_fields on public.profiles;
create trigger guard_profile_privilege_fields before update on public.profiles
for each row execute function private.guard_profile_privilege_fields();

create unique index if not exists backgrounds_image_url_unique on public.backgrounds(image_url);
insert into public.backgrounds (name_ar,name_en,image_url,section,active,sort_order)
values
 ('مجرة زرقاء','Blue Galaxy','https://raw.githubusercontent.com/zen66554435-max/G110/main/IMG_0865.jpeg','profile',true,10),
 ('شبكة مستقبلية','Future Network','https://raw.githubusercontent.com/zen66554435-max/G110/main/IMG_0867.jpeg','profile',true,20),
 ('أفق رقمي','Digital Horizon','https://raw.githubusercontent.com/zen66554435-max/G110/main/IMG_0869.jpeg','profile',true,30),
 ('نبض التقنية','Tech Pulse','https://raw.githubusercontent.com/zen66554435-max/G110/main/IMG_0871.jpeg','profile',true,40)
on conflict (image_url) do update set name_ar=excluded.name_ar,name_en=excluded.name_en,
section=excluded.section,active=true,sort_order=excluded.sort_order,updated_at=now();

drop policy if exists backgrounds_admin_all on public.backgrounds;
create policy backgrounds_admin_insert on public.backgrounds for insert to authenticated
with check (public.has_role((select auth.uid()), 'admin'::public.app_role));
create policy backgrounds_admin_update on public.backgrounds for update to authenticated
using (public.has_role((select auth.uid()), 'admin'::public.app_role))
with check (public.has_role((select auth.uid()), 'admin'::public.app_role));
create policy backgrounds_admin_delete on public.backgrounds for delete to authenticated
using (public.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists ranks_admin_all on public.ranks;
create policy ranks_admin_insert on public.ranks for insert to authenticated
with check (public.has_role((select auth.uid()), 'admin'::public.app_role));
create policy ranks_admin_update on public.ranks for update to authenticated
using (public.has_role((select auth.uid()), 'admin'::public.app_role))
with check (public.has_role((select auth.uid()), 'admin'::public.app_role));
create policy ranks_admin_delete on public.ranks for delete to authenticated
using (public.has_role((select auth.uid()), 'admin'::public.app_role));
