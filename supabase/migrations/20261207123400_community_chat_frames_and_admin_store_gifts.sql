-- Three purchasable frames for the public community chat and claimable admin store gifts.
alter table public.store_items drop constraint if exists store_items_kind_check;
alter table public.store_items add constraint store_items_kind_check
  check (kind = any(array['color','frame','background','effect','post_background','chat_frame']));
alter table public.member_cosmetics
  add column if not exists equipped_chat_frame text not null default 'none';

insert into public.store_items(slug,name_ar,description,kind,rarity,price_points,config,active,sort_order)
values
 ('chat-frame-cyber-blue','إطار الشبكة السيبرانية','إطار أزرق نيون يحيط برسائلك في الدردشة العامة فقط.','chat_frame','epic',10000,'{"style":"cyber-blue"}'::jsonb,true,810),
 ('chat-frame-violet-pulse','إطار النبض البنفسجي','وهج بنفسجي متدرج يميز فقاعات رسائلك في الدردشة العامة.','chat_frame','legendary',10000,'{"style":"violet-pulse"}'::jsonb,true,820),
 ('chat-frame-royal-gold','إطار الهيبة الذهبية','حواف ذهبية ملكية لرسائلك في غرفة المجتمع العامة.','chat_frame','exclusive',10000,'{"style":"royal-gold"}'::jsonb,true,830)
on conflict(slug) do update set name_ar=excluded.name_ar,description=excluded.description,kind=excluded.kind,
 rarity=excluded.rarity,price_points=excluded.price_points,config=excluded.config,active=true,sort_order=excluded.sort_order;

create table if not exists public.store_item_gifts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 item_id uuid not null references public.store_items(id) on delete cascade,
 granted_by uuid not null references public.profiles(id),
 reason text not null check (char_length(trim(reason)) between 3 and 240),
 created_at timestamptz not null default now(),
 claimed_at timestamptz,
 unique(user_id,item_id)
);
alter table public.store_item_gifts enable row level security;
drop policy if exists store_item_gifts_owner_read on public.store_item_gifts;
create policy store_item_gifts_owner_read on public.store_item_gifts for select to authenticated
 using (user_id=(select auth.uid()) or (select public.has_role((select auth.uid()),'admin'::public.app_role)));
grant select on public.store_item_gifts to authenticated;

create or replace function private.equip_store_item(_item_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_user uuid := (select auth.uid()); v_item public.store_items%rowtype;
begin
 if v_user is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;
 select i.* into v_item from public.store_items i join public.store_purchases p on p.item_id=i.id and p.user_id=v_user where i.id=_item_id;
 if not found then raise exception 'يجب امتلاك المنتج قبل تفعيله'; end if;
 insert into public.member_cosmetics(user_id) values(v_user) on conflict(user_id) do nothing;
 update public.member_cosmetics set
  equipped_name_color=case when v_item.kind='color' then coalesce(v_item.config->>'value','#EAF4FF') else equipped_name_color end,
  equipped_avatar_frame=case when v_item.kind='frame' then v_item.slug else equipped_avatar_frame end,
  equipped_profile_background=case when v_item.kind='background' then v_item.slug else equipped_profile_background end,
  equipped_profile_effect=case when v_item.kind='effect' then v_item.slug else equipped_profile_effect end,
  equipped_post_background=case when v_item.kind='post_background' then v_item.slug else equipped_post_background end,
  equipped_chat_frame=case when v_item.kind='chat_frame' then v_item.slug else equipped_chat_frame end,
  updated_at=now() where user_id=v_user;
 return jsonb_build_object('ok',true,'kind',v_item.kind,'slug',v_item.slug);
end; $function$;

create or replace function private.reset_store_cosmetic(_kind text)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_user uuid := (select auth.uid());
begin
 if v_user is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;
 if _kind not in ('color','frame','background','effect','post_background','chat_frame') then raise exception 'نوع التخصيص غير صالح'; end if;
 insert into public.member_cosmetics(user_id) values(v_user) on conflict(user_id) do nothing;
 update public.member_cosmetics set
  equipped_name_color=case when _kind='color' then '#EAF4FF' else equipped_name_color end,
  equipped_avatar_frame=case when _kind='frame' then 'none' else equipped_avatar_frame end,
  equipped_profile_background=case when _kind='background' then 'none' else equipped_profile_background end,
  equipped_profile_effect=case when _kind='effect' then 'none' else equipped_profile_effect end,
  equipped_post_background=case when _kind='post_background' then 'none' else equipped_post_background end,
  equipped_chat_frame=case when _kind='chat_frame' then 'none' else equipped_chat_frame end,
  updated_at=now() where user_id=v_user;
 return jsonb_build_object('ok',true);
end; $function$;

create or replace function public.admin_grant_store_item(_target_user uuid,_item_id uuid,_reason text)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_admin uuid := (select auth.uid()); v_gift uuid; v_item public.store_items%rowtype;
begin
 if v_admin is null or not public.has_role(v_admin,'admin'::public.app_role) then raise exception 'هذه العملية للإدارة فقط'; end if;
 if _target_user is null or _item_id is null then raise exception 'اختر العضو والمنتج'; end if;
 if char_length(trim(coalesce(_reason,''))) < 3 or char_length(trim(_reason)) > 240 then raise exception 'اكتب سبباً من 3 إلى 240 حرفاً'; end if;
 select * into v_item from public.store_items where id=_item_id and active=true;
 if not found then raise exception 'المنتج غير متاح'; end if;
 if exists(select 1 from public.store_purchases where user_id=_target_user and item_id=_item_id) then raise exception 'العضو يملك هذا المنتج بالفعل'; end if;
 insert into public.store_item_gifts(user_id,item_id,granted_by,reason)
 values(_target_user,_item_id,v_admin,trim(_reason))
 on conflict(user_id,item_id) do update set granted_by=excluded.granted_by,reason=excluded.reason,created_at=now(),claimed_at=null returning id into v_gift;
 insert into public.notifications(user_id,actor_id,kind,entity_type,entity_id,payload)
 values(_target_user,v_admin,'store_gift','store_gift',v_gift,
  jsonb_build_object('gift_id',v_gift,'item_id',_item_id,'item_name',v_item.name_ar,'reason',trim(_reason),'claimed',false));
 return jsonb_build_object('ok',true,'gift_id',v_gift);
end; $function$;

create or replace function public.claim_store_item_gift(_gift_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_user uuid := (select auth.uid()); v_gift public.store_item_gifts%rowtype; v_item public.store_items%rowtype;
begin
 if v_user is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;
 select * into v_gift from public.store_item_gifts where id=_gift_id and user_id=v_user for update;
 if not found then raise exception 'الهدية غير موجودة لهذا الحساب'; end if;
 if v_gift.claimed_at is not null then raise exception 'تم جمع هذه الهدية مسبقاً'; end if;
 select * into v_item from public.store_items where id=v_gift.item_id;
 if not found then raise exception 'المنتج لم يعد موجوداً في المتجر'; end if;
 insert into public.store_purchases(user_id,item_id,price_paid) values(v_user,v_item.id,0) on conflict(user_id,item_id) do nothing;
 update public.store_item_gifts set claimed_at=now() where id=_gift_id;
 update public.notifications set payload=payload||jsonb_build_object('claimed',true)
  where user_id=v_user and kind='store_gift' and entity_id=_gift_id;
 return jsonb_build_object('ok',true,'item_id',v_item.id,'item_name',v_item.name_ar);
end; $function$;

revoke all on function public.admin_grant_store_item(uuid,uuid,text) from public,anon;
grant execute on function public.admin_grant_store_item(uuid,uuid,text) to authenticated;
revoke all on function public.claim_store_item_gift(uuid) from public,anon;
grant execute on function public.claim_store_item_gift(uuid) to authenticated;
