create or replace function private.admin_list_members()
returns table(id uuid,username text,display_name text,status text,rank_id uuid,rank_name_ar text,created_at timestamptz,role public.app_role)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.has_role((select auth.uid()), 'admin'::public.app_role) then raise exception 'administrator role required' using errcode='42501'; end if;
  return query select p.id,p.username,p.display_name,p.status,p.rank_id,r.name_ar,p.created_at,
    coalesce(ur.role,'member'::public.app_role)
  from public.profiles p left join public.ranks r on r.id=p.rank_id
  left join private.user_roles ur on ur.user_id=p.id and ur.role in ('member'::public.app_role,'moderator'::public.app_role,'admin'::public.app_role)
  order by p.created_at desc limit 200;
end;
$$;
revoke all on function private.admin_list_members() from public,anon;
grant execute on function private.admin_list_members() to authenticated;
create or replace function public.admin_list_members()
returns table(id uuid,username text,display_name text,status text,rank_id uuid,rank_name_ar text,created_at timestamptz,role public.app_role)
language sql stable security invoker set search_path = ''
as $$ select * from private.admin_list_members(); $$;
revoke all on function public.admin_list_members() from public,anon;
grant execute on function public.admin_list_members() to authenticated;
