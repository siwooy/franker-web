-- 0019: an email address is not proof of who somebody is.
--
-- Email confirmation is off, so anybody can sign up with any address. 0006
-- trusted the address in two places, and either one handed a club invitation
-- to whoever typed it in first:
--
--   1  handle_new_user bound waiting email invitations to a new account with
--      the same address
--   2  invite_to_club turned an invited address into the account already
--      using it, so signing up *before* the invitation worked as well
--
-- Both are gone. Inviting by @username is untouched, and so is signing up.
-- Email invitations already waiting stay as they are: the club can see them
-- and revoke them, and nobody can claim them.
--
-- To bring email invitations back: set up smtp, turn on "confirm email", and
-- bind them only once the address has really been confirmed. Not on
-- email_confirmed_at alone: supabase fills that in by itself while
-- confirmation is off.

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

  return new;
end;
$$;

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

  -- Nobody's address is verified, so an address cannot say which account is
  -- theirs. Refuse out loud rather than leave an invitation nobody can accept.
  if email_norm is not null then
    raise exception 'email invites are off for now, invite them by @username instead'
      using errcode = 'check_violation';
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

-- ------------------------------------------------------------------ check --
-- select proname, prosrc ilike '%invited_email      = null%' as claims,
--        prosrc ilike '%auth.users%' as looks_up_email
--   from pg_proc where proname in ('handle_new_user', 'invite_to_club');
--   both columns false for both rows
