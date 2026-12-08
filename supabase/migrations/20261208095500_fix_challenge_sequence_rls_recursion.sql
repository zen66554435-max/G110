create or replace function private.challenge_sequence_unlocked(_sequence_no integer)
returns boolean language sql stable security definer set search_path=''
as $$
  select not exists (
    select 1 from public.challenges prior
    where prior.status='published' and prior.sequence_no < _sequence_no
      and not exists (
        select 1 from public.challenge_submissions s
        where s.challenge_id=prior.id and s.user_id=(select auth.uid()) and s.is_correct=true
      )
  );
$$;
revoke all on function private.challenge_sequence_unlocked(integer) from public,anon;
grant usage on schema private to authenticated;
grant execute on function private.challenge_sequence_unlocked(integer) to authenticated;
drop policy if exists "published challenges visible in member sequence" on public.challenges;
create policy "published challenges visible in member sequence"
on public.challenges for select to authenticated
using (
  public.has_role((select auth.uid()), 'admin'::public.app_role)
  or (status='published' and private.challenge_sequence_unlocked(sequence_no))
);
