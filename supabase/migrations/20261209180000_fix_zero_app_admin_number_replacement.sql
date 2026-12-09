-- Fix ZERO App number replacement: release the previous active number before activating a replacement.
create or replace function public.zero_app_admin_assign(_number text, _username text, _kind text default 'standard')
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  admin_uid uuid := (select auth.uid());
  target uuid;
  target_number_id uuid;
  existing_owner uuid;
  existing_status text;
begin
  if admin_uid is null or not coalesce(public.has_role(admin_uid,'admin'::public.app_role),false) then
    raise exception 'admin_required';
  end if;
  if _number !~ '^555[0-9]{7}$' or _kind not in ('standard','vip') or _number='5550000000' then
    raise exception 'invalid_number';
  end if;

  select p.id into target
  from public.profiles p
  where lower(p.username)=lower(trim(_username));
  if target is null then raise exception 'member_not_found'; end if;

  -- The reserved administrator number must remain the administrator's sole active number.
  if exists (
    select 1 from public.zero_app_numbers z
    where z.user_id=target and z.status='active' and z.phone_number='5550000000'
  ) then
    raise exception 'admin_number_reserved';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(target::text,0));

  select z.id,z.user_id,z.status
    into target_number_id,existing_owner,existing_status
  from public.zero_app_numbers z
  where z.phone_number=_number
  for update;

  if target_number_id is not null then
    if existing_owner is not null and existing_owner<>target then
      raise exception 'number_already_owned';
    end if;
    if existing_status not in ('available','owned','active') then
      raise exception 'number_unavailable';
    end if;
  end if;

  -- Free the one-active-number constraint before assigning a newly-created or available number.
  update public.zero_app_numbers
     set status='available', user_id=null
   where user_id=target
     and status='active'
     and (target_number_id is null or id<>target_number_id);

  if target_number_id is null then
    insert into public.zero_app_numbers(phone_number,user_id,number_type,status,price_points,purchased_at,is_system)
    values(_number,target,_kind,'active',0,now(),false)
    returning id into target_number_id;
  else
    update public.zero_app_numbers
       set user_id=target, number_type=_kind, status='active',
           purchased_at=now(), is_system=false
     where id=target_number_id;
  end if;

  -- Preserve every conversation and message; only replace the member's number reference.
  update public.zero_app_members
     set number_id=target_number_id
   where user_id=target;
end
$function$;

revoke all on function public.zero_app_admin_assign(text,text,text) from public, anon;
grant execute on function public.zero_app_admin_assign(text,text,text) to authenticated;
