-- Applied to vkuminotiezhvwomcjiv via Supabase migration API.
alter table private.user_roles enable row level security;
drop policy if exists "user_roles_self_read" on private.user_roles;
create policy "user_roles_self_read" on private.user_roles
for select to authenticated using (user_id = (select auth.uid()));
grant select on private.user_roles to authenticated;
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security invoker set search_path = ''
as $$
  select _user_id = (select auth.uid()) and exists (
    select 1 from private.user_roles ur
    where ur.user_id = (select auth.uid()) and ur.role = _role
  );
$$;
revoke all on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated;
