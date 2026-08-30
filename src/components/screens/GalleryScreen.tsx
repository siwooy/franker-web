import { Icon } from '@/components/icons/Icon';
import { KindBadge, PhotoFill, VideoPoster } from '@/components/feed/Media';
import { Avatar } from '@/components/primitives/Avatar';
import { EmptyCard } from '@/components/primitives/Controls';
import { igSpan } from '@/lib/format';
import { Hover } from '@/lib/hover';
import { clubById, mediaList, useFranker } from '@/state/store';
import { C, EASE } from '@/styles/theme';

/** every photo and clip from every club, three across */
export function GalleryScreen({ tileHeight }: { tileHeight: number }) {
  const { data, actions } = useFranker();
  const tiles = mediaList(data);

  if (!tiles.length) {
    return (
      <EmptyCard
        title="no photos or clips yet"
        note="anything you attach to a post shows up here, newest first."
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
        background: C.hairline,
        borderBottom: `1px solid ${C.hairline}`,
      }}
    >
      {tiles.map((g, i) => {
        const club = clubById(data, g.clubId);
        return (
          <Hover
            key={g.itemId}
            onClick={() => actions.openLightbox(tiles, i)}
            title={g.caption}
            style={{
              position: 'relative',
              gridRow: `span ${igSpan(i)}`,
              background: C.page,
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
