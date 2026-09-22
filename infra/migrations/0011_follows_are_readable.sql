-- Who follows whom, readable.
--
-- 0002 wrote "follows are yours alone" and meant it: both follow tables carry
-- a single `for all` policy keyed on the owner, so the only rows anybody could
-- read were their own. That was fine while a follow was a private filter on
-- your feed. It is not fine now that a profile shows who follows it, and it
-- was quietly wrong even before: the notifications screen asks for rows where
-- `followee_id` is you, which the owner policy has always refused, so "somebody
-- followed you" could never have appeared on a server.
--
-- Reading opens; writing does not move. The `_own` policies stay exactly as
-- they are and still decide every insert, update and delete, so a follow is
-- still only ever created or removed by the person doing the following.
--
-- This does make the follow graph public, in the same sense and to the same
-- audience as everything else 0007 opened: anyone with the address, signed in
-- or not. That is the shape of the product — a school's clubs and who is in
-- them are already visible — and the privacy page says so.

begin;

grant select on public.profile_follows to anon;
grant select on public.club_follows to anon;

drop policy if exists profile_follows_read on public.profile_follows;
create policy profile_follows_read on public.profile_follows
  for select to authenticated, anon using (true);

drop policy if exists club_follows_read on public.club_follows;
create policy club_follows_read on public.club_follows
  for select to authenticated, anon using (true);

commit;
