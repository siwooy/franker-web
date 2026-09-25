-- 0018: post pictures are served as plain public urls.
--
-- `media` has been readable by everybody since 0007 — `media_read_anon` lets
-- anon select any object in it, and signed-in members could already — so a
-- post's pictures were never private. What the bucket being private did do
-- was make every picture cost a signing request before it could be fetched,
-- and give it a url that changed every time it was signed, which no cache
-- (the storage CDN's, or the browser's) can hold onto.
--
-- Made public, a picture's url is the same for everyone, every time, and the
-- client stops signing them (lib/backend/supabase.ts checks once, so it works
-- the same before and after this runs).
--
-- Nothing else changes. Writes are still only the uploader's, under their own
-- user id (0003). `dm-media` stays private: chat attachments are the one set
-- of pictures that are not everybody's.

update storage.buckets set public = true where id = 'media';

-- ------------------------------------------------------------------ check --
-- select id, public from storage.buckets order by id;
--   avatars  | t
--   dm-media | f
--   media    | t
