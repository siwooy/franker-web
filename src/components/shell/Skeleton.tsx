import { ScribbleFill } from '@/components/feed/Media';
import type { Screen } from '@/data/types';
import { useFranker } from '@/state/store';
import { C } from '@/styles/theme';

/**
 * The loading state, one layout per screen.
 *
 * There was one skeleton and it was the feed's, so every other screen spent
 * the wait either blank or — worse — showing its own empty state, which says
 * "there is nothing here" when the truth is "nothing has arrived yet". A
 * person opening clubs on a slow connection was told they had no clubs.
 *
 * The style is the feed's throughout and is not up for negotiation per screen:
 * quiet fills at `hairlineSoft`, four-value radii, nothing moving except the
 * handoff's scribble draw-in inside a media box. What changes is the layout —
 * each one is built from the real screen's own measurements, so the outline
 * you see is the shape of what lands, and nothing jumps when it does.
 */

/** one quiet fill standing in for a run of text */
export function Bar({
  w,
  h = 12,
  r = '7px 5px 6px 5px',
}: {
  w: number | string;
  h?: number;
  r?: string;
}) {
  return (
    <div style={{ width: w, height: h, flex: 'none', background: C.hairlineSoft, borderRadius: r }} />
  );
}

/** a square fill where an avatar will be */
function Square({ size, r }: { size: number; r: string }) {
  return (
    <div
      style={{ width: size, height: size, flex: 'none', background: C.hairlineSoft, borderRadius: r }}
    />
  );
}

/** the one thing that moves: an outlined box with the scribble drawing into it */
function MediaBox({ height, radius = '16px 12px 15px 13px' }: { height: number; radius?: string }) {
  return (
    <div
      style={{
        position: 'relative',
        height,
        border: `1.5px solid ${C.quiet}`,
        borderRadius: radius,
        overflow: 'hidden',
      }}
    >
      <ScribbleFill loading opacity={0.4} />
    </div>
  );
}

export function Skeleton({ screen }: { screen: Screen }) {
  const { vw } = useFranker();
  const narrow = vw < 560;
  const phone = vw < 720;

  const label =
    screen === 'feed' ? 'loading the feed' : `loading ${screen}`;

  return (
    <div aria-busy="true" aria-label={label}>
      {pick(screen, narrow, phone)}
    </div>
  );
}

function pick(screen: Screen, narrow: boolean, phone: boolean) {
  switch (screen) {
    case 'explore':
    case 'gallery':
      return <ExploreBones narrow={narrow} phone={phone} />;
    case 'clubs':
      return <ClubsBones />;
    case 'profile':
      return <ProfileBones narrow={narrow} />;
    case 'post':
      return <PostBones narrow={narrow} />;
    case 'notifications':
      return <NoticeBones />;
    case 'messages':
      return <MessagesBones phone={phone} />;
    case 'todo':
      return <TodoBones />;
    case 'logs':
    case 'files':
      return <ListBones />;
    case 'settings':
    case 'privacy':
      return <SectionBones />;
    case 'saved':
      return <PostsBones narrow={narrow} composer={false} />;
    default:
      return <PostsBones narrow={narrow} composer />;
  }
}

/* ------------------------------------------------------------------ posts --
   The feed, and saved, which is the feed without a composer. Built from
   PostCard's own measurements — narrow, pad, av, colGap, the media height. */

function PostsBones({ narrow, composer }: { narrow: boolean; composer: boolean }) {
  const pad = narrow ? 12 : 22;
  const av = narrow ? 34 : 46;
  const colGap = narrow ? 9 : 14;
  const media = narrow ? 205 : 240;

  return (
    <>
      {composer && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `${av}px 1fr`,
            gap: colGap,
            padding: `${narrow ? 13 : 22}px ${pad}px`,
            borderBottom: `1px solid ${C.hairline}`,
          }}
        >
          <Square size={av} r="15px 11px 14px 12px" />
          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Bar w={168} h={30} r="12px 9px 11px 10px" />
            <Bar w="62%" h={15} />
          </div>
        </div>
      )}

      {[0, 1].map((i) => (
        <div
          key={i}
          style={{
            display: 'grid',
            gridTemplateColumns: `${av}px 1fr`,
            gap: colGap,
            padding: `${narrow ? 13 : 22}px ${pad}px`,
            borderBottom: `1px solid ${C.hairline}`,
          }}
        >
          <Square size={av} r="15px 11px 14px 12px" />

          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {/* club name, the follow pill, the timestamp */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Bar w={i ? 96 : 124} h={15} r="9px 7px 8px 6px" />
              <Bar w={58} h={21} r="10px 7px 9px 8px" />
              <Bar w={26} h={11} />
            </div>

            {/* what they wrote — the second line stops short, the way writing does */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              <Bar w="100%" />
              <Bar w={i ? '54%' : '76%'} />
            </div>

            {/* only the first one carries media, so the two do not read as a pattern */}
            {i === 0 && <MediaBox height={media} />}

            {/* the action row, ending with the bookmark out on its own */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 22, height: 44 }}>
              <Bar w={26} h={13} r="8px 6px 7px 5px" />
              <Bar w={26} h={13} r="6px 8px 5px 7px" />
              <Bar w={26} h={13} r="8px 5px 7px 6px" />
              <Bar w={16} h={13} r="5px 7px 6px 8px" />
              <div style={{ marginLeft: 'auto' }}>
                <Bar w={14} h={15} r="6px 4px 5px 4px" />
              </div>
            </div>
          </div>
        </div>
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- explore --
   The search box, the chip row, a section head, then the three-across grid
   that ends the screen. The grid is the point of explore, so it gets most of
   the room and carries the only moving thing. */

function ExploreBones({ narrow, phone }: { narrow: boolean; phone: boolean }) {
  const tile = Math.round(((phone ? Math.min(480, 640) : 640) - 6) / 3);

  return (
    <>
      <div style={{ padding: '18px 22px 6px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div
          style={{
            height: 48,
            border: `1.5px solid ${C.quiet}`,
            borderRadius: '15px 11px 14px 12px',
            background: C.tint2,
          }}
        />
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {[74, 62, 56, 54, 72].map((w, i) => (
            <Bar key={i} w={w} h={32} r={i % 2 ? '11px 8px 10px 9px' : '9px 12px 8px 11px'} />
          ))}
        </div>
      </div>

      <div style={{ padding: '14px 22px 10px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Bar w={132} h={17} r="9px 7px 8px 6px" />
        {[0, 1].map((i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Square size={38} r="14px 11px 13px 12px" />
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 7 }}>
              <Bar w={i ? '38%' : '48%'} h={14} />
              <Bar w={i ? '58%' : '70%'} h={11} />
            </div>
            <Bar w={58} h={28} r="10px 7px 9px 8px" />
          </div>
        ))}
        <Bar w={112} h={17} r="8px 6px 9px 7px" />
      </div>

      {/* everything posted — the wall, three across, the way the real grid sits */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gridAutoRows: tile,
          gap: 3,
          background: C.page,
          borderTop: `1px solid ${C.hairline}`,
        }}
      >
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            style={{
              position: 'relative',
              gridRow: i === 0 ? 'span 2' : 'span 1',
              outline: `1px solid ${C.hairline}`,
              outlineOffset: -1,
              overflow: 'hidden',
            }}
          >
            {i === 0 && <ScribbleFill loading opacity={narrow ? 0.34 : 0.4} />}
          </div>
        ))}
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ clubs --
   The heading and its button, then club cards: a 46px avatar, the name, a
   line about the last post, and the counts underneath. */

function ClubsBones() {
  return (
    <div style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Bar w={108} h={17} r="9px 7px 8px 6px" />
        <div style={{ marginLeft: 'auto' }}>
          <Bar w={96} h={34} r="12px 9px 11px 10px" />
        </div>
      </div>

      {[0, 1, 2].map((i) => (
        <div
          key={i}
          style={{
            border: `1.5px solid ${C.quiet}`,
            borderRadius: i % 2 ? '13px 18px 14px 16px' : '18px 13px 16px 14px',
            background: i < 2 ? 'rgba(255,255,255,.5)' : 'none',
            padding: 18,
            display: 'grid',
            gridTemplateColumns: '46px 1fr',
            gap: 14,
          }}
        >
          <Square size={46} r="15px 11px 14px 12px" />
          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Bar w={i === 1 ? 104 : 142} h={16} r="9px 7px 8px 6px" />
              <div style={{ marginLeft: 'auto' }}>
                <Bar w={62} h={24} r="10px 7px 9px 8px" />
              </div>
            </div>
            <Bar w={i === 2 ? '52%' : '82%'} h={12} />
            <div style={{ display: 'flex', gap: 8 }}>
              <Bar w={54} h={11} />
              <Bar w={44} h={11} />
              <Bar w={62} h={11} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- profile --
   The banner, the 84px avatar hanging off it, the name and the bio, the four
   tabs, then posts. The banner is a flat fill rather than the real screen's
   scribble: two scribbles drawing at once on one screen is a fidget. */

function ProfileBones({ narrow }: { narrow: boolean }) {
  return (
    <>
      <div style={{ height: 132, background: C.wash, borderBottom: `1px solid ${C.hairline}` }} />

      <div style={{ padding: '0 22px 18px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ marginTop: -42, flex: 'none' }}>
            <div
              style={{
                width: 84,
                height: 84,
                background: C.hairlineSoft,
                border: `3px solid ${C.page}`,
                borderRadius: '26px 20px 24px 22px',
              }}
            />
          </div>
          <div style={{ display: 'flex', gap: 9, paddingTop: 14 }}>
            <Bar w={40} h={40} r="10px 13px 11px 12px" />
            <Bar w={96} h={40} r="13px 10px 12px 11px" />
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 9, marginTop: 12 }}>
          <Bar w={186} h={22} r="10px 8px 9px 7px" />
          <Bar w={116} h={13} />
          <Bar w="78%" h={12} />
          <div style={{ display: 'flex', gap: 14, marginTop: 4 }}>
            <Bar w={72} h={12} />
            <Bar w={84} h={12} />
            <Bar w={66} h={12} />
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', borderBottom: `1px solid ${C.hairline}` }}>
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            style={{
              flex: 1,
              display: 'grid',
              placeItems: 'center',
              padding: '12px 0 14px',
              borderBottom: `3px solid ${i === 0 ? C.quiet : 'rgba(173,173,173,.35)'}`,
            }}
          >
            <Bar w={i === 1 ? 52 : 44} h={14} />
          </div>
        ))}
      </div>

      <PostsBones narrow={narrow} composer={false} />
    </>
  );
}

/* ------------------------------------------------------------------- post --
   One post at full width, then the reply box and a couple of comments. */

function PostBones({ narrow }: { narrow: boolean }) {
  const pad = narrow ? 12 : 22;

  return (
    <>
      <div
        style={{
          padding: `${narrow ? 13 : 22}px ${pad}px`,
          borderBottom: `1px solid ${C.hairline}`,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Square size={narrow ? 34 : 46} r="15px 11px 14px 12px" />
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 7 }}>
            <Bar w={142} h={15} r="9px 7px 8px 6px" />
            <Bar w={88} h={11} />
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Bar w="100%" h={14} />
          <Bar w="94%" h={14} />
          <Bar w="61%" h={14} />
        </div>
        <MediaBox height={narrow ? 210 : 266} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 22, height: 44 }}>
          <Bar w={26} h={13} r="8px 6px 7px 5px" />
          <Bar w={26} h={13} r="6px 8px 5px 7px" />
          <Bar w={26} h={13} r="8px 5px 7px 6px" />
          <div style={{ marginLeft: 'auto' }}>
            <Bar w={14} h={15} r="6px 4px 5px 4px" />
          </div>
        </div>
      </div>

      <div style={{ padding: `14px ${pad}px`, borderBottom: `1px solid ${C.hairline}` }}>
        <Bar w="100%" h={46} r="17px 13px 16px 14px" />
      </div>

      {[0, 1].map((i) => (
        <div
          key={i}
          style={{
            display: 'grid',
            gridTemplateColumns: '34px 1fr',
            gap: 11,
            padding: `14px ${pad}px`,
            borderBottom: `1px solid ${C.hairline}`,
          }}
        >
          <Square size={34} r="12px 9px 13px 10px" />
          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 7 }}>
            <Bar w={i ? 92 : 118} h={13} />
            <Bar w={i ? '58%' : '84%'} h={12} />
          </div>
        </div>
      ))}
    </>
  );
}

/* ---------------------------------------------------------- notifications --
   A 28px icon column, a 40px avatar, then the line and its excerpt. */

function NoticeBones() {
  return (
    <>
      {[0, 1, 2, 3, 4].map((i) => (
        <div
          key={i}
          style={{
            display: 'grid',
            gridTemplateColumns: '28px 40px 1fr',
            gap: 12,
            alignItems: 'start',
            padding: '16px 22px',
            borderBottom: `1px solid ${C.hairline}`,
            background: i < 2 ? 'rgba(255,255,255,.42)' : 'none',
          }}
        >
          <div style={{ display: 'grid', placeItems: 'center', height: 40 }}>
            <Bar w={20} h={20} r="7px 5px 6px 5px" />
          </div>
          <Square size={40} r="14px 11px 13px 12px" />
          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 7, paddingTop: 3 }}>
            <Bar w={['72%', '58%', '84%', '64%', '77%'][i]} h={14} />
            {i % 2 === 0 && <Bar w="46%" h={11} />}
          </div>
        </div>
      ))}
    </>
  );
}

/* --------------------------------------------------------------- messages --
   Two panes on a desktop: the list of chats and the empty right-hand side.
   On a phone there is only the list, which is what the real screen shows. */

function MessagesBones({ phone }: { phone: boolean }) {
  const list = (
    <div
      style={{
        width: phone ? '100%' : '30%',
        flex: 'none',
        borderRight: phone ? 'none' : `1px solid ${C.hairline}`,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          minHeight: 60,
          padding: '9px 14px',
          borderBottom: `1px solid ${C.hairline}`,
        }}
      >
        <Bar w={64} h={15} r="9px 7px 8px 6px" />
        <div style={{ marginLeft: 'auto' }}>
          <Bar w={82} h={34} r="12px 9px 11px 10px" />
        </div>
      </div>

      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          style={{
            display: 'grid',
            gridTemplateColumns: phone ? '44px 1fr' : '38px 1fr',
            gap: 12,
            padding: phone ? '16px 18px' : '14px 16px',
            borderBottom: `1px solid ${C.hairline}`,
            background: i === 0 ? 'rgba(255,255,255,.4)' : 'none',
          }}
        >
          <Square size={phone ? 44 : 38} r="14px 11px 15px 12px" />
          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 7 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Bar w={i % 2 ? 76 : 98} h={14} r="9px 7px 8px 6px" />
              <div style={{ marginLeft: 'auto' }}>
                <Bar w={24} h={11} />
              </div>
            </div>
            <Bar w={['84%', '62%', '73%', '55%'][i]} h={12} />
          </div>
        </div>
      ))}
    </div>
  );

  if (phone) return list;

  return (
    <div style={{ display: 'flex', alignItems: 'stretch', minHeight: 0, flex: 1, height: '100%' }}>
      {list}
      <div style={{ flex: 1, minWidth: 0, display: 'grid', placeItems: 'center', padding: 40 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <Bar w={46} h={46} r="16px 12px 15px 13px" />
          <Bar w={104} h={14} />
          <Bar w={168} h={11} />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------- todo --
   The add row, then the club headings with their checkable lines. */

function TodoBones() {
  return (
    <div style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <Bar w="100%" h={46} r="16px 12px 15px 13px" />

      {[0, 1].map((g) => (
        <div key={g} style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: g ? 14 : 4 }}>
          <Bar w={g ? 96 : 128} h={15} r="9px 7px 8px 6px" />
          {[0, 1, 2].slice(0, g ? 2 : 3).map((i) => (
            <div
              key={i}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '14px 16px',
                border: `1.5px solid ${C.quiet}`,
                borderRadius: i % 2 ? '11px 14px 12px 13px' : '14px 11px 13px 12px',
              }}
            >
              <Bar w={22} h={22} r="8px 6px 9px 7px" />
              <Bar w={['68%', '44%', '57%'][i]} h={13} />
              <div style={{ marginLeft: 'auto' }}>
                <Bar w={52} h={11} />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------- logs and files --
   Both are a flat run of rows with an icon, a title and a line under it. */

function ListBones() {
  return (
    <>
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          style={{
            display: 'grid',
            gridTemplateColumns: '40px 1fr',
            gap: 14,
            padding: '16px 22px',
            borderBottom: `1px solid ${C.hairline}`,
          }}
        >
          <Square size={40} r="13px 10px 14px 11px" />
          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Bar w={['58%', '44%', '66%', '51%'][i]} h={14} />
            <Bar w={['82%', '70%', '38%', '76%'][i]} h={11} />
          </div>
        </div>
      ))}
    </>
  );
}

/* ------------------------------------------------- settings and privacy --
   Bordered sections with a heading and rows inside them. */

function SectionBones() {
  return (
    <div style={{ padding: '18px 22px 60px', display: 'flex', flexDirection: 'column', gap: 22 }}>
      {[3, 2, 1].map((rows, s) => (
        <div
          key={s}
          style={{
            border: `1.5px solid ${C.quiet}`,
            borderRadius: s % 2 ? '13px 18px 14px 16px' : '18px 13px 16px 14px',
            padding: '16px 18px',
            background: C.tint1,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 4 }}>
            <Bar w={18} h={18} r="6px 5px 7px 5px" />
            <Bar w={s === 0 ? 104 : 78} h={17} r="9px 7px 8px 6px" />
          </div>
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 44 }}>
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <Bar w={i % 2 ? 92 : 124} h={14} />
                <Bar w={i % 2 ? '64%' : '48%'} h={11} />
              </div>
              <Bar w={58} h={13} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
