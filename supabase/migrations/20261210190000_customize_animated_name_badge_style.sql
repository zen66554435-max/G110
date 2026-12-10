-- Persist each member's animated name badge color, glow and size.
alter table public.member_cosmetics
  add column if not exists equipped_name_badge_color text not null default '#20BFFF',
  add column if not exists equipped_name_badge_glow text not null default '#20BFFF',
  add column if not exists equipped_name_badge_size integer not null default 30;

alter table public.member_cosmetics
  drop constraint if exists member_cosmetics_name_badge_size_check;
alter table public.member_cosmetics
  add constraint member_cosmetics_name_badge_size_check
  check (equipped_name_badge_size between 20 and 64);

create or replace function public.set_name_badge_style(_color text, _glow text, _size integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user uuid := (select auth.uid());
begin
  if v_user is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;
  if _color !~ '^#[0-9A-Fa-f]{6}$' or _glow !~ '^#[0-9A-Fa-f]{6}$' then
    raise exception 'لون الشعار أو التوهج غير صالح';
  end if;
  if _size is null or _size < 20 or _size > 64 then
    raise exception 'حجم الشعار يجب أن يكون بين 20 و64';
  end if;
  insert into public.member_cosmetics(user_id) values(v_user) on conflict(user_id) do nothing;
  update public.member_cosmetics
  set equipped_name_badge_color=_color,equipped_name_badge_glow=_glow,equipped_name_badge_size=_size,updated_at=now()
  where user_id=v_user;
  return jsonb_build_object('ok',true,'color',_color,'glow',_glow,'size',_size);
end;
$$;
revoke all on function public.set_name_badge_style(text,text,integer) from public, anon;
grant execute on function public.set_name_badge_style(text,text,integer) to authenticated;
