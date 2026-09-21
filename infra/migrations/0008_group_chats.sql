-- Group chats.
--
-- 0002 built messaging around two shapes: a dm between two people, and a room
-- belonging to a club. The join table it used for both — thread_participants —
-- has always held any number of people, so a group chat needs no new structure
-- at all. It needs a third value in the `kind` check, and somewhere to put the
-- name, because a group of five has no other subject to be named after.
--
--     dm      two people, no club, no title
--     room    every member of one club, named after the club
--     group   any number of people, named by whoever started it
--
-- The room_has_a_club constraint already reads `(kind = 'room') = (club_id is
-- not null)`, which a group satisfies with a null club_id. Nothing about it
-- changes.
--
-- Reading and writing messages is unchanged and still goes through in_thread()
-- — the one rule that has governed this corner since 0002: you can see a
-- thread if and only if you are in it. A group chat is not visible to anyone
-- outside it, is not readable by anon (0007 deliberately left every messaging
-- table closed), and is not discoverable from anywhere in the schema.

begin;

alter table public.threads
  drop constraint if exists threads_kind_check;

alter table public.threads
  add constraint threads_kind_check check (kind in ('dm', 'room', 'group'));

alter table public.threads
  add column if not exists title text;

-- Starting one. A dm and a group are yours to start with anyone; a club's room
-- can still only be opened by somebody already in that club.
drop policy if exists threads_insert on public.threads;
create policy threads_insert on public.threads for insert to authenticated
  with check (
    created_by = auth.uid()
    and (kind in ('dm', 'group') or public.is_club_member(club_id))
  );

-- Renaming one, which only somebody already in it can do. There was no update
-- policy on threads before this, because nothing about a dm or a room was ever
-- editable; a group's title is the first thing that is.
drop policy if exists threads_rename on public.threads;
create policy threads_rename on public.threads for update to authenticated
  using (kind = 'group' and public.in_thread(id))
  with check (kind = 'group' and public.in_thread(id));

commit;
