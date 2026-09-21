-- Nobody could start a conversation.
--
-- 0002 let you add participants to a thread you started:
--
--     with check (
--       public.in_thread(thread_id)
--       or exists (select 1 from public.threads t
--                  where t.id = thread_id and t.created_by = auth.uid())
--     )
--
-- in_thread() is security definer and answers honestly: at the moment the
-- first participant row goes in, the thread has no participants, so it is
-- false. The exists() was there to cover exactly that — and it cannot, because
-- a subquery inside a policy is still subject to the referenced table's own
-- RLS. threads_read is in_thread(id), false for the same reason. So the
-- subquery saw nothing, the check failed, and every attempt to open a dm, a
-- club room or a group died on its first participant row with
--
--     new row violates row-level security policy for table "thread_participants"
--
-- True since 0002, and unnoticed because the local backend has no policies and
-- nobody had yet sent a message on the server. Group chats are what finally
-- ran into it.
--
-- The fix is to ask the same question through a security definer function, so
-- it stops depending on being able to read the threads row. Note this also has
-- to hold for every row of the opening batch at once: the client inserts you
-- and everyone else in one statement, and rows written by a statement are not
-- visible to subqueries evaluated within it — so in_thread() is false for all
-- of them and started_thread() is what carries the whole batch.
--
-- Nothing is widened. "You may add people to a thread you are in, or to one
-- you started" is what 0002 already said; this is the first version of it that
-- is true.

create or replace function public.started_thread(target_thread uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.threads t
    where t.id = target_thread and t.created_by = auth.uid()
  );
$$;

revoke all on function public.started_thread(uuid) from public;
grant execute on function public.started_thread(uuid) to authenticated;

drop policy if exists thread_participants_insert on public.thread_participants;
create policy thread_participants_insert on public.thread_participants
  for insert to authenticated
  with check (public.in_thread(thread_id) or public.started_thread(thread_id));
