-- Two buckets.
--
--   avatars  public read, so a picture renders from a plain URL. Small, images only.
--   media    private. Photos, clips and attachments posted to a club, plus files
--            sent in a chat. Any signed-in member of the school can read them;
--            only the uploader can write, and only under their own user id.
--
-- SUPERSEDED IN PART BY 0004_tighten_access.sql. Chat attachments were moved out
-- of `media` into a `dm-media` bucket readable only by the thread, and the
-- anonymous read on `avatars` was dropped. Read 0004 before changing anything
-- here — the rules below are no longer the whole picture.
--
-- Object names are always "<auth.uid()>/<uuid>.<ext>". The first path segment is
-- what every write policy checks, which is why the client must not flatten it.
-- Ownership is decided by that path rather than by storage.objects.owner, whose
-- name and type have changed across storage-api versions.

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true), ('media', 'media', false)
on conflict (id) do update set public = excluded.public;

-- Size and mime limits are newer storage-api columns; set them if they exist.
do $$
begin
  begin
    update storage.buckets
       set file_size_limit = 2 * 1024 * 1024,
           allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
     where id = 'avatars';

    update storage.buckets
       set file_size_limit = 200 * 1024 * 1024
     where id = 'media';
  exception
    when undefined_column then
      raise notice 'storage.buckets has no size/mime columns on this version; skipping limits';
  end;
end $$;

-- ---------------------------------------------------------------- avatars --

drop policy if exists avatars_read on storage.objects;
create policy avatars_read on storage.objects
  for select to public
  using (bucket_id = 'avatars');

drop policy if exists avatars_insert_own on storage.objects;
create policy avatars_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists avatars_update_own on storage.objects;
create policy avatars_update_own on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists avatars_delete_own on storage.objects;
create policy avatars_delete_own on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ------------------------------------------------------------------ media --

-- Reading is school-wide, matching the feed: anyone signed in can see what a
-- club posted. Nothing here is readable signed out.
drop policy if exists media_read on storage.objects;
create policy media_read on storage.objects
  for select to authenticated
  using (bucket_id = 'media');

drop policy if exists media_insert_own on storage.objects;
create policy media_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists media_update_own on storage.objects;
create policy media_update_own on storage.objects
  for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists media_delete_own on storage.objects;
create policy media_delete_own on storage.objects
  for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
