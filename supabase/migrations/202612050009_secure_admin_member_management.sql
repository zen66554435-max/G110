-- Secure administrative RPCs; no service-role key is exposed to the browser.
create or replace function private.admin_set_member_status(_target_user uuid, _status text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.has_role((select auth.uid()), 'admin'::public.app_role) then raise exception 'administrator role required' using errcode='42501'; end if;
  if _target_user = (select auth.uid()) then raise exception 'administrators cannot change their own account status' using errcode='42501'; end if;
  if _status not in ('active','suspended','banned') then raise exception 'invalid account status' using errcode='22023'; end if;
  update public.profiles set status=_status, updated_at=now() where id=_target_user;
  if not found then raise exception 'member not found' using errcode='P0002'; end if;
  insert into public.admin_audit_logs(actor_id,action,target_type,target_id,metadata)
  values ((select auth.uid()),'member.status.change','profile',_target_user,jsonb_build_object('status',_status));
end;
$$;

create or replace function private.admin_set_member_role(_target_user uuid, _role public.app_role)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.has_role((select auth.uid()), 'admin'::public.app_role) then raise exception 'administrator role required' using errcode='42501'; end if;
  if _target_user = (select auth.uid()) or _role = 'admin'::public.app_role
     or exists(select 1 from private.user_roles where user_id=_target_user and role='admin'::public.app_role) then
    raise exception 'this role change is not permitted' using errcode='42501';
  end if;
  if _role not in ('member'::public.app_role,'moderator'::public.app_role) then raise exception 'invalid role' using errcode='22023'; end if;
  delete from private.user_roles where user_id=_target_user and role in ('member'::public.app_role,'moderator'::public.app_role);
  insert into private.user_roles(user_id,role,granted_by) values (_target_user,_role,(select auth.uid()));
  insert into public.admin_audit_logs(actor_id,action,target_type,target_id,metadata)
  values ((select auth.uid()),'member.role.change','profile',_target_user,jsonb_build_object('role',_role));
end;
$$;

create or replace function private.admin_assign_rank(_target_user uuid, _rank_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.has_role((select auth.uid()), 'admin'::public.app_role) then raise exception 'administrator role required' using errcode='42501'; end if;
  if not exists(select 1 from public.ranks where id=_rank_id and active) then raise exception 'active rank not found' using errcode='P0002'; end if;
  update public.profiles set rank_id=_rank_id,updated_at=now() where id=_target_user;
  if not found then raise exception 'member not found' using errcode='P0002'; end if;
  insert into public.admin_audit_logs(actor_id,action,target_type,target_id,metadata)
  values ((select auth.uid()),'member.rank.assign','profile',_target_user,jsonb_build_object('rank_id',_rank_id));
end;
$$;

revoke all on function private.admin_set_member_status(uuid,text) from public,anon;
revoke all on function private.admin_set_member_role(uuid,public.app_role) from public,anon;
revoke all on function private.admin_assign_rank(uuid,uuid) from public,anon;
grant execute on function private.admin_set_member_status(uuid,text) to authenticated;
grant execute on function private.admin_set_member_role(uuid,public.app_role) to authenticated;
grant execute on function private.admin_assign_rank(uuid,uuid) to authenticated;

create or replace function public.admin_set_member_status(_target_user uuid,_status text)
returns void language sql security invoker set search_path = ''
as $$ select private.admin_set_member_status(_target_user,_status); $$;
create or replace function public.admin_set_member_role(_target_user uuid,_role public.app_role)
returns void language sql security invoker set search_path = ''
as $$ select private.admin_set_member_role(_target_user,_role); $$;
create or replace function public.admin_assign_rank(_target_user uuid,_rank_id uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.admin_assign_rank(_target_user,_rank_id); $$;
revoke all on function public.admin_set_member_status(uuid,text) from public,anon;
revoke all on function public.admin_set_member_role(uuid,public.app_role) from public,anon;
revoke all on function public.admin_assign_rank(uuid,uuid) from public,anon;
grant execute on function public.admin_set_member_status(uuid,text) to authenticated;
grant execute on function public.admin_set_member_role(uuid,public.app_role) to authenticated;
grant execute on function public.admin_assign_rank(uuid,uuid) to authenticated;
