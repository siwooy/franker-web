-- The client pass: what the app needs from the server that 0001-0004 did not
-- have yet. Three things.
--
--   1  post_saves — the "saved" screen. Private to the person who saved.
--   2  when things happened — so the notifications screen can say "2h" for a
--      follow or being added to a club, not only for likes and replies. Also
--      who added you, because "mira added you to water watch" is the notice.
--   3  the rest of the tables in the realtime publication. The client reloads
--      on any change rather than patching per table, so everything it shows
--      has to announce itself.

-- ------------------------------------------------------------- 1: saves --

create table if not exists public.post_saves (
  post_id    uuid not null references public.posts (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, profile_id)
);

create index if not exists post_saves_profile_idx on public.post_saves (profile_id, created_at desc);

alter table public.post_saves enable row level security;
grant select, insert, update, delete on public.post_saves to authenticated;
grant all on public.post_saves to service_role;

-- Yours alone: nobody can see what somebody else bookmarked.
drop policy if exists post_saves_own on public.post_saves;
create policy post_saves_own on public.post_saves for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- ------------------------------------------------------- 2: when, and who --

alter table public.profile_follows
  add column if not exists created_at timestamptz not null default now();

alter table public.club_follows
  add column if not exists created_at timestamptz not null default now();

-- Who put you on the roster. Defaults to the caller, so the client never has
-- to say (and can never claim it was somebody else). The creator's own row,
-- which the trigger inserts on their behalf, carries their own id — the
-- client reads "added by yourself" as "not a notice". Null for anything older.
alter table public.club_members
  add column if not exists added_by uuid references public.profiles (id) on delete set null
    default auth.uid();

-- The line under which everything on the notifications screen has been seen.
alter table public.profiles
  add column if not exists notices_seen_at timestamptz not null default 'epoch';

-- ---------------------------------------------------------- 3: realtime --

do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array[
      'profiles', 'clubs', 'club_follows', 'profile_follows',
      'post_contributors', 'poll_votes', 'comment_reactions',
      'threads', 'thread_participants', 'message_attachments',
      'sessions', 'post_saves'
    ]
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
