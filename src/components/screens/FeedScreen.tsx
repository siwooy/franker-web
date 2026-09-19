import { Composer } from '@/components/feed/Composer';
import { ScribbleFill } from '@/components/feed/Media';
import { PostCard } from '@/components/feed/PostCard';
import { Btn, EmptyCard } from '@/components/primitives/Controls';
import type { Data, Post } from '@/data/types';
import { clubById, personById, useFranker } from '@/state/store';
import { C } from '@/styles/theme';

/** the query in the rail filters the feed on club, text and contributors */
export function matchesQuery(data: Data, p: Post, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const club = clubById(data, p.clubId)?.name || '';
  const who = p.personIds.map((id) => personById(data, id)?.name || '').join(' ');
  return `${club} ${p.text} ${who}`.toLowerCase().includes(q);
}

/** one quiet fill standing in for a run of text */
function Bar({ w, h = 12, r = '7px 5px 6px 5px' }: { w: number | string; h?: number; r?: string }) {
  return <div style={{ width: w, height: h, flex: 'none', background: C.hairlineSoft, borderRadius: r }} />;
}

/**
 * The loading state: posts, in outline.
 *
 * It used to be two bare boxes with a scribble in each, which said "an image
 * is coming" rather than "the feed is coming". This is the shape of a
 * PostCard — avatar, the club line, a couple of lines of writing, the media
 * box, the row of actions — and it is built from PostCard's own measurements
 * (`narrow`, `pad`, `av`, `colGap`, the media heights) so that when the real
 * posts arrive they are the same size and nothing moves.
 *
 * The scribble keeps the media box, which is where the handoff's draw-in
 * belongs; the rest holds still so the one moving thing is the one that is
 * meant to move.
 */
export function LoadingPlate() {
  const { vw } = useFranker();
  const narrow = vw < 560;
  const pad = narrow ? 12 : 22;
  const av = narrow ? 34 : 46;
  const colGap = narrow ? 9 : 14;
  const media = narrow ? 205 : 240;

  return (
    <div aria-busy="true" aria-label="loading the feed">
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
          <div
            style={{
              width: av,
              height: av,
              background: C.hairlineSoft,
              borderRadius: '15px 11px 14px 12px',
            }}
          />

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
            {i === 0 && (
              <div
                style={{
                  position: 'relative',
                  height: media,
                  border: `1.5px solid ${C.quiet}`,
                  borderRadius: '16px 12px 15px 13px',
                  overflow: 'hidden',
                }}
              >
                <ScribbleFill loading opacity={0.4} />
              </div>
            )}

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
    </div>
  );
}

export function FeedScreen() {
  const { data, ui, actions } = useFranker();

  if (ui.booting) return <LoadingPlate />;

  const posts = data.posts
    .filter((p) => ui.tab !== 'your clubs' || data.follows.includes(p.clubId))
    .filter((p) => matchesQuery(data, p, ui.query));

  return (
    <div>
      <Composer />

      {posts.length === 0 ? (
        data.posts.length === 0 ? (
          <EmptyCard
            title="nothing here yet"
            note="post what your club got up to — a photo, a clip, an activity log or an attachment."
            action={data.clubs.length ? <Btn onClick={actions.goPost}>write the first one</Btn> : undefined}
          />
        ) : (
          <EmptyCard
            title={ui.query ? 'nothing matches that' : 'nothing in your clubs yet'}
            note={
              ui.query
                ? 'try a club name, a word from a post, or a member.'
                : 'follow a club, or post something to one of yours.'
            }
          />
        )
      ) : (
        <div>
          {posts.map((p) => (
            <PostCard key={p.id} post={p} />
          ))}
          {/* no sign-off line: the list ending is what says the list has ended.
              the space is still here so the last post clears the phone bar. */}
          <div style={{ height: 40 }} />
        </div>
      )}
    </div>
  );
}
