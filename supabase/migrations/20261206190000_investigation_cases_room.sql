-- ZERO DAY: paid digital investigation cases use the existing points wallet
create table if not exists public.case_unlocks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  case_slug text not null,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, case_slug)
);

alter table public.case_unlocks enable row level security;
drop policy if exists "Members read own case unlocks" on public.case_unlocks;
create policy "Members read own case unlocks" on public.case_unlocks
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function private.unlock_investigation_case(_case_slug text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_user uuid := (select auth.uid());
  v_price integer;
  v_balance integer;
begin
  if v_user is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;
  v_price := case _case_slug
    when 'data-leak' then 1200
    when 'ransomware-incident' then 1500
    when 'session-hijack' then 1000
    when 'server-intrusion' then 1300
    when 'fake-store-fraud' then 900
    when 'malicious-file' then 1100
    else null
  end;
  if v_price is null then raise exception 'هذه القضية غير متاحة للشراء'; end if;

  if exists(select 1 from public.case_unlocks where user_id=v_user and case_slug=_case_slug) then
    return jsonb_build_object('ok',true,'already_unlocked',true);
  end if;

  insert into public.store_wallets(user_id) values(v_user) on conflict(user_id) do nothing;
  select balance into v_balance from public.store_wallets where user_id=v_user for update;
  if v_balance < v_price then
    raise exception 'رصيدك غير كافٍ. تحتاج % نقطة، ورصيدك % نقطة',v_price,v_balance;
  end if;

  update public.store_wallets set balance=balance-v_price,updated_at=now() where user_id=v_user;
  insert into public.store_point_ledger(user_id,delta,reason)
    values(v_user,-v_price,'فتح قضية تحقيق: '||_case_slug);
  insert into public.case_unlocks(user_id,case_slug) values(v_user,_case_slug);
  return jsonb_build_object('ok',true,'price',v_price,'balance',v_balance-v_price);
end;
$$;

create or replace function public.unlock_investigation_case(_case_slug text)
returns jsonb language sql security invoker set search_path=''
as $$ select private.unlock_investigation_case(_case_slug); $$;

revoke all on function private.unlock_investigation_case(text) from public,anon;
grant execute on function private.unlock_investigation_case(text) to authenticated;
revoke all on function public.unlock_investigation_case(text) from public,anon;
grant execute on function public.unlock_investigation_case(text) to authenticated;
