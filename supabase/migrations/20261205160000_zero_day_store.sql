-- ZERO DAY points store, cosmetic inventory, secure purchases, and engagement rewards
create table if not exists public.store_items (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_ar text not null,
  description text not null default '',
  kind text not null check (kind in ('color','frame','background','effect')),
  rarity text not null default 'common' check (rarity in ('common','rare','epic','legendary','exclusive')),
  price_points integer not null check (price_points between 1 and 1000000),
  config jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists public.store_wallets (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  balance integer not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);
create table if not exists public.store_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id uuid not null references public.store_items(id) on delete restrict,
  price_paid integer not null check (price_paid > 0),
  purchased_at timestamptz not null default now(),
  unique(user_id,item_id)
);
create table if not exists public.store_point_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  delta integer not null check (delta <> 0),
  reason text not null,
  item_id uuid references public.store_items(id) on delete set null,
  actor_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.member_cosmetics (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  equipped_name_color text not null default '#EAF4FF',
  equipped_avatar_frame text not null default 'none',
  equipped_profile_effect text not null default 'none',
  equipped_profile_background text not null default 'none',
  updated_at timestamptz not null default now()
);

alter table public.store_items enable row level security;
alter table public.store_wallets enable row level security;
alter table public.store_purchases enable row level security;
alter table public.store_point_ledger enable row level security;
alter table public.member_cosmetics enable row level security;

drop policy if exists store_items_read on public.store_items;
create policy store_items_read on public.store_items for select to authenticated
using (active or (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  or exists(select 1 from public.store_purchases p where p.item_id=id and p.user_id=(select auth.uid())));
drop policy if exists store_items_admin_insert on public.store_items;
create policy store_items_admin_insert on public.store_items for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
drop policy if exists store_items_admin_update on public.store_items;
create policy store_items_admin_update on public.store_items for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'::public.app_role))) with check ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
drop policy if exists store_items_admin_delete on public.store_items;
create policy store_items_admin_delete on public.store_items for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
drop policy if exists store_wallets_read_own on public.store_wallets;
create policy store_wallets_read_own on public.store_wallets for select to authenticated using (user_id=(select auth.uid()) or (select public.has_role((select auth.uid()),'admin'::public.app_role)));
drop policy if exists store_purchases_read_own on public.store_purchases;
create policy store_purchases_read_own on public.store_purchases for select to authenticated using (user_id=(select auth.uid()) or (select public.has_role((select auth.uid()),'admin'::public.app_role)));
drop policy if exists store_ledger_read_own on public.store_point_ledger;
create policy store_ledger_read_own on public.store_point_ledger for select to authenticated using (user_id=(select auth.uid()) or (select public.has_role((select auth.uid()),'admin'::public.app_role)));
drop policy if exists member_cosmetics_read_public on public.member_cosmetics;
create policy member_cosmetics_read_public on public.member_cosmetics for select to authenticated using (true);

revoke all on public.store_items,public.store_wallets,public.store_purchases,public.store_point_ledger,public.member_cosmetics from anon;
grant select on public.store_items,public.member_cosmetics to authenticated;
grant insert,update,delete on public.store_items to authenticated;
grant select on public.store_wallets,public.store_purchases,public.store_point_ledger to authenticated;

create or replace function private.get_store_wallet()
returns integer language plpgsql security definer set search_path=''
as $$
declare v_user uuid := (select auth.uid()); v_balance integer;
begin
 if v_user is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;
 insert into public.store_wallets(user_id) values(v_user) on conflict(user_id) do nothing;
 select balance into v_balance from public.store_wallets where user_id=v_user;
 return v_balance;
end;
$$;

create or replace function private.purchase_store_item(_item_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_user uuid := (select auth.uid()); v_item public.store_items%rowtype; v_balance integer;
begin
 if v_user is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;
 select * into v_item from public.store_items where id=_item_id and active=true;
 if not found then raise exception 'هذا المنتج غير متاح حالياً'; end if;
 insert into public.store_wallets(user_id) values(v_user) on conflict(user_id) do nothing;
 select balance into v_balance from public.store_wallets where user_id=v_user for update;
 if exists(select 1 from public.store_purchases where user_id=v_user and item_id=_item_id) then raise exception 'أنت تملك هذا المنتج بالفعل'; end if;
 if v_balance<v_item.price_points then raise exception 'رصيدك من النقاط غير كافٍ'; end if;
 update public.store_wallets set balance=balance-v_item.price_points,updated_at=now() where user_id=v_user;
 insert into public.store_purchases(user_id,item_id,price_paid) values(v_user,_item_id,v_item.price_points);
 insert into public.store_point_ledger(user_id,delta,reason,item_id) values(v_user,-v_item.price_points,'شراء: '||v_item.name_ar,_item_id);
 return jsonb_build_object('ok',true,'balance',v_balance-v_item.price_points);
end;
$$;

create or replace function private.equip_store_item(_item_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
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
  updated_at=now()
 where user_id=v_user;
 return jsonb_build_object('ok',true,'kind',v_item.kind,'slug',v_item.slug);
end;
$$;

create or replace function private.reset_store_cosmetic(_kind text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_user uuid := (select auth.uid());
begin
 if v_user is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;
 if _kind not in ('color','frame','background','effect') then raise exception 'نوع التخصيص غير صالح'; end if;
 insert into public.member_cosmetics(user_id) values(v_user) on conflict(user_id) do nothing;
 update public.member_cosmetics set
  equipped_name_color=case when _kind='color' then '#EAF4FF' else equipped_name_color end,
  equipped_avatar_frame=case when _kind='frame' then 'none' else equipped_avatar_frame end,
  equipped_profile_background=case when _kind='background' then 'none' else equipped_profile_background end,
  equipped_profile_effect=case when _kind='effect' then 'none' else equipped_profile_effect end,
  updated_at=now()
 where user_id=v_user;
 return jsonb_build_object('ok',true);
end;
$$;

create or replace function private.admin_grant_store_points(_target_user uuid,_amount integer,_reason text default 'مكافأة إدارية')
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_actor uuid := (select auth.uid());
begin
 if v_actor is null or not public.has_role(v_actor,'admin'::public.app_role) then raise exception 'غير مصرح'; end if;
 if _amount is null or _amount<1 or _amount>100000 then raise exception 'قيمة النقاط غير صالحة'; end if;
 if not exists(select 1 from public.profiles where id=_target_user) then raise exception 'العضو غير موجود'; end if;
 insert into public.store_wallets(user_id) values(_target_user) on conflict(user_id) do nothing;
 update public.store_wallets set balance=balance+_amount,updated_at=now() where user_id=_target_user;
 insert into public.store_point_ledger(user_id,delta,reason,actor_id) values(_target_user,_amount,left(coalesce(_reason,'مكافأة إدارية'),120),v_actor);
 return jsonb_build_object('ok',true);
end;
$$;

create or replace function private.award_store_points_for_post()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_count integer;
begin
 if new.status<>'published' or new.visibility<>'public' then return new; end if;
 insert into public.store_wallets(user_id) values(new.author_id) on conflict(user_id) do nothing;
 perform 1 from public.store_wallets where user_id=new.author_id for update;
 select count(*) into v_count from public.store_point_ledger where user_id=new.author_id and reason='مكافأة نشر منشور' and created_at>=date_trunc('day',now());
 if v_count<3 then
  update public.store_wallets set balance=balance+10,updated_at=now() where user_id=new.author_id;
  insert into public.store_point_ledger(user_id,delta,reason) values(new.author_id,10,'مكافأة نشر منشور');
 end if;
 return new;
end;
$$;
create or replace function private.award_store_points_for_comment()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_count integer;
begin
 if coalesce(new.status,'published')<>'published' then return new; end if;
 insert into public.store_wallets(user_id) values(new.author_id) on conflict(user_id) do nothing;
 perform 1 from public.store_wallets where user_id=new.author_id for update;
 select count(*) into v_count from public.store_point_ledger where user_id=new.author_id and reason='مكافأة تعليق' and created_at>=date_trunc('day',now());
 if v_count<5 then
  update public.store_wallets set balance=balance+2,updated_at=now() where user_id=new.author_id;
  insert into public.store_point_ledger(user_id,delta,reason) values(new.author_id,2,'مكافأة تعليق');
 end if;
 return new;
end;
$$;

create or replace function public.get_store_wallet()
returns integer language sql security invoker set search_path='' as $$ select private.get_store_wallet(); $$;
create or replace function public.purchase_store_item(_item_id uuid)
returns jsonb language sql security invoker set search_path='' as $$ select private.purchase_store_item(_item_id); $$;
create or replace function public.equip_store_item(_item_id uuid)
returns jsonb language sql security invoker set search_path='' as $$ select private.equip_store_item(_item_id); $$;
create or replace function public.reset_store_cosmetic(_kind text)
returns jsonb language sql security invoker set search_path='' as $$ select private.reset_store_cosmetic(_kind); $$;
create or replace function public.admin_grant_store_points(_target_user uuid,_amount integer,_reason text default 'مكافأة إدارية')
returns jsonb language sql security invoker set search_path='' as $$ select private.admin_grant_store_points(_target_user,_amount,_reason); $$;

revoke all on function private.get_store_wallet() from public,anon;
revoke all on function private.purchase_store_item(uuid) from public,anon;
revoke all on function private.equip_store_item(uuid) from public,anon;
revoke all on function private.reset_store_cosmetic(text) from public,anon;
revoke all on function private.admin_grant_store_points(uuid,integer,text) from public,anon;
grant execute on function private.get_store_wallet() to authenticated;
grant execute on function private.purchase_store_item(uuid) to authenticated;
grant execute on function private.equip_store_item(uuid) to authenticated;
grant execute on function private.reset_store_cosmetic(text) to authenticated;
grant execute on function private.admin_grant_store_points(uuid,integer,text) to authenticated;
revoke all on function public.get_store_wallet() from public,anon;
revoke all on function public.purchase_store_item(uuid) from public,anon;
revoke all on function public.equip_store_item(uuid) from public,anon;
revoke all on function public.reset_store_cosmetic(text) from public,anon;
revoke all on function public.admin_grant_store_points(uuid,integer,text) from public,anon;
grant execute on function public.get_store_wallet() to authenticated;
grant execute on function public.purchase_store_item(uuid) to authenticated;
grant execute on function public.equip_store_item(uuid) to authenticated;
grant execute on function public.reset_store_cosmetic(text) to authenticated;
grant execute on function public.admin_grant_store_points(uuid,integer,text) to authenticated;

drop trigger if exists award_store_points_after_post on public.posts;
create trigger award_store_points_after_post after insert on public.posts for each row execute function private.award_store_points_for_post();
drop trigger if exists award_store_points_after_comment on public.comments;
create trigger award_store_points_after_comment after insert on public.comments for each row execute function private.award_store_points_for_comment();
revoke all on function private.award_store_points_for_post() from public,anon,authenticated;
revoke all on function private.award_store_points_for_comment() from public,anon,authenticated;

insert into public.store_items(slug,name_ar,description,kind,rarity,price_points,config,sort_order) values
('color-neon-blue','أزرق نيون','لون مضيء للاسم في المنتدى والملف الشخصي','color','common',300,'{"value":"#20BFFF"}',10),
('color-fire-red','أحمر ناري','لون جريء للاسم','color','common',300,'{"value":"#FF5B63"}',20),
('color-violet','بنفسجي','لون بنفسجي متوهج','color','rare',450,'{"value":"#B78CFF"}',30),
('color-emerald','أخضر زمردي','لون زمردي أنيق','color','rare',450,'{"value":"#35D6A0"}',40),
('color-rose','وردي','لون وردي ناعم','color','rare',450,'{"value":"#FF86C8"}',50),
('color-gold','ذهبي','لون ذهبي فاخر','color','epic',700,'{"value":"#FFD76A"}',60),
('frame-neon-blue','إطار النيون الأزرق','حلقة زرقاء متوهجة حول الصورة','frame','common',500,'{"style":"neon-blue"}',110),
('frame-gold','الإطار الذهبي','إطار ذهبي أنيق','frame','rare',900,'{"style":"gold"}',120),
('frame-violet','إطار الطاقة البنفسجية','إطار بنفسجي كهربائي','frame','epic',1200,'{"style":"violet"}',130),
('frame-flame','إطار اللهب','إطار أحمر ناري','frame','epic',1500,'{"style":"flame"}',140),
('frame-hologram','إطار هولوغرام','ألوان طيفية متدرجة','frame','legendary',2000,'{"style":"hologram"}',150),
('frame-elite','إطار النخبة','إطار فضي داكن','frame','exclusive',2500,'{"style":"elite"}',160)
on conflict(slug) do nothing;
