-- ZERO DAY: private admin-only case priority payment agreement (no points deducted).
create table if not exists public.case_priority_payment_requests (
 id uuid primary key default gen_random_uuid(),
 case_id uuid not null unique references public.community_cases(id) on delete cascade,
 author_id uuid not null references public.profiles(id) on delete cascade,
 member_message text not null default '' check(char_length(member_message)<=3000),
 admin_reply text not null default '' check(char_length(admin_reply)<=3000),
 agreed_amount_usd numeric(10,2) check(agreed_amount_usd is null or agreed_amount_usd>0),
 payment_status text not null default 'discussion' check(payment_status in ('discussion','awaiting_payment','payment_confirmed','cancelled')),
 admin_verified_by uuid references public.profiles(id),
 admin_verified_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.case_priority_payment_requests enable row level security;
drop policy if exists "Case priority request owner and admin read" on public.case_priority_payment_requests;
create policy "Case priority request owner and admin read" on public.case_priority_payment_requests for select to authenticated using(author_id=(select auth.uid()) or public.has_role((select auth.uid()),'admin'::public.app_role));
drop policy if exists "Case owner opens priority request" on public.case_priority_payment_requests;
create policy "Case owner opens priority request" on public.case_priority_payment_requests for insert to authenticated with check(author_id=(select auth.uid()) and member_message is not null and admin_reply='' and agreed_amount_usd is null and payment_status='discussion' and admin_verified_by is null and admin_verified_at is null and exists(select 1 from public.community_cases c where c.id=case_id and c.author_id=(select auth.uid()) and c.service_tier='priority'));
drop policy if exists "Admins manage priority payment requests" on public.case_priority_payment_requests;
create policy "Admins manage priority payment requests" on public.case_priority_payment_requests for update to authenticated using(public.has_role((select auth.uid()),'admin'::public.app_role)) with check(public.has_role((select auth.uid()),'admin'::public.app_role));
grant select,insert,update on public.case_priority_payment_requests to authenticated;
create or replace function private.submit_community_case(_title text,_category text,_severity text,_details text,_impact text default '',_evidence_text text default '',_service_tier text default 'free') returns uuid language plpgsql security definer set search_path='' as $$
declare v_user uuid:=(select auth.uid());v_id uuid;
begin
 if v_user is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;
 if char_length(btrim(coalesce(_title,''))) not between 8 and 140 then raise exception 'عنوان القضية يجب أن يكون بين 8 و140 حرفاً'; end if;
 if char_length(btrim(coalesce(_details,''))) not between 30 and 10000 then raise exception 'اكتب تفاصيل القضية (30 حرفاً على الأقل)'; end if;
 if _category not in ('اختراق حساب','احتيال إلكتروني','ابتزاز إلكتروني','تسريب بيانات','اختراق موقع','برمجية خبيثة','مشكلة أمنية','أخرى') then raise exception 'تصنيف القضية غير صالح'; end if;
 if _severity not in ('منخفضة','متوسطة','عالية','حرجة') then raise exception 'درجة الخطورة غير صالحة'; end if;
 if _service_tier not in ('free','priority') then raise exception 'نوع الخدمة غير صالح'; end if;
 insert into public.community_cases(author_id,title,category,severity,details,impact,evidence_text,service_tier)
 values(v_user,btrim(_title),_category,_severity,btrim(_details),coalesce(_impact,''),coalesce(_evidence_text,''),_service_tier) returning id into v_id;
 return v_id;
end;$$;
revoke all on function private.submit_community_case(text,text,text,text,text,text,text) from public,anon;
grant execute on function private.submit_community_case(text,text,text,text,text,text,text) to authenticated;
