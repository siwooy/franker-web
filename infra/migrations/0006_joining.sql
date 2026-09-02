-- How you get into a club.
--
-- franker is an open community: anyone can sign up, and reading is school-wide.
-- Clubs are the thing with a door on it, and there are three ways through it:
--
--   1  a member invites you by @username
--   2  a member invites an email address, which the invitation waits at until
--      somebody signs up with it
--   3  you ask, and a member says yes
--
-- All three end in the same place — a row in club_members — and none of them
-- let the client write that row. 0004 removed "you may add yourself" because
-- club membership is the only gate on club writes, so it was a takeover
-- primitive; the same reasoning applies to "a member may add anyone", which is
-- what 0004 left behind. This migration drops the last insert policy on
-- club_members entirely. Every join now runs through a security definer
-- function that checks the one thing that makes it legitimate: an invitation
-- addressed to you, or a request approved by somebody already inside.
--
-- Consent is the invariant. Nobody joins a club without having either asked to
-- or agreed to, and nobody is added by somebody who was not already a member.

-- ---------------------------------------------------------------- invites --

create table if not exists public.club_invites (
  id                 uuid primary key default gen_random_uuid(),
  club_id            uuid not null references public.clubs (id) on delete cascade,
  -- exactly one of these. A profile invite is addressed to an account that
  -- exists; an email invite is addressed to one that might not yet.
  invited_profile_id uuid references public.profiles (id) on delete cascade,
  invited_email      text check (invited_email is null or invited_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  invited_by         uuid references public.profiles (id) on delete set null,
  state              text not null default 'pending'
                       check (state in ('pending', 'accepted', 'declined', 'revoked')),
  created_at         timestamptz not null default now(),
  responded_at       timestamptz,
  constraint club_invites_one_target check (num_nonnulls(invited_profile_id, invited_email) = 1)
);

comment on table public.club_invites is
  'an invitation into a club, addressed to an account or to an email that has not signed up yet';

-- One live invitation per person per club. Answered ones stay as history, which
-- is why both indexes are partial.
create unique index if not exists club_invites_pending_profile
  on public.club_invites (club_id, invited_profile_id)
  where state = 'pending' and invited_profile_id is not null;

create unique index if not exists club_invites_pending_email
  on public.club_invites (club_id, invited_email)
  where state = 'pending' and invited_email is not null;

create index if not exists club_invites_for_me
  on public.club_invites (invited_profile_id, state);

create index if not exists club_invites_waiting_on_email
  on public.club_invites (invited_email)
  where state = 'pending' and invited_profile_id is null;

-- --------------------------------------------------------------- requests --

create table if not exists public.club_join_requests (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  note       text not null default '' check (length(note) <= 280),
  state      text not null default 'pending'
               check (state in ('pending', 'approved', 'declined', 'withdrawn')),
  created_at timestamptz not null default now(),
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz
);

comment on table public.club_join_requests is
  'somebody asking to join a club; a member approves or declines it';

create unique index if not exists club_join_requests_pending
  on public.club_join_requests (club_id, profile_id)
  where state = 'pending';

create index if not exists club_join_requests_club
  on public.club_join_requests (club_id, state);

-- ------------------------------------------------------------ the doorway --

-- Every one of these is definer, because the whole point is that the caller
-- cannot write club_members and these can. Each checks its own precondition
-- first and raises rather than returning quietly, so the client can put the
-- reason in a toast.

-- A member invites somebody. Either an account (by id, the client resolves the
-- @username) or an email address that may not have one yet.
-- new_id lets the client name the row, the way it names posts: the id an
-- invitation is born with is the id it keeps, so the screen can act on it
-- before the read that confirms it has come back.
create or replace function public.invite_to_club(
  target_club    uuid,
  target_profile uuid default null,
  target_email   text default null,
  new_id         uuid default null
)
returns public.club_invites
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  email_norm text := lower(nullif(trim(target_email), ''));
  result     public.club_invites;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = 'insufficient_privilege';
  end if;
  if not public.is_club_member(target_club) then
    raise exception 'only a member of this club can invite people'
      using errcode = 'insufficient_privilege';
  end if;
  if num_nonnulls(target_profile, email_norm) <> 1 then
    raise exception 'invite either an account or an email address, not both'
      using errcode = 'check_violation';
  end if;

  -- An email that already belongs to an account becomes an invitation to that
  -- account, so the same person cannot hold two invitations to one club.
  if email_norm is not null then
    select u.id into target_profile
      from auth.users u
     where lower(u.email) = email_norm
     limit 1;
    if target_profile is not null then
      email_norm := null;
    end if;
  end if;

  if target_profile is not null and exists (
    select 1 from public.club_members m
     where m.club_id = target_club and m.profile_id = target_profile
  ) then
    raise exception 'they are already in this club' using errcode = 'unique_violation';
  end if;

  insert into public.club_invites (id, club_id, invited_profile_id, invited_email, invited_by)
  values (coalesce(new_id, gen_random_uuid()), target_club, target_profile, email_norm, auth.uid())
  on conflict do nothing
  returning * into result;

  -- The partial unique index caught a live invitation. Hand back the one that
  -- is already open rather than failing: inviting twice is not an error, it is
  -- somebody being helpful.
  if result.id is null then
    select * into result
      from public.club_invites i
     where i.club_id = target_club
       and i.state = 'pending'
       and (
         (target_profile is not null and i.invited_profile_id = target_profile)
         or (email_norm is not null and i.invited_email = email_norm)
       )
     limit 1;
  end if;

  return result;
end;
$$;

-- The invitee says yes. Only they can, and only to an invitation addressed to
-- them — an email invitation is not accepted until signup has bound it to an
-- account, which handle_new_user does.
create or replace function public.accept_club_invite(invite_id uuid)
returns public.club_members
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  inv    public.club_invites;
  result public.club_members;
begin
  select * into inv from public.club_invites where id = invite_id;
  if inv.id is null or inv.invited_profile_id is distinct from auth.uid() then
    raise exception 'that invitation is not yours' using errcode = 'insufficient_privilege';
  end if;
  if inv.state <> 'pending' then
    raise exception 'that invitation was already answered' using errcode = 'check_violation';
  end if;

  insert into public.club_members (club_id, profile_id, added_by)
  values (inv.club_id, auth.uid(), inv.invited_by)
  on conflict (club_id, profile_id) do update set club_id = excluded.club_id
  returning * into result;

  -- The club's room, if it has one. This has to happen here: thread_participants
  -- only lets somebody already in the thread add to it, so a brand new member
  -- cannot put themselves in the room they just earned.
  insert into public.thread_participants (thread_id, profile_id)
  select t.id, auth.uid()
    from public.threads t
   where t.kind = 'room' and t.club_id = inv.club_id
  on conflict do nothing;

  update public.club_invites
     set state = 'accepted', responded_at = now()
   where id = invite_id;

  return result;
end;
$$;

-- The invitee says no. The invitation stays as a declined row so the club can
-- see it was answered and does not send it again.
create or replace function public.decline_club_invite(invite_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.club_invites
     set state = 'declined', responded_at = now()
   where id = invite_id
     and invited_profile_id = auth.uid()
     and state = 'pending';
  if not found then
    raise exception 'that invitation is not yours to decline'
      using errcode = 'insufficient_privilege';
  end if;
end;
$$;

-- The club takes it back. Any member can, including for an email invitation
-- nobody has claimed.
create or replace function public.revoke_club_invite(invite_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  inv public.club_invites;
begin
  select * into inv from public.club_invites where id = invite_id;
  if inv.id is null or not public.is_club_member(inv.club_id) then
    raise exception 'only a member of this club can withdraw its invitations'
      using errcode = 'insufficient_privilege';
  end if;
  update public.club_invites
     set state = 'revoked', responded_at = now()
   where id = invite_id and state = 'pending';
end;
$$;

-- Anybody signed in may ask. Asking is not joining, so this needs no
-- membership check — only that you are not already in and not already asking.
create or replace function public.request_to_join(
  target_club uuid,
  note        text default '',
  new_id      uuid default null
)
returns public.club_join_requests
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  result public.club_join_requests;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.clubs c where c.id = target_club) then
    raise exception 'no such club' using errcode = 'foreign_key_violation';
  end if;
  if exists (
    select 1 from public.club_members m
     where m.club_id = target_club and m.profile_id = auth.uid()
  ) then
    raise exception 'you are already in this club' using errcode = 'unique_violation';
  end if;

  -- An open invitation makes the request redundant; accept it instead.
  if exists (
    select 1 from public.club_invites i
     where i.club_id = target_club
       and i.invited_profile_id = auth.uid()
       and i.state = 'pending'
  ) then
    raise exception 'you have already been invited to this club'
      using errcode = 'unique_violation';
  end if;

  insert into public.club_join_requests (id, club_id, profile_id, note)
  values (coalesce(new_id, gen_random_uuid()), target_club, auth.uid(), coalesce(trim(note), ''))
  on conflict do nothing
  returning * into result;

  if result.id is null then
    select * into result
      from public.club_join_requests r
     where r.club_id = target_club and r.profile_id = auth.uid() and r.state = 'pending';
  end if;

  return result;
end;
$$;

-- A member says yes. This is the only path by which somebody joins a club they
-- were not invited to, and it still takes two people.
create or replace function public.approve_join_request(request_id uuid)
returns public.club_members
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  req    public.club_join_requests;
  result public.club_members;
begin
  select * into req from public.club_join_requests where id = request_id;
  if req.id is null or not public.is_club_member(req.club_id) then
    raise exception 'only a member of this club can answer its requests'
      using errcode = 'insufficient_privilege';
  end if;
  if req.state <> 'pending' then
    raise exception 'that request was already answered' using errcode = 'check_violation';
  end if;

  insert into public.club_members (club_id, profile_id, added_by)
  values (req.club_id, req.profile_id, auth.uid())
  on conflict (club_id, profile_id) do update set club_id = excluded.club_id
  returning * into result;

  insert into public.thread_participants (thread_id, profile_id)
  select t.id, req.profile_id
    from public.threads t
   where t.kind = 'room' and t.club_id = req.club_id
  on conflict do nothing;

  update public.club_join_requests
     set state = 'approved', decided_by = auth.uid(), decided_at = now()
   where id = request_id;

  return result;
end;
$$;

create or replace function public.decline_join_request(request_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  req public.club_join_requests;
begin
  select * into req from public.club_join_requests where id = request_id;
  if req.id is null then
    raise exception 'no such request' using errcode = 'no_data_found';
  end if;

  -- Either a member declining it, or the person who asked withdrawing it.
  if public.is_club_member(req.club_id) then
    update public.club_join_requests
       set state = 'declined', decided_by = auth.uid(), decided_at = now()
     where id = request_id and state = 'pending';
  elsif req.profile_id = auth.uid() then
    update public.club_join_requests
       set state = 'withdrawn', decided_at = now()
     where id = request_id and state = 'pending';
  else
    raise exception 'that request is not yours to answer'
      using errcode = 'insufficient_privilege';
  end if;
end;
$$;

-- ----------------------------------------------------- email invites, later --

-- Signing up with an address somebody invited binds those invitations to the
-- new account. It does not join the clubs: the invitation becomes a normal
-- pending one, addressed to them, which they see and answer. Consent survives
-- the fact that the invitation was written before the account existed.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  requested text := lower(nullif(trim(new.raw_user_meta_data ->> 'username'), ''));
  display   text := nullif(trim(new.raw_user_meta_data ->> 'name'), '');
begin
  if requested is null then
    raise exception 'a username is required to sign up'
      using errcode = 'check_violation';
  end if;

  if requested !~ '^[a-z0-9_]{3,20}$' then
    raise exception 'username must be 3-20 characters of a-z, 0-9 or _'
      using errcode = 'check_violation';
  end if;

  begin
    insert into public.profiles (id, username, name)
    values (new.id, requested, coalesce(display, requested));
  exception
    when unique_violation then
      -- Two people can race between the availability check and here.
      raise exception 'that username is already taken'
        using errcode = 'unique_violation';
  end;

  -- Claim anything addressed to this email. Only one per club can survive the
  -- partial unique index, so drop any that would collide with an invitation
  -- this account already holds.
  if new.email is not null then
    delete from public.club_invites i
     where i.state = 'pending'
       and i.invited_profile_id is null
       and lower(i.invited_email) = lower(new.email)
       and exists (
         select 1 from public.club_invites j
          where j.club_id = i.club_id
            and j.invited_profile_id = new.id
            and j.state = 'pending'
       );

    update public.club_invites
       set invited_profile_id = new.id,
           invited_email      = null
     where state = 'pending'
       and invited_profile_id is null
       and lower(invited_email) = lower(new.email);
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------- policies --

alter table public.club_invites enable row level security;
alter table public.club_join_requests enable row level security;

-- Read only. Nothing here is written by the client — every state change is one
-- of the functions above, and each of them checks who is asking.
grant select on public.club_invites to authenticated;
grant select on public.club_join_requests to authenticated;
grant all on public.club_invites to service_role;
grant all on public.club_join_requests to service_role;

-- Your own invitations, and — if you are in the club — the ones it has sent.
-- Email invitations are visible to members only: an address is the one piece
-- of personal data on this site that school-wide reading must not cover.
drop policy if exists club_invites_read on public.club_invites;
create policy club_invites_read on public.club_invites
  for select to authenticated
  using (invited_profile_id = auth.uid() or public.is_club_member(club_id));

-- Your own requests, and the ones waiting on a club you are in.
drop policy if exists club_join_requests_read on public.club_join_requests;
create policy club_join_requests_read on public.club_join_requests
  for select to authenticated
  using (profile_id = auth.uid() or public.is_club_member(club_id));

-- The last direct write to the roster goes away. A member adding somebody is
-- now `invite_to_club`, and the person joining is `accept_club_invite` — which
-- is the difference between a roster and a list of people who were volunteered.
-- The creator's own row still arrives through clubs_creator_joins, which is
-- definer and unaffected.
drop policy if exists club_members_insert on public.club_members;

revoke insert on public.club_members from authenticated;

revoke all on function public.invite_to_club(uuid, uuid, text, uuid) from public;
revoke all on function public.accept_club_invite(uuid) from public;
revoke all on function public.decline_club_invite(uuid) from public;
revoke all on function public.revoke_club_invite(uuid) from public;
revoke all on function public.request_to_join(uuid, text, uuid) from public;
revoke all on function public.approve_join_request(uuid) from public;
revoke all on function public.decline_join_request(uuid) from public;

grant execute on function public.invite_to_club(uuid, uuid, text, uuid) to authenticated;
grant execute on function public.accept_club_invite(uuid) to authenticated;
grant execute on function public.decline_club_invite(uuid) to authenticated;
grant execute on function public.revoke_club_invite(uuid) to authenticated;
grant execute on function public.request_to_join(uuid, text, uuid) to authenticated;
grant execute on function public.approve_join_request(uuid) to authenticated;
grant execute on function public.decline_join_request(uuid) to authenticated;

-- ---------------------------------------------------------------- realtime --

do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['club_invites', 'club_join_requests']
    loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
      ) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;
