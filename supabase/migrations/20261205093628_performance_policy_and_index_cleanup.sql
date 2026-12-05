-- Remove duplicate partial indexes and avoid overlapping admin SELECT policies.
drop index if exists public.reactions_user_comment_unique;
drop index if exists public.reactions_user_post_unique;

drop policy if exists categories_admin_all on public.forum_categories;
create policy categories_admin_insert on public.forum_categories
for insert to authenticated
with check (public.has_role((select auth.uid()), 'admin'::public.app_role));
create policy categories_admin_update on public.forum_categories
for update to authenticated
using (public.has_role((select auth.uid()), 'admin'::public.app_role))
with check (public.has_role((select auth.uid()), 'admin'::public.app_role));
create policy categories_admin_delete on public.forum_categories
for delete to authenticated
using (public.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists news_admin_all on public.news;
create policy news_admin_insert on public.news
for insert to authenticated
with check (public.has_role((select auth.uid()), 'admin'::public.app_role));
create policy news_admin_update on public.news
for update to authenticated
using (public.has_role((select auth.uid()), 'admin'::public.app_role))
with check (public.has_role((select auth.uid()), 'admin'::public.app_role));
create policy news_admin_delete on public.news
for delete to authenticated
using (public.has_role((select auth.uid()), 'admin'::public.app_role));
