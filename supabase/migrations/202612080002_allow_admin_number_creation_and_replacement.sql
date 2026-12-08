create or replace function public.zero_app_admin_assign(_number text, _username text, _kind text default 'standard')
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  admin_uid uuid := auth.uid();
  target uuid;
  target_number_id uuid;
  existing_owner uuid;
  existing_status text;
begin
  if admin_uid is null or not coalesce(public.has_role(admin_uid,'admin'),false) then
    raise exception 'admin_required';
  end if;
  if _number !~ '^555[0-9]{7}$' or _kind not in ('standard','vip') or _number='5550000000' then
    raise exception 'invalid_number';
  end if;

  select id into target from public.profiles where lower(username)=lower(trim(_username));
  if target is null then raise exception 'member_not_found'; end if;

  perform pg_advisory_xact_lock(hashtextextended(target::text,0));

  select id,user_id,status into target_number_id,existing_owner,existing_status
  from public.zero_app_numbers where phone_number=_number for update;

  if target_number_id is not null then
    if existing_owner is not null and existing_owner<>target then
      raise exception 'number_already_owned';
    end if;
    if existing_status not in ('available','owned','active') then
      raise exception 'number_unavailable';
    end if;
  else
    insert into public.zero_app_numbers(phone_number,user_id,number_type,status,price_points,purchased_at,is_system)
    values(_number,target,_kind,'active',0,now(),false)
    returning id into target_number_id;
  end if;

  -- Preserve conversations and messages by changing only the membership number reference.
  update public.zero_app_members
     set number_id=target_number_id
   where user_id=target;

  -- Release the old active number back into the available pool.
  update public.zero_app_numbers
     set status='available', user_id=null
   where user_id=target
     and status='active'
     and id<>target_number_id
     and phone_number<>'5550000000';

  update public.zero_app_numbers
     set user_id=target, number_type=_kind, status='active',
         purchased_at=now(), is_system=false
   where id=target_number_id;
end
$function$;

revoke all on function public.zero_app_admin_assign(text,text,text) from public;
grant execute on function public.zero_app_admin_assign(text,text,text) to authenticated;
