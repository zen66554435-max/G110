-- ZERO DAY premium animated profile covers and private message bubble themes
alter table public.member_cosmetics
  add column if not exists equipped_animated_cover text not null default 'none',
  add column if not exists equipped_private_chat_bubble text not null default 'none';

alter table public.store_items drop constraint if exists store_items_kind_check;
alter table public.store_items add constraint store_items_kind_check
  check (kind = any (array['color','frame','background','effect','post_background','chat_frame','animated_cover','private_chat_bubble']::text[]));

create or replace function private.equip_store_item(_item_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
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
    equipped_animated_cover=case when v_item.kind='animated_cover' then v_item.slug else equipped_animated_cover end,
    equipped_private_chat_bubble=case when v_item.kind='private_chat_bubble' then v_item.slug else equipped_private_chat_bubble end,
    updated_at=now() where user_id=v_user;
  return jsonb_build_object('ok',true,'kind',v_item.kind,'slug',v_item.slug);
end;
$function$;

create or replace function private.reset_store_cosmetic(_kind text)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare v_user uuid := (select auth.uid());
begin
  if v_user is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;
  if _kind not in ('color','frame','background','effect','post_background','chat_frame','animated_cover','private_chat_bubble') then raise exception 'نوع التخصيص غير صالح'; end if;
  insert into public.member_cosmetics(user_id) values(v_user) on conflict(user_id) do nothing;
  update public.member_cosmetics set
    equipped_name_color=case when _kind='color' then '#EAF4FF' else equipped_name_color end,
    equipped_avatar_frame=case when _kind='frame' then 'none' else equipped_avatar_frame end,
    equipped_profile_background=case when _kind='background' then 'none' else equipped_profile_background end,
    equipped_profile_effect=case when _kind='effect' then 'none' else equipped_profile_effect end,
    equipped_post_background=case when _kind='post_background' then 'none' else equipped_post_background end,
    equipped_chat_frame=case when _kind='chat_frame' then 'none' else equipped_chat_frame end,
    equipped_animated_cover=case when _kind='animated_cover' then 'none' else equipped_animated_cover end,
    equipped_private_chat_bubble=case when _kind='private_chat_bubble' then 'none' else equipped_private_chat_bubble end,
    updated_at=now() where user_id=v_user;
  return jsonb_build_object('ok',true);
end;
$function$;

insert into public.store_items(slug,name_ar,description,kind,rarity,price_points,config,active,sort_order)
values
 ('animated-cover-cyber-aurora','غلاف الشفق السيبراني','شبكة نيون زرقاء متحركة بوهج تقني أعلى ملفك الشخصي.','animated_cover','epic',5000,'{"style":"cyber-aurora"}'::jsonb,true,310),
 ('animated-cover-royal-ember','غلاف الجمر الملكي','وهج ذهبي وجمر متحرك بطابع ملكي فاخر.','animated_cover','legendary',5000,'{"style":"royal-ember"}'::jsonb,true,320),
 ('animated-cover-violet-nebula','غلاف السديم البنفسجي','سحب بنفسجية وزرقاء متحركة بتأثير فضائي.','animated_cover','epic',5000,'{"style":"violet-nebula"}'::jsonb,true,330),
 ('private-bubble-cyber-blue','فقاعة الشبكة الزرقاء','تدرج أزرق سيبراني وحد نيون لرسائلك الخاصة؛ يظهر للطرفين.','private_chat_bubble','epic',5000,'{"style":"cyber-blue"}'::jsonb,true,410),
 ('private-bubble-royal-gold','فقاعة الذهب الملكي','تدرج ذهبي فاخر ولمعة هادئة لرسائلك الخاصة.','private_chat_bubble','legendary',5000,'{"style":"royal-gold"}'::jsonb,true,420),
 ('private-bubble-violet-nebula','فقاعة السديم البنفسجي','تدرج بنفسجي فضائي لرسائلك الخاصة.','private_chat_bubble','epic',5000,'{"style":"violet-nebula"}'::jsonb,true,430)
on conflict(slug) do update set name_ar=excluded.name_ar,description=excluded.description,kind=excluded.kind,rarity=excluded.rarity,price_points=5000,config=excluded.config,active=true,sort_order=excluded.sort_order;
