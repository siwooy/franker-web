-- A banner you chose.
--
-- Every profile and every club carried the same scribble, which was right as a
-- stand-in and wrong as the permanent answer: a club is a thing people want to
-- make look like theirs. Two columns on each, and the client decides between
-- them — an uploaded picture wins, otherwise the named drawing, otherwise the
-- scribble everything started with.
--
--     banner_path   a file in the avatars bucket, or null
--     banner        the key of one of the drawings in
--                   components/primitives/Banner.tsx, or null
--
-- banner_path points into `avatars` rather than a bucket of its own, because a
-- banner is exactly as public as the face beside it: 0003 already makes that
-- bucket world-readable and writable only inside your own folder, which is the
-- policy a banner wants. Nothing here needs a new bucket or a new policy.
--
-- `banner` is unconstrained text on purpose. The set of drawings lives in the
-- client and will change; a check constraint here would mean a migration every
-- time somebody adds one, and an unknown key already falls back to the default
-- rather than breaking a page.

begin;

alter table public.profiles
  add column if not exists banner_path text,
  add column if not exists banner text;

alter table public.clubs
  add column if not exists banner_path text,
  add column if not exists banner text;

commit;
