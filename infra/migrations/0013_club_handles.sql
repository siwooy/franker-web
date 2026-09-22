-- A club you can say the name of.
--
-- People have @usernames and clubs did not, so a club could be linked to and
-- not talked about. A mention resolves against text, so a club needs the same
-- kind of token a person has: short, unique, and made of characters that
-- survive being typed in the middle of a sentence.
--
-- The shape is deliberately the one profiles already use — 3 to 20 of a-z, 0-9
-- or _ — so `@anything` is one lookup against two tables rather than two kinds
-- of tag with two sets of rules. The two namespaces are separate: a club and a
-- person may both be @optics, and the client prefers the person, because a
-- name is the more specific thing to have typed.
--
-- Existing clubs are backfilled from their names, lowercased, non-letters
-- collapsed to _, and numbered if that collides.

begin;

alter table public.clubs add column if not exists handle text;

-- The backfill. Done in plpgsql rather than one update because the numbering
-- has to see the rows it has already written.
do $$
declare
  c record;
  base text;
  want text;
  n int;
begin
  for c in select id, name from public.clubs where handle is null order by created_at loop
    base := regexp_replace(lower(coalesce(c.name, '')), '[^a-z0-9]+', '_', 'g');
    base := trim(both '_' from base);
    if length(base) < 3 then base := 'club_' || base; end if;
    base := left(base, 20);
    want := base;
    n := 1;
    while exists (select 1 from public.clubs x where x.handle = want) loop
      n := n + 1;
      want := left(base, 20 - length(n::text) - 1) || '_' || n;
    end loop;
    update public.clubs set handle = want where id = c.id;
  end loop;
end $$;

alter table public.clubs
  drop constraint if exists clubs_handle_shape;
alter table public.clubs
  add constraint clubs_handle_shape check (handle is null or handle ~ '^[a-z0-9_]{3,20}$');

create unique index if not exists clubs_handle_key on public.clubs (handle);

commit;
