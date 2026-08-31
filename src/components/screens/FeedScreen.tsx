import { Composer } from '@/components/feed/Composer';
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

export function FeedScreen() {
  const { data, ui, actions } = useFranker();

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
            that's everything your clubs posted this term
          </div>
        </div>
      )}
    </div>
  );
}
