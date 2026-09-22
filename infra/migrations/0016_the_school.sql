-- One club everybody is already in.
--
-- Posting needs a club, and joining a club needs an invitation or somebody to
-- say yes. So a new account arrives with nothing to post to and has to ask
-- before it can say anything — which is the right rule for a club and the
-- wrong first five minutes.
--
-- This is the club that answers that: everyone is in it from the moment they
-- sign up, nobody administers it, and nobody can edit or delete it. It is a
-- place to post, and deliberately not a place with a door or an owner.
--
--     general = true    at most one, ever
--     no admin          so the roster UI offers nothing, and 0012's rules on
--                       removing people have nobody to name
--     no edit           enforced here, not only in the client
--
-- Leaving is still allowed. Somebody who wants out should be able to get out,
-- and a new account joining is what the trigger below is for — not a rule that
-- nobody may ever go.

begin;

alter table public.clubs add column if not exists general boolean not null default false;

create unique index if not exists clubs_one_general on public.clubs (general) where general;

-- The club itself, if it is not here yet. created_by stays null on purpose:
-- nobody made it, so 0012's "the creator administers" has nothing to say, and
-- it ends up with no administrator, which is the point.
insert into public.clubs (name, handle, where_when, general)
select 'the school', 'school', 'everyone, always', true
 where not exists (select 1 from public.clubs where general);

-- Everybody already here.
insert into public.club_members (club_id, profile_id, club_role)
select c.id, p.id, 'member'
  from public.clubs c cross join public.profiles p
 where c.general
on conflict (club_id, profile_id) do nothing;

-- 0012 gave every club with no administrator its oldest member as one. That
-- was the right repair for an ordinary club and is wrong for this one, so any
-- admin it picked up is demoted back.
update public.club_members m
   set club_role = 'member'
  from public.clubs c
 where c.id = m.club_id and c.general and m.club_role = 'admin';

-- And everybody from now on.
create or replace function public.join_the_school()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.club_members (club_id, profile_id, club_role)
  select c.id, new.id, 'member' from public.clubs c where c.general
  on conflict (club_id, profile_id) do nothing;
  return new;
end;
$$;

drop trigger if exists join_the_school on public.profiles;
create trigger join_the_school
  after insert on public.profiles
  for each row execute function public.join_the_school();

-- Not editable and not deletable, by anybody. While rewriting these: 0002 let
-- any *member* edit a club, which is the same gap 0012 closed for the roster,
-- so editing moves to administrators here as well. The policies are rewritten
-- rather than added to, because a permissive policy alongside them would only
-- widen what they allow.
drop policy if exists clubs_update on public.clubs;
create policy clubs_update on public.clubs for update to authenticated
  using (public.is_club_admin(id) and not general)
  with check (public.is_club_admin(id) and not general);

drop policy if exists clubs_delete on public.clubs;
create policy clubs_delete on public.clubs for delete to authenticated
  using (created_by = auth.uid() and not general);

-- Nor may anybody be thrown out of it: there is no administrator to do it, and
-- this makes that explicit rather than incidental.
create or replace function public.the_school_keeps_everyone()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if exists (select 1 from public.clubs c where c.id = old.club_id and c.general)
     and old.profile_id <> auth.uid() then
    raise exception 'nobody is removed from the school';
  end if;
  return old;
end;
$$;

drop trigger if exists the_school_keeps_everyone on public.club_members;
create trigger the_school_keeps_everyone
  before delete on public.club_members
  for each row execute function public.the_school_keeps_everyone();

commit;
