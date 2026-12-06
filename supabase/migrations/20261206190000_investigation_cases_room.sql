-- ZERO DAY community cases workflow. Schema and RPCs are applied to the linked Supabase project.
create table if not exists public.community_cases (
 id uuid primary key default gen_random_uuid(), author_id uuid not null references public.profiles(id) on delete cascade,
 title text not null check(char_length(btrim(title)) between 8 and 140),
 category text not null check(category in ('اختراق حساب','احتيال إلكتروني','ابتزاز إلكتروني','تسريب بيانات','اختراق موقع','برمجية خبيثة','مشكلة أمنية','أخرى')),
 severity text not null check(severity in ('منخفضة','متوسطة','عالية','حرجة')),
 details text not null check(char_length(btrim(details)) between 30 and 10000),
 impact text not null default '' check(char_length(impact)<=2000), evidence_text text not null default '' check(char_length(evidence_text)<=5000),
 service_tier text not null default 'free' check(service_tier in ('free','priority')),
 status text not null default 'pending' check(status in ('pending','approved','rejected','in_progress','resolved')),
 admin_note text not null default '' check(char_length(admin_note)<=3000), reviewed_by uuid references public.profiles(id),
 reviewed_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists community_cases_status_created_idx on public.community_cases(status,created_at desc);
create index if not exists community_cases_author_created_idx on public.community_cases(author_id,created_at desc);
alter table public.community_cases enable row level security;
drop policy if exists "Members see approved cases and own submissions" on public.community_cases;
create policy "Members see approved cases and own submissions" on public.community_cases for select to authenticated using(status in ('approved','in_progress','resolved') or author_id=(select auth.uid()) or has_role((select auth.uid()),'admin'::app_role));
drop policy if exists "Members submit own cases" on public.community_cases;
create policy "Members submit own cases" on public.community_cases for insert to authenticated with check(author_id=(select auth.uid()) and status='pending' and reviewed_by is null and reviewed_at is null and service_tier='free');
drop policy if exists "Admins manage cases" on public.community_cases;
create policy "Admins manage cases" on public.community_cases for update to authenticated using(has_role((select auth.uid()),'admin'::app_role)) with check(has_role((select auth.uid()),'admin'::app_role));
grant select,insert,update on public.community_cases to authenticated;
create table if not exists public.community_case_replies(
 id uuid primary key default gen_random_uuid(),case_id uuid not null references public.community_cases(id) on delete cascade,
 author_id uuid not null references public.profiles(id) on delete cascade,body text not null check(char_length(btrim(body)) between 2 and 4000),
 is_official boolean not null default false,created_at timestamptz not null default now()
);
create index if not exists community_case_replies_case_created_idx on public.community_case_replies(case_id,created_at);
alter table public.community_case_replies enable row level security;
drop policy if exists "Read replies for visible cases" on public.community_case_replies;
create policy "Read replies for visible cases" on public.community_case_replies for select to authenticated using(exists(select 1 from public.community_cases c where c.id=case_id and (c.status in ('approved','in_progress','resolved') or c.author_id=(select auth.uid()) or has_role((select auth.uid()),'admin'::app_role))));
drop policy if exists "Members reply to published cases" on public.community_case_replies;
create policy "Members reply to published cases" on public.community_case_replies for insert to authenticated with check(author_id=(select auth.uid()) and ((is_official=false and exists(select 1 from public.community_cases c where c.id=case_id and c.status in ('approved','in_progress','resolved'))) or (is_official=true and public.has_role((select auth.uid()),'admin'::public.app_role))));
grant select,insert on public.community_case_replies to authenticated;
grant usage on schema private to authenticated;
create or replace function private.submit_community_case(_title text,_category text,_severity text,_details text,_impact text default '',_evidence_text text default '',_service_tier text default 'free') returns uuid language plpgsql security definer set search_path='' as $$
declare v_user uuid:=(select auth.uid());v_price integer:=0;v_balance integer;v_id uuid;
begin
 if v_user is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;
 if char_length(btrim(coalesce(_title,''))) not between 8 and 140 then raise exception 'عنوان القضية يجب أن يكون بين 8 و140 حرفاً'; end if;
 if char_length(btrim(coalesce(_details,''))) not between 30 and 10000 then raise exception 'اكتب تفاصيل القضية (30 حرفاً على الأقل)'; end if;
 if _category not in ('اختراق حساب','احتيال إلكتروني','ابتزاز إلكتروني','تسريب بيانات','اختراق موقع','برمجية خبيثة','مشكلة أمنية','أخرى') then raise exception 'تصنيف القضية غير صالح'; end if;
 if _severity not in ('منخفضة','متوسطة','عالية','حرجة') then raise exception 'درجة الخطورة غير صالحة'; end if;
 if _service_tier not in ('free','priority') then raise exception 'نوع الخدمة غير صالح'; end if;
 if _service_tier='priority' then v_price:=500;end if;
 if v_price>0 then
  insert into public.store_wallets(user_id) values(v_user) on conflict(user_id) do nothing;
  select balance into v_balance from public.store_wallets where user_id=v_user for update;
  if v_balance<v_price then raise exception 'رصيدك غير كافٍ لخدمة الأولوية (500 نقطة)';end if;
  update public.store_wallets set balance=balance-v_price,updated_at=now() where user_id=v_user;
  insert into public.store_point_ledger(user_id,delta,reason) values(v_user,-v_price,'طلب أولوية لمراجعة قضية إلكترونية');
 end if;
 insert into public.community_cases(author_id,title,category,severity,details,impact,evidence_text,service_tier) values(v_user,btrim(_title),_category,_severity,btrim(_details),coalesce(_impact,''),coalesce(_evidence_text,''),_service_tier) returning id into v_id;
 return v_id;
end;$$;
revoke all on function private.submit_community_case(text,text,text,text,text,text,text) from public,anon;
grant execute on function private.submit_community_case(text,text,text,text,text,text,text) to authenticated;
create or replace function public.submit_community_case(_title text,_category text,_severity text,_details text,_impact text default '',_evidence_text text default '',_service_tier text default 'free') returns uuid language sql security invoker set search_path='' as $$ select private.submit_community_case(_title,_category,_severity,_details,_impact,_evidence_text,_service_tier);$$;
revoke all on function public.submit_community_case(text,text,text,text,text,text,text) from public,anon;
grant execute on function public.submit_community_case(text,text,text,text,text,text,text) to authenticated;
create or replace function private.review_community_case(_case_id uuid,_decision text,_admin_note text default '') returns void language plpgsql security definer set search_path='' as $$
declare v_user uuid:=(select auth.uid());
begin
 if v_user is null or not public.has_role(v_user,'admin'::public.app_role) then raise exception 'غير مصرح: هذه الميزة للإدارة فقط';end if;
 if _decision not in ('approved','rejected','in_progress','resolved') then raise exception 'قرار غير صالح';end if;
 update public.community_cases set status=_decision,admin_note=left(coalesce(_admin_note,''),3000),reviewed_by=v_user,reviewed_at=now(),updated_at=now() where id=_case_id;
 if not found then raise exception 'القضية غير موجودة';end if;
end;$$;
revoke all on function private.review_community_case(uuid,text,text) from public,anon;
grant execute on function private.review_community_case(uuid,text,text) to authenticated;
create or replace function public.review_community_case(_case_id uuid,_decision text,_admin_note text default '') returns void language sql security invoker set search_path='' as $$ select private.review_community_case(_case_id,_decision,_admin_note);$$;
revoke all on function public.review_community_case(uuid,text,text) from public,anon;
grant execute on function public.review_community_case(uuid,text,text) to authenticated;
