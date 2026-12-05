-- Applied to project vkuminotiezhvwomcjiv via Supabase migration API.
-- Helper functions are scoped to the caller; no user can query another user's role or membership.
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = ''
as $$
  select _user_id = (select auth.uid()) and exists (
    select 1 from private.user_roles ur
    where ur.user_id = (select auth.uid()) and ur.role = _role
  );
$$;
create or replace function private.is_conversation_member(_conversation_id uuid, _user_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select _user_id = (select auth.uid()) and exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = _conversation_id
      and cm.user_id = (select auth.uid()) and cm.left_at is null
  );
$$;
grant usage on schema private to authenticated;
revoke all on function private.is_conversation_member(uuid,uuid) from public, anon;
grant execute on function private.is_conversation_member(uuid,uuid) to authenticated;
revoke all on function public.rls_auto_enable() from public, anon, authenticated;
revoke update on public.conversation_members from authenticated;
grant update (left_at, last_read_at) on public.conversation_members to authenticated;
revoke all on public.notifications from authenticated;
grant select, update, delete on public.notifications to authenticated;
drop policy if exists "notifications_owner_all" on public.notifications;
create policy "notifications_owner_read" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "notifications_owner_update" on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "notifications_owner_delete" on public.notifications for delete to authenticated using (user_id = (select auth.uid()));
revoke update on public.conversations from authenticated;
grant update (title, avatar_url, updated_at) on public.conversations to authenticated;
create index if not exists user_roles_granted_by_idx on private.user_roles(granted_by);
create index if not exists admin_audit_actor_idx on public.admin_audit_logs(actor_id);
create index if not exists backgrounds_created_by_idx on public.backgrounds(created_by);
create index if not exists comments_author_idx on public.comments(author_id);
create index if not exists conversations_created_by_idx on public.conversations(created_by);
create index if not exists receipts_user_idx on public.message_receipts(user_id);
create index if not exists messages_reply_to_idx on public.messages(reply_to_id);
create index if not exists messages_sender_device_idx on public.messages(sender_device_id);
create index if not exists notifications_actor_idx on public.notifications(actor_id);
create index if not exists post_media_owner_idx on public.post_media(owner_id);
create index if not exists profiles_background_idx on public.profiles(profile_background_id);
create index if not exists profiles_rank_idx on public.profiles(rank_id);
create index if not exists reactions_comment_idx on public.reactions(comment_id);
create index if not exists reactions_post_idx on public.reactions(post_id);
create index if not exists reports_reporter_idx on public.reports(reporter_id);
create index if not exists reports_reviewer_idx on public.reports(reviewed_by);
create index if not exists saved_posts_post_idx on public.saved_posts(post_id);
