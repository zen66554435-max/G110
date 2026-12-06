-- Publish community cases immediately; charge for completed work only.
alter table public.community_cases alter column status set default 'approved';
update public.community_cases set status='approved',updated_at=now() where status='pending';

drop policy if exists "Members see approved cases and own submissions" on public.community_cases;
create policy "Members see published cases and own submissions"
on public.community_cases for select to authenticated
using(status in ('approved','in_progress','resolved') or author_id=(select auth.uid()) or public.has_role((select auth.uid()),'admin'::public.app_role));

drop policy if exists "Members submit own cases" on public.community_cases;
create policy "Members submit own cases"
on public.community_cases for insert to authenticated
with check(author_id=(select auth.uid()) and status='approved' and reviewed_by is null and reviewed_at is null and service_tier='free');

create or replace function private.submit_community_case(_title text,_category text,_severity text,_details text,_impact text default '',_evidence_text text default '',_service_tier text default 'free')
returns uuid language plpgsql security definer set search_path='' as $$
declare v_user uuid:=(select auth.uid());v_id uuid;
begin
 if v_user is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;
 if char_length(btrim(coalesce(_title,''))) not between 8 and 140 then raise exception 'عنوان القضية يجب أن يكون بين 8 و140 حرفاً'; end if;
 if char_length(btrim(coalesce(_details,''))) not between 30 and 10000 then raise exception 'اكتب تفاصيل القضية (30 حرفاً على الأقل)'; end if;
 if _category not in ('اختراق حساب','احتيال إلكتروني','ابتزاز إلكتروني','تسريب بيانات','اختراق موقع','برمجية خبيثة','مشكلة أمنية','أخرى') then raise exception 'تصنيف القضية غير صالح'; end if;
 if _severity not in ('منخفضة','متوسطة','عالية','حرجة') then raise exception 'درجة الخطورة غير صالحة'; end if;
 if _service_tier not in ('free','priority') then raise exception 'نوع الخدمة غير صالح'; end if;
 insert into public.community_cases(author_id,title,category,severity,details,impact,evidence_text,service_tier,status)
 values(v_user,btrim(_title),_category,_severity,btrim(_details),coalesce(_impact,''),coalesce(_evidence_text,''),'free','approved') returning id into v_id;
 return v_id;
end;$$;
revoke all on function private.submit_community_case(text,text,text,text,text,text,text) from public,anon;
grant execute on function private.submit_community_case(text,text,text,text,text,text,text) to authenticated;

drop policy if exists "Case owner opens priority request" on public.case_priority_payment_requests;
drop policy if exists "Admins create completed case fee" on public.case_priority_payment_requests;
create policy "Admins create completed case fee"
on public.case_priority_payment_requests for insert to authenticated
with check(
 public.has_role((select auth.uid()),'admin'::public.app_role)
 and exists(select 1 from public.community_cases c where c.id=case_id and c.author_id=case_priority_payment_requests.author_id and c.status='resolved')
 and agreed_amount_usd is not null and agreed_amount_usd>0
 and payment_status='awaiting_payment'
 and admin_verified_by is null and admin_verified_at is null
);
