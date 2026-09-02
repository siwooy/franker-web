import { PostCard } from '@/components/feed/PostCard';
import { Btn, EmptyCard } from '@/components/primitives/Controls';
import { savedPosts, useFranker } from '@/state/store';
import { C } from '@/styles/theme';

/** the posts you bookmarked — x's bookmarks, kept private to you */
export function SavedScreen() {
  const { data, actions, mode } = useFranker();
  const posts = savedPosts(data);

  if (mode === 'server' && !data.meId) {
    return (
      <EmptyCard
        title="you're looking around"
        note="sign in and the posts you save are kept here, on every device."
        action={<Btn onClick={actions.openMe}>say who you are</Btn>}
      />
    );
  }

  if (!posts.length) {
    return (
      <EmptyCard
        title="nothing saved yet"
        note="the bookmark under a post keeps it here. only you can see what you saved."
        action={<Btn onClick={() => actions.go('feed')}>back to the feed</Btn>}
      />
    );
  }

  return (
    <div>
      {posts.map((p) => (
        <PostCard key={p.id} post={p} />
      ))}
      <div style={{ padding: '26px 22px 60px', textAlign: 'center', fontSize: 13, fontWeight: 700, color: C.quietText }}>
        that's everything you saved
      </div>
    </div>
  );
}
