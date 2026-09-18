-- Access-control corrections from the /cso audit of 2026-08-31.
-- Findings 1, 2, 4 and 8. Applied before the schema ever reached a live
-- database, so there is nothing to migrate, only rules to replace.
--
--   1  any account could add itself to any club, and club membership is the
--      only gate on club writes, so that was a takeover primitive
--   2  every signed-in account could list and download the whole media
--      bucket, including files sent in private messages
--   4  the avatars bucket was listable by anonymous callers, which enumerated
--      every account on the site
--   8  the media bucket accepted any content type

-- ------------------------------------------------------- 1: club membership --

-- Joining is now something an existing member does for you. The club's creator
-- is still added by the clubs_creator_joins trigger, which runs as definer and
-- is not subject to this policy, so a brand new club is never stranded without
-- a member who can add the second one.
--
-- If open joining is wanted later, add a join_requests table and approve from
-- it. Do not put `or profile_id = auth.uid()` back here: it reads like "you may
-- join" and means "you may take over".
drop policy if exists club_members_insert on public.club_members;
create policy club_members_insert on public.club_members for insert to authenticated
  with check (public.is_club_member(club_id));

-- You can always leave. A member can remove another member, because that is how
-- the roster is maintained, but nobody except the creator can remove the
-- creator — otherwise one member can strip the club and keep it.
drop policy if exists club_members_delete on public.club_members;
create policy club_members_delete on public.club_members for delete to authenticated
  using (
    profile_id = auth.uid()
    or (
      public.is_club_member(club_id)
      and profile_id is distinct from (
        select c.created_by from public.clubs c where c.id = club_id
      )
    )
  );

-- --------------------------------------------------- 2: private dm storage --

-- Message attachments move out of the shared `media` bucket. `media` keeps its
-- school-wide read, which is correct for something posted to a club; anything
-- sent in a thread lands here instead and is readable only by that thread.
--
-- The client contract: DM attachments upload to `dm-media` at
-- "<auth.uid()>/<uuid>.<ext>", and message_attachments.storage_path stores that
-- exact object name.
insert into storage.buckets (id, name, public)
values ('dm-media', 'dm-media', false)
on conflict (id) do update set public = excluded.public;

-- Definer so the policy can look through message_attachments and messages
-- without the caller needing its own read path to them.
create or replace function public.can_read_dm_object(object_name text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from public.message_attachments ma
      join public.messages m on m.id = ma.message_id
     where ma.storage_path = object_name
       and public.in_thread(m.thread_id)
  );
$$;

revoke all on function public.can_read_dm_object(text) from public;
grant execute on function public.can_read_dm_object(text) to authenticated;

-- Read your own uploads (so the file is visible between picking it and sending
-- it) or anything attached to a message in a thread you are in.
drop policy if exists dm_media_read on storage.objects;
create policy dm_media_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'dm-media'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.can_read_dm_object(name)
    )
  );

drop policy if exists dm_media_insert_own on storage.objects;
create policy dm_media_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'dm-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists dm_media_update_own on storage.objects;
create policy dm_media_update_own on storage.objects
  for update to authenticated
  using (bucket_id = 'dm-media' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'dm-media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists dm_media_delete_own on storage.objects;
create policy dm_media_delete_own on storage.objects
  for delete to authenticated
  using (bucket_id = 'dm-media' and (storage.foldername(name))[1] = auth.uid()::text);

-- `media` now means exactly one thing: attachments on a post, which the whole
-- school is meant to see. The read stays wide on purpose; it is no longer wide
-- over anybody's private files.
-- Only the table's owner may comment on it. Self-hosted, that is the postgres
-- role this migration runs as; on hosted Supabase the storage tables belong to
-- supabase_storage_admin, so the note is skipped. It documents, nothing more.
do $$
begin
  execute $c$comment on table storage.objects is
    'media = club post attachments, school-wide read. dm-media = thread only. avatars = public.'$c$;
exception
  when insufficient_privilege then
    raise notice 'not the owner of storage.objects; skipping the comment';
end $$;

-- ------------------------------------------------------ 4: avatar listing --

-- Public buckets serve /object/public/avatars/... without consulting RLS, so
-- dropping this does not stop a picture from rendering. What it stops is an
-- anonymous caller listing the bucket and walking away with every account id
-- and every profile photo on the site.
drop policy if exists avatars_read on storage.objects;

-- Signed-in callers can still see their own folder, which is what the upload
-- and replace flows need.
drop policy if exists avatars_read_own on storage.objects;
create policy avatars_read_own on storage.objects
  for select to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- --------------------------------------------------------- 8: media types --

do $$
begin
  begin
    update storage.buckets
       set allowed_mime_types = array[
             'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/heic',
             'video/mp4', 'video/quicktime', 'video/webm',
             'audio/mpeg', 'audio/mp4',
             'application/pdf',
             'text/plain',
             'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
             'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
             'application/vnd.openxmlformats-officedocument.presentationml.presentation'
           ]
     where id = 'media';

    -- Same list, plus a 200MB cap, for thread attachments.
    update storage.buckets
       set file_size_limit = 200 * 1024 * 1024,
           allowed_mime_types = (select allowed_mime_types from storage.buckets where id = 'media')
     where id = 'dm-media';
  exception
    when undefined_column then
      raise notice 'storage.buckets has no size/mime columns on this version; skipping limits';
  end;
end $$;

-- Deliberately NOT allowed: text/html and image/svg+xml. Storage serves an
-- object with the content type it was uploaded with, so either one would be a
-- live document on the api hostname rather than a download.
