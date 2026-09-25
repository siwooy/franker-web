import { Icon } from '@/components/icons/Icon';
import { KindBadge, PhotoFill, VideoPoster } from '@/components/feed/Media';
import { Avatar } from '@/components/primitives/Avatar';
import { EmptyCard } from '@/components/primitives/Controls';
import { igSpan } from '@/lib/format';
import { Hover } from '@/lib/hover';
import { armMedia } from '@/lib/motion';
import { clubById, mediaList, useFranker } from '@/state/store';
import { C, EASE } from '@/styles/theme';

/**
 * Every photo and clip from every club, three across.
 *
 * This is no longer a screen of its own. Explore is where you go looking for
 * things you have not seen, and a wall of the school's pictures is the best
 * answer to that — so the grid lives inside explore now, the way instagram
 * puts the grid behind its search box. It measures its own tiles rather than
 * being handed a height, because it no longer has a screen to be handed one by.
 */
export function MediaGrid() {
  const { data, actions, vw } = useFranker();
  const tiles = mediaList(data);
  const phone = vw < 720;
  const tileHeight = Math.round(((phone ? Math.min(vw, 640) : 640) - 6) / 3);

  if (!tiles.length) {
    return (
      <EmptyCard
        title="no photos or clips yet"
        note="photos and clips from posts appear here, newest first."
      />
    );
  }

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gridAutoRows: tileHeight,
        gridAutoFlow: 'dense',
        gap: 3,
        /* The gaps used to be drawn by colouring the whole container and letting
           it show between tiles. That works on a full grid and breaks on a thin
           one: a school with a single picture got the tile plus two empty cells
           of flat grey next to it — a slab, not a gutter. It only mattered once
           the grid moved onto explore, where a near-empty school lands on it by
           default. The page shows through instead, and the hairline stays on the
           tiles that exist. */
        background: C.page,
        borderBottom: `1px solid ${C.hairline}`,
      }}
    >
      {tiles.map((g, i) => {
        const club = clubById(data, g.clubId);
        return (
          <Hover
            key={g.itemId}
            data-media={g.itemId}
            onClick={(e: React.MouseEvent) => {
              armMedia(g.itemId, e.currentTarget as HTMLElement);
              actions.openLightbox(tiles, i);
            }}
            title={g.caption}
            style={{
              position: 'relative',
              gridRow: `span ${igSpan(i)}`,
              background: C.page,
              /* the separation the container background used to provide, now
                 carried by the tiles themselves so empty cells stay page */
              outline: `1px solid ${C.hairline}`,
              outlineOffset: -1,
              overflow: 'hidden',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
              transition: `opacity .35s ${EASE.scribble}`,
            }}
            hoverStyle={{ opacity: 0.84 }}
          >
            {g.kind === 'photo' ? (
              <PhotoFill fileId={g.fileId} label={g.caption} />
            ) : (
              <VideoPoster fileId={g.fileId} label={g.caption} />
            )}

            {g.kind === 'video' && (
              <div
                style={{
                  position: 'relative',
                  width: 52,
                  height: 52,
                  border: `2.5px solid ${C.ink}`,
                  borderRadius: '28px 24px 27px 25px',
                  background: C.page,
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                <Icon name="play" size={22} stroke={1.9} color={C.ink} />
              </div>
            )}

            <Avatar
              name={club?.name || ''}
              club
              fileId={club?.avatarId}
              size={26}
              radius="9px 7px 10px 8px"
              title={club?.name}
              border="1.5px solid rgba(233,233,233,.75)"
              onClick={(e) => {
                e.stopPropagation();
                actions.openProfile(g.clubId, true);
              }}
              style={{ position: 'absolute', left: 9, top: 9 }}
            />
            <KindBadge kind={g.kind} />
          </Hover>
        );
      })}
    </div>
  );
}
