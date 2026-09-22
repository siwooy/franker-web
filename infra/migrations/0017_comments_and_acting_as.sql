-- Comments grow up, and a club can speak.
--
-- A comment could be written and liked and that was the whole of it. There was
-- no replying to one, no reposting one, no taking one down — so a thread of
-- five people talking was five remarks addressed to nobody in particular, and
-- a mistake was permanent. Four columns and a check fix all of that.
--
--     parent_id     a reply to a comment rather than to the post
--     as_club_id    who is speaking: you, or a club you are in
--     kind          on comment_reactions, so a comment can be reposted as well
--                   as liked — the same two words a post already has
--
-- Acting as a club is the part worth being careful about. franker has always
-- been "posts belong to a club", and this is the other half: a member can
-- answer *as* the club rather than as themselves, the way an account with a
-- shared inbox does. The rule is the narrowest one that makes sense — you may
-- speak as a club you are in, and the database checks it rather than trusting
-- the client, because "who said this" is exactly the field somebody would want
-- to forge.
--
-- Deleting a comment: its author, or an administrator of the club the post was
-- made to. A club's page is its own to keep tidy, and the person who wrote a
-- thing can always take it back.

begin;

-- ------------------------------------------------------------- comments --

alter table public.comments
  add column if not exists parent_id uuid references public.comments (id) on delete cascade,
  add column if not exists as_club_id uuid references public.clubs (id) on delete set null;

create index if not exists comments_parent_idx on public.comments (parent_id);

-- Writing one. The author is always the account; as_club_id is a hat it is
-- wearing, and only one it is entitled to.
drop policy if exists comments_insert on public.comments;
create policy comments_insert on public.comments for insert to authenticated
  with check (
    author_id = auth.uid()
    and (as_club_id is null or public.is_club_member(as_club_id))
    and (
      parent_id is null
      or exists (select 1 from public.comments c where c.id = parent_id and c.post_id = comments.post_id)
    )
  );

-- Taking one down.
drop policy if exists comments_delete on public.comments;
create policy comments_delete on public.comments for delete to authenticated
  using (
    author_id = auth.uid()
    or exists (
      select 1 from public.posts p
       where p.id = comments.post_id and public.is_club_admin(p.club_id)
    )
  );

-- Editing one stays with its author, and cannot change who said it.
drop policy if exists comments_update on public.comments;
create policy comments_update on public.comments for update to authenticated
  using (author_id = auth.uid())
  with check (author_id = auth.uid() and (as_club_id is null or public.is_club_member(as_club_id)));

-- ---------------------------------------------------- comment reactions --

alter table public.comment_reactions
  add column if not exists kind text not null default 'like';

alter table public.comment_reactions
  drop constraint if exists comment_reactions_kind_check;
alter table public.comment_reactions
  add constraint comment_reactions_kind_check check (kind in ('like', 'boost'));

-- One of each kind per person per comment, rather than one row per person.
do $$
begin
  if exists (
    select 1 from pg_constraint
     where conname = 'comment_reactions_pkey' and conrelid = 'public.comment_reactions'::regclass
  ) then
    alter table public.comment_reactions drop constraint comment_reactions_pkey;
  end if;
end $$;

alter table public.comment_reactions
  add primary key (comment_id, profile_id, kind);

-- ------------------------------------------------------- reposting as a club --

alter table public.post_reactions
  add column if not exists as_club_id uuid references public.clubs (id) on delete set null;

drop policy if exists post_reactions_own on public.post_reactions;
create policy post_reactions_own on public.post_reactions for all to authenticated
  using (profile_id = auth.uid())
  with check (
    profile_id = auth.uid() and (as_club_id is null or public.is_club_member(as_club_id))
  );

drop policy if exists comment_reactions_own on public.comment_reactions;
create policy comment_reactions_own on public.comment_reactions for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

commit;
