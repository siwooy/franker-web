import { PostCard } from '@/components/feed/PostCard';
import { Btn, EmptyCard } from '@/components/primitives/Controls';
import { savedPosts, useFranker } from '@/state/store';

/** the posts you bookmarked — x's bookmarks, kept private to you */
export function SavedScreen() {
  const { data, actions } = useFranker();
  const posts = savedPosts(data);

  /* signed out never reaches here — App hands this screen to `SignedOut` */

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
      <div style={{ height: 40 }} />
    </div>
  );
}
