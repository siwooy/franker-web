-- Who can take somebody off a roster.
--
-- 0004 settled for "a member can remove another member, because that is how
-- the roster is maintained", with one carve-out protecting the creator. That
-- is the whole of the protection: in a club of twenty, any one of the twenty
-- can remove the other nineteen and nobody had to agree.
--
-- Removing is an administrator's job now. The column already exists — 0002 gave
-- club_members a `club_role` of 'member' or 'advisor' — so this widens that
-- check to include 'admin', makes every club's creator one, and rewrites the
-- delete policy around it:
--
--     leave            anybody, always, for their own row
--     remove somebody  an admin of that club
--     remove an admin  an admin, and never the last one left
--
-- The last rule is enforced by a trigger rather than a policy because a policy
-- cannot see what the table will look like afterwards. Without it a club can
-- be left with nobody able to administer it, which is not recoverable from
-- inside the app.

begin;

alter table public.club_members
  drop constraint if exists club_members_club_role_check;

alter table public.club_members
  add constraint club_members_club_role_check
  check (club_role in ('member', 'advisor', 'admin'));

-- Every club that has a creator gets one, including the ones already here.
update public.club_members m
   set club_role = 'admin'
  from public.clubs c
 where c.id = m.club_id
   and c.created_by = m.profile_id
   and m.club_role <> 'admin';

-- A club whose creator is gone — created_by is nullable on purpose — would
-- otherwise have no administrator at all. The oldest member takes it.
update public.club_members m
   set club_role = 'admin'
 where m.ctid in (
   select min(x.ctid)
     from public.club_members x
    where not exists (
      select 1 from public.club_members a
       where a.club_id = x.club_id and a.club_role = 'admin'
    )
    group by x.club_id
 );

-- Whoever makes a club administers it. 0002's trigger writes the creator's row
-- before this could matter, so it is replaced rather than added to.
create or replace function public.club_creator_joins()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.created_by is not null then
    insert into public.club_members (club_id, profile_id, club_role)
    values (new.id, new.created_by, 'admin')
    on conflict (club_id, profile_id) do update set club_role = 'admin';
  end if;
  return new;
end;
$$;

create or replace function public.is_club_admin(target_club uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.club_members m
    where m.club_id = target_club
      and m.profile_id = auth.uid()
      and m.club_role = 'admin'
  );
$$;

revoke all on function public.is_club_admin(uuid) from public;
grant execute on function public.is_club_admin(uuid) to authenticated;

drop policy if exists club_members_delete on public.club_members;
create policy club_members_delete on public.club_members for delete to authenticated
  using (profile_id = auth.uid() or public.is_club_admin(club_id));

-- Changing a role: an admin's to give. Nobody may promote themselves, which is
-- what stops a member from becoming an admin and then clearing the roster.
drop policy if exists club_members_update on public.club_members;
create policy club_members_update on public.club_members for update to authenticated
  using (public.is_club_admin(club_id))
  with check (public.is_club_admin(club_id));

-- The last administrator cannot be removed or demoted, by themselves or by
-- anybody else. A club with no admin has no way back.
create or replace function public.keep_an_admin()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  club uuid := coalesce(old.club_id, new.club_id);
  leaving boolean := (tg_op = 'DELETE' and old.club_role = 'admin')
    or (tg_op = 'UPDATE' and old.club_role = 'admin' and new.club_role <> 'admin');
begin
  if leaving and (
    select count(*) from public.club_members m
     where m.club_id = club and m.club_role = 'admin'
  ) <= 1 then
    raise exception 'a club needs an administrator — make somebody else one first';
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists keep_an_admin on public.club_members;
create trigger keep_an_admin
  before delete or update on public.club_members
  for each row execute function public.keep_an_admin();

commit;
