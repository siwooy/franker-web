-- The franker domain: clubs lead, people contribute.
--
-- Reading is school-wide — the "for you" feed shows every club, and the design
-- has no private posts. Writing is scoped: you can only post to a club you are
-- a member of, and you can only edit what you wrote. Messages are the exception;
-- they are visible only to the people in the thread.

-- ------------------------------------------------------------------ clubs --

create table if not exists public.clubs (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(trim(name)) between 1 and 60),
  where_when  text not null default '',
  avatar_path text,
  -- nullable on purpose: deleting the account that made a club must not be
  -- blocked by, or silently delete, the club itself
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.club_members (
  club_id    uuid not null references public.clubs (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  club_role  text not null default 'member' check (club_role in ('member', 'advisor')),
  joined_at  timestamptz not null default now(),
  primary key (club_id, profile_id)
);

create index if not exists club_members_profile_idx on public.club_members (profile_id);

-- Whoever makes a club is in it. Without this the creator could not post to it.
create or replace function public.club_creator_joins()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.created_by is not null then
    insert into public.club_members (club_id, profile_id)
    values (new.id, new.created_by)
    on conflict do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists clubs_creator_joins on public.clubs;
create trigger clubs_creator_joins after insert on public.clubs
  for each row execute function public.club_creator_joins();

drop trigger if exists clubs_touch on public.clubs;
create trigger clubs_touch before update on public.clubs
  for each row execute function public.touch_updated_at();

-- --------------------------------------------------------------- follows --

create table if not exists public.club_follows (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  club_id    uuid not null references public.clubs (id) on delete cascade,
  primary key (profile_id, club_id)
);

create table if not exists public.profile_follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  primary key (follower_id, followee_id),
  constraint no_self_follow check (follower_id <> followee_id)
);

-- ------------------------------------------------------------------ posts --

create table if not exists public.posts (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade,
  body       text not null default '' check (length(body) <= 280),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists posts_club_created_idx on public.posts (club_id, created_at desc);
create index if not exists posts_created_idx on public.posts (created_at desc);

drop trigger if exists posts_touch on public.posts;
create trigger posts_touch before update on public.posts
  for each row execute function public.touch_updated_at();

-- Everyone credited on a post. The author is always one of them.
create table if not exists public.post_contributors (
  post_id    uuid not null references public.posts (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  primary key (post_id, profile_id)
);

create index if not exists post_contributors_profile_idx
  on public.post_contributors (profile_id);

-- Attachments: photo, clip, file, activity log, link or poll. Files live in
-- Supabase Storage; only the object path is kept here.
create table if not exists public.post_items (
  id            uuid primary key default gen_random_uuid(),
  post_id       uuid not null references public.posts (id) on delete cascade,
  position      int not null default 0,
  kind          text not null check (kind in ('photo', 'video', 'file', 'log', 'link', 'poll')),
  storage_path  text,
  file_name     text,
  file_size     bigint,
  mime          text,
  caption       text not null default '',
  duration_s    numeric,
  url           text,
  log_title     text,
  log_date      text,
  log_signers   text,
  log_rows      jsonb not null default '[]'::jsonb,
  poll_options  jsonb not null default '[]'::jsonb,
  created_at    timestamptz not null default now(),
  constraint file_kinds_have_a_path check (
    kind not in ('photo', 'video', 'file') or storage_path is not null
  )
);

create index if not exists post_items_post_idx on public.post_items (post_id, position);

-- Poll votes are rows, not json, so one person really can only vote once.
create table if not exists public.poll_votes (
  item_id    uuid not null references public.post_items (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  option_id  text not null,
  voted_at   timestamptz not null default now(),
  primary key (item_id, profile_id)
);

-- --------------------------------------------------- comments & reactions --

create table if not exists public.comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade,
  body       text not null check (length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists comments_post_idx on public.comments (post_id, created_at);

create table if not exists public.post_reactions (
  post_id    uuid not null references public.posts (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  kind       text not null check (kind in ('like', 'boost')),
  created_at timestamptz not null default now(),
  primary key (post_id, profile_id, kind)
);

create index if not exists post_reactions_profile_kind_idx
  on public.post_reactions (profile_id, kind);

create table if not exists public.comment_reactions (
  comment_id uuid not null references public.comments (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, profile_id)
);

-- --------------------------------------------------------------- messages --

create table if not exists public.threads (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null check (kind in ('dm', 'room')),
  club_id    uuid references public.clubs (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint room_has_a_club check ((kind = 'room') = (club_id is not null))
);

create unique index if not exists threads_one_room_per_club
  on public.threads (club_id) where kind = 'room';

create table if not exists public.thread_participants (
  thread_id    uuid not null references public.threads (id) on delete cascade,
  profile_id   uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz not null default 'epoch',
  primary key (thread_id, profile_id)
);

create index if not exists thread_participants_profile_idx
  on public.thread_participants (profile_id);

create table if not exists public.messages (
  id            uuid primary key default gen_random_uuid(),
  thread_id     uuid not null references public.threads (id) on delete cascade,
  author_id     uuid not null references public.profiles (id) on delete cascade,
  body          text not null default '',
  share_post_id uuid references public.posts (id) on delete set null,
  created_at    timestamptz not null default now()
);

create index if not exists messages_thread_idx on public.messages (thread_id, created_at);

create table if not exists public.message_attachments (
  id           uuid primary key default gen_random_uuid(),
  message_id   uuid not null references public.messages (id) on delete cascade,
  storage_path text not null,
  file_name    text not null default '',
  mime         text not null default '',
  file_size    bigint
);

-- ------------------------------------------------------ todos & sessions --

create table if not exists public.todos (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs (id) on delete cascade,
  title      text not null check (length(trim(title)) between 1 and 200),
  due        text not null default '',
  done       boolean not null default false,
  done_at    timestamptz,
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists todos_club_idx on public.todos (club_id, done, created_at desc);

create table if not exists public.sessions (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs (id) on delete cascade,
  what       text not null check (length(trim(what)) between 1 and 120),
  when_text  text not null default '',
  note       text not null default '',
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists sessions_club_idx on public.sessions (club_id, created_at);

-- ------------------------------------------------------------- predicates --

-- Security definer so a policy on club_members can ask about club_members
-- without recursing through its own policy.
create or replace function public.is_club_member(target_club uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.club_members m
    where m.club_id = target_club and m.profile_id = auth.uid()
  );
$$;

create or replace function public.owns_post(target_post uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.posts p
    where p.id = target_post and p.author_id = auth.uid()
  );
$$;

create or replace function public.in_thread(target_thread uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.thread_participants tp
    where tp.thread_id = target_thread and tp.profile_id = auth.uid()
  );
$$;

revoke all on function public.is_club_member(uuid) from public;
revoke all on function public.owns_post(uuid) from public;
revoke all on function public.in_thread(uuid) from public;
grant execute on function public.is_club_member(uuid) to authenticated;
grant execute on function public.owns_post(uuid) to authenticated;
grant execute on function public.in_thread(uuid) to authenticated;

-- ---------------------------------------------------------------- policies --

do $$
declare t text;
begin
  foreach t in array array[
    'clubs', 'club_members', 'club_follows', 'profile_follows',
    'posts', 'post_contributors', 'post_items', 'poll_votes',
    'comments', 'post_reactions', 'comment_reactions',
    'threads', 'thread_participants', 'messages', 'message_attachments',
    'todos', 'sessions'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    -- service_role bypasses RLS but still needs the table grant
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- clubs: anyone signed in can see and make one; members maintain it; the
-- person who made it is the only one who can delete it.
drop policy if exists clubs_read on public.clubs;
create policy clubs_read on public.clubs for select to authenticated using (true);

drop policy if exists clubs_insert on public.clubs;
create policy clubs_insert on public.clubs for insert to authenticated
  with check (created_by = auth.uid());

drop policy if exists clubs_update on public.clubs;
create policy clubs_update on public.clubs for update to authenticated
  using (public.is_club_member(id)) with check (public.is_club_member(id));

drop policy if exists clubs_delete on public.clubs;
create policy clubs_delete on public.clubs for delete to authenticated
  using (created_by = auth.uid());

-- roster: visible to all, maintained by members, and you can always leave.
drop policy if exists club_members_read on public.club_members;
create policy club_members_read on public.club_members for select to authenticated using (true);

drop policy if exists club_members_insert on public.club_members;
create policy club_members_insert on public.club_members for insert to authenticated
  with check (public.is_club_member(club_id) or profile_id = auth.uid());

drop policy if exists club_members_delete on public.club_members;
create policy club_members_delete on public.club_members for delete to authenticated
  using (public.is_club_member(club_id) or profile_id = auth.uid());

-- follows are yours alone
drop policy if exists club_follows_own on public.club_follows;
create policy club_follows_own on public.club_follows for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

drop policy if exists profile_follows_own on public.profile_follows;
create policy profile_follows_own on public.profile_follows for all to authenticated
  using (follower_id = auth.uid()) with check (follower_id = auth.uid());

-- posts: read school-wide, write only into a club you belong to
drop policy if exists posts_read on public.posts;
create policy posts_read on public.posts for select to authenticated using (true);

drop policy if exists posts_insert on public.posts;
create policy posts_insert on public.posts for insert to authenticated
  with check (author_id = auth.uid() and public.is_club_member(club_id));

drop policy if exists posts_update on public.posts;
create policy posts_update on public.posts for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());

drop policy if exists posts_delete on public.posts;
create policy posts_delete on public.posts for delete to authenticated
  using (author_id = auth.uid());

-- everything hanging off a post follows the post's author
drop policy if exists post_contributors_read on public.post_contributors;
create policy post_contributors_read on public.post_contributors
  for select to authenticated using (true);

drop policy if exists post_contributors_write on public.post_contributors;
create policy post_contributors_write on public.post_contributors
  for all to authenticated
  using (public.owns_post(post_id)) with check (public.owns_post(post_id));

drop policy if exists post_items_read on public.post_items;
create policy post_items_read on public.post_items for select to authenticated using (true);

drop policy if exists post_items_write on public.post_items;
create policy post_items_write on public.post_items for all to authenticated
  using (public.owns_post(post_id)) with check (public.owns_post(post_id));

-- anyone can vote in a poll; only in their own name
drop policy if exists poll_votes_read on public.poll_votes;
create policy poll_votes_read on public.poll_votes for select to authenticated using (true);

drop policy if exists poll_votes_own on public.poll_votes;
create policy poll_votes_own on public.poll_votes for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- comments and reactions
drop policy if exists comments_read on public.comments;
create policy comments_read on public.comments for select to authenticated using (true);

drop policy if exists comments_insert on public.comments;
create policy comments_insert on public.comments for insert to authenticated
  with check (author_id = auth.uid());

drop policy if exists comments_modify on public.comments;
create policy comments_modify on public.comments for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());

-- a post's author can also clear a comment off their own post
drop policy if exists comments_delete on public.comments;
create policy comments_delete on public.comments for delete to authenticated
  using (author_id = auth.uid() or public.owns_post(post_id));

drop policy if exists post_reactions_read on public.post_reactions;
create policy post_reactions_read on public.post_reactions
  for select to authenticated using (true);

drop policy if exists post_reactions_own on public.post_reactions;
create policy post_reactions_own on public.post_reactions for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

drop policy if exists comment_reactions_read on public.comment_reactions;
create policy comment_reactions_read on public.comment_reactions
  for select to authenticated using (true);

drop policy if exists comment_reactions_own on public.comment_reactions;
create policy comment_reactions_own on public.comment_reactions for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- messages: only the people in the thread
drop policy if exists threads_read on public.threads;
create policy threads_read on public.threads for select to authenticated
  using (public.in_thread(id));

drop policy if exists threads_insert on public.threads;
create policy threads_insert on public.threads for insert to authenticated
  with check (
    created_by = auth.uid()
    and (kind = 'dm' or public.is_club_member(club_id))
  );

drop policy if exists thread_participants_read on public.thread_participants;
create policy thread_participants_read on public.thread_participants
  for select to authenticated using (public.in_thread(thread_id));

-- You may add yourself to a thread you started, and add others to a thread you
-- are already in.
drop policy if exists thread_participants_insert on public.thread_participants;
create policy thread_participants_insert on public.thread_participants
  for insert to authenticated
  with check (
    public.in_thread(thread_id)
    or exists (
      select 1 from public.threads t
      where t.id = thread_id and t.created_by = auth.uid()
    )
  );

drop policy if exists thread_participants_update on public.thread_participants;
create policy thread_participants_update on public.thread_participants
  for update to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

drop policy if exists thread_participants_leave on public.thread_participants;
create policy thread_participants_leave on public.thread_participants
  for delete to authenticated using (profile_id = auth.uid());

drop policy if exists messages_read on public.messages;
create policy messages_read on public.messages for select to authenticated
  using (public.in_thread(thread_id));

drop policy if exists messages_insert on public.messages;
create policy messages_insert on public.messages for insert to authenticated
  with check (author_id = auth.uid() and public.in_thread(thread_id));

drop policy if exists messages_delete on public.messages;
create policy messages_delete on public.messages for delete to authenticated
  using (author_id = auth.uid());

drop policy if exists message_attachments_read on public.message_attachments;
create policy message_attachments_read on public.message_attachments
  for select to authenticated
  using (exists (
    select 1 from public.messages m
    where m.id = message_id and public.in_thread(m.thread_id)
  ));

drop policy if exists message_attachments_write on public.message_attachments;
create policy message_attachments_write on public.message_attachments
  for all to authenticated
  using (exists (
    select 1 from public.messages m where m.id = message_id and m.author_id = auth.uid()
  ))
  with check (exists (
    select 1 from public.messages m where m.id = message_id and m.author_id = auth.uid()
  ));

-- todos and sessions belong to the club, so its members own them
drop policy if exists todos_read on public.todos;
create policy todos_read on public.todos for select to authenticated using (true);

drop policy if exists todos_write on public.todos;
create policy todos_write on public.todos for all to authenticated
  using (public.is_club_member(club_id)) with check (public.is_club_member(club_id));

drop policy if exists sessions_read on public.sessions;
create policy sessions_read on public.sessions for select to authenticated using (true);

drop policy if exists sessions_write on public.sessions;
create policy sessions_write on public.sessions for all to authenticated
  using (public.is_club_member(club_id)) with check (public.is_club_member(club_id));

-- ---------------------------------------------------------------- realtime --

-- The feed and the message pane subscribe to these; without them the client
-- would have to poll.
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['posts', 'post_items', 'comments', 'post_reactions',
                             'messages', 'todos', 'club_members']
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
