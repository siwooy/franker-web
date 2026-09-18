-- Reading without an account.
--
-- 0001 gave anon no table access at all. That was the right answer while the
-- question was who may *write*, and it stayed unnoticed because the client
-- never asked: boot() returned an empty Data the moment there was no session.
-- The effect on a server was that a logged-out visitor saw a working app with
-- nothing in it, and no reason to believe signing up would change that.
--
-- The product is a school's clubs being visible. So the school's own tables
-- are readable by anyone now, and only those. What belongs to one person, or
-- to one thread, is untouched and still needs an account:
--
--     open to anon    profiles, clubs, club_members, posts, post_contributors,
--                     post_items, poll_votes, comments, post_reactions,
--                     comment_reactions, sessions
--
--     still closed    threads, thread_participants, messages,
--                     message_attachments, todos, post_saves, club_invites,
--                     club_join_requests
--
-- Writing is completely unchanged: anon is granted select and nothing else,
-- and every insert, update and delete policy in 0002-0006 still names
-- `authenticated`. This migration cannot let a stranger change anything.
--
-- Worth saying plainly, because it is the point of the change and not a side
-- effect: after this, every post, photo, name and @username on the server is
-- readable by anyone on the internet, signed in or not, and by anything that
-- crawls it. The people writing those posts are schoolchildren. That is the
-- deliberate choice this file implements; 0004 is where to look if it ever
-- needs taking back.

-- ------------------------------------------------------- the school's own --

do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'clubs', 'club_members', 'posts', 'post_contributors',
    'post_items', 'poll_votes', 'comments', 'post_reactions',
    'comment_reactions', 'sessions'
  ]
  loop
    -- the grant is what PostgREST checks first; the policy is what decides rows
    execute format('grant select on public.%I to anon', t);
    execute format('drop policy if exists %I on public.%I', t || '_read_anon', t);
    execute format(
      'create policy %I on public.%I for select to anon using (true)',
      t || '_read_anon',
      t
    );
  end loop;
end $$;

-- anon must be able to reach the schema at all. 0001 already granted this;
-- repeated here so this file stands on its own if it is ever replayed alone.
grant usage on schema public to anon;

-- The live username check at signup is the one function a stranger may call,
-- and 0001 already granted it. Nothing else here is executable by anon.

-- ------------------------------------------------------------ attachments --

-- A post's photos and clips are handed out as signed urls, and signing one
-- needs select on the object. Without this a visitor gets the feed with every
-- picture broken, which is worse than not showing the post at all.
--
-- `avatars` needs nothing: it is a public bucket, so the client asks for a
-- plain public url and never consults these policies.
--
-- `dm-media` is deliberately absent. Messages stay private, and this is the
-- line that keeps them that way.
drop policy if exists media_read_anon on storage.objects;
create policy media_read_anon on storage.objects
  for select to anon
  using (bucket_id = 'media');

-- ------------------------------------------------------------------ check --

-- After this runs, anon should be able to read exactly eleven public tables:
--
--   select count(*) from information_schema.role_table_grants
--    where grantee = 'anon' and table_schema = 'public' and privilege_type = 'SELECT';
--
-- and none of the private ones:
--
--   select table_name from information_schema.role_table_grants
--    where grantee = 'anon' and table_schema = 'public'
--      and table_name in ('threads','messages','todos','post_saves',
--                         'club_invites','club_join_requests');
