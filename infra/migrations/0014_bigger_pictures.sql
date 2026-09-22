-- Pictures a phone actually takes.
--
-- 0003 gave the avatars bucket a 2 MB cap and four mime types. That was sized
-- for an avatar, and then 0010 put banners in the same bucket — a banner is a
-- wide photograph, and a photograph off a phone is routinely 4 to 8 MB, so a
-- perfectly ordinary jpg was refused for its size. Because the client did not
-- catch the error, nothing at all appeared, and the natural reading of that is
-- "it will not take jpg" when jpg was never the problem.
--
-- The cap goes to 12 MB and the list gets the formats phones and cameras
-- actually produce: heic and heif (what an iPhone saves by default), avif,
-- bmp, tiff. The client now shrinks anything it can decode before uploading,
-- so the cap is mostly there for the formats it cannot — which is exactly heic.
--
-- svg is deliberately not on the list. This bucket is world-readable, and an
-- svg is a document that can carry script; served from the storage origin it
-- would be somebody else's problem to contain, which is not a position to put
-- them in for the sake of a banner.

do $$
begin
  begin
    update storage.buckets
       set file_size_limit = 12 * 1024 * 1024,
           allowed_mime_types = array[
             'image/png',
             'image/jpeg',
             'image/jpg',
             'image/webp',
             'image/gif',
             'image/heic',
             'image/heif',
             'image/avif',
             'image/bmp',
             'image/tiff'
           ]
     where id = 'avatars';
  exception
    when undefined_column then
      raise notice 'storage.buckets has no size/mime columns on this version; skipping limits';
  end;
end $$;
