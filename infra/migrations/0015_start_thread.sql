-- Starting a conversation, in one go.
--
-- The client made a thread and then added the people to it, two round trips.
-- If the second failed the first stayed, and a thread with no participants is
-- invisible to everybody — `in_thread(id)` is false for the whole world. So
-- every failure left a ghost that nothing could see and nothing could clean up.
--
-- For a club room that is not merely untidy, it is fatal: there is a unique
-- index on one room per club, so the ghost permanently blocks the real one.
-- The client cannot see the ghost, decides there is no room, tries to make one
-- and collides with it:
--
--     duplicate key value violates unique constraint "threads_one_room_per_club"
--
-- which is what "messages doesn't work at all" was. Fifteen ghosts had piled up.
--
-- The fix is to stop doing it in two steps. start_thread() creates the thread
-- and everybody in it inside one transaction, so either a whole thread exists
-- or none of it does, and it returns the id of the thread you should open —
-- the new one, or the room or dm that already existed. That last part also
-- means the client no longer has to search rows it may not be allowed to read
-- in order to decide whether to create.
--
-- It is security definer because it has to look past RLS to answer "is there
-- already a room for this club" — the honest answer to which is invisible to
-- the caller by design. Every rule that governed the old two-step is still
-- checked here explicitly, in one place instead of two policies:
--
--     a room     only by a member of that club
--     a dm       two people, and never a second one between the same two
--     a group    anybody, with anybody
--
-- and you are always a participant of what you start.

begin;

-- The ghosts. Every one of these has no participants and no messages, which
-- means no account can read it, no message can be in it, and nothing refers to
-- it — they are unreachable rows that only block the unique index.
delete from public.threads t
 where not exists (select 1 from public.thread_participants p where p.thread_id = t.id)
   and not exists (select 1 from public.messages m where m.thread_id = t.id);

create or replace function public.start_thread(
  want_id uuid,
  want_kind text,
  want_club uuid,
  want_title text,
  others uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
  found uuid;
  everyone uuid[];
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if want_kind not in ('dm', 'room', 'group') then
    raise exception 'a thread is a dm, a room or a group';
  end if;

  if want_kind = 'room' then
    if not public.is_club_member(want_club) then
      raise exception 'only somebody in the club can open its room';
    end if;
    select id into found from public.threads where kind = 'room' and club_id = want_club;
  elsif want_kind = 'dm' then
    if array_length(others, 1) is distinct from 1 or others[1] = me then
      raise exception 'a dm is between two people';
    end if;
    /* the pair, in either order, and only a thread that is exactly the two */
    select t.id into found
      from public.threads t
     where t.kind = 'dm'
       and (select count(*) from public.thread_participants p where p.thread_id = t.id) = 2
       and exists (select 1 from public.thread_participants p where p.thread_id = t.id and p.profile_id = me)
       and exists (select 1 from public.thread_participants p where p.thread_id = t.id and p.profile_id = others[1])
     limit 1;
  end if;

  if found is not null then
    /* already there — make sure you are in it, and hand it back */
    insert into public.thread_participants (thread_id, profile_id)
    values (found, me)
    on conflict do nothing;
    return found;
  end if;

  insert into public.threads (id, kind, club_id, title, created_by)
  values (
    coalesce(want_id, gen_random_uuid()),
    want_kind,
    case when want_kind = 'room' then want_club else null end,
    case when want_kind = 'group' then nullif(btrim(coalesce(want_title, '')), '') else null end,
    me
  )
  returning id into found;

  /* a room is everybody in the club; anything else is who was named. you are
     always in it, and the array is deduplicated so a repeat is not an error. */
  if want_kind = 'room' then
    select array_agg(distinct m.profile_id) into everyone
      from public.club_members m where m.club_id = want_club;
  else
    everyone := others;
  end if;

  insert into public.thread_participants (thread_id, profile_id)
  select found, x
    from unnest(array_append(coalesce(everyone, '{}'::uuid[]), me)) as x
   where x is not null
   group by x
  on conflict do nothing;

  return found;
end;
$$;

revoke all on function public.start_thread(uuid, text, uuid, text, uuid[]) from public;
grant execute on function public.start_thread(uuid, text, uuid, text, uuid[]) to authenticated;

commit;
