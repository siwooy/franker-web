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

/** the design's loading state: a marker scribble drawing itself in, and a line that says so */
export function LoadingPlate({ note = 'scribbling the feed in…' }: { note?: string }) {
  return (
    <div style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
      {[0, 1].map((i) => (
        <div
          key={i}
          style={{
            position: 'relative',
            height: i ? 120 : 180,
            border: `1.5px solid ${C.quiet}`,
            borderRadius: i ? '13px 16px 12px 15px' : '16px 12px 15px 13px',
            overflow: 'hidden',
          }}
        >
          <ScribbleFill loading opacity={0.4} />
        </div>
      ))}
      <div style={{ fontSize: 13, fontWeight: 700, color: C.quietText, textAlign: 'center', padding: 8 }}>{note}</div>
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
          <div
            style={{
              padding: '26px 22px 60px',
              textAlign: 'center',
              fontSize: 13,
              fontWeight: 700,
              color: C.quietText,
            }}
          >
            {data.meId
              ? "that's everything your clubs posted this term"
              : "that's everything the school posted this term"}
          </div>
        </div>
      )}
    </div>
  );
}
