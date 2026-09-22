import { RichText } from '@/components/primitives/RichText';
import { Icon } from '@/components/icons/Icon';
import { PostCard } from '@/components/feed/PostCard';
import { Avatar } from '@/components/primitives/Avatar';
import { EmptyCard } from '@/components/primitives/Controls';
import { since } from '@/lib/format';
import { Hover } from '@/lib/hover';
import { personById, useFranker } from '@/state/store';
import { C, EASE } from '@/styles/theme';

/** one post, its stamp, and everything said underneath it */
export function PostScreen() {
  const { data, ui, actions } = useFranker();
  const post = data.posts.find((p) => p.id === ui.openPost);

  if (!post) {
    return <EmptyCard title="post not found" note="it was deleted, or the link is out of date." />;
  }

  return (
    <div>
      <PostCard post={post} />
      {post.comments.map((k) => {
        const who = personById(data, k.personId);
        const liked = !!data.meId && k.likes.includes(data.meId);
        return (
          <Hover
            key={k.id}
            as="article"
            style={{
              display: 'grid',
              gridTemplateColumns: '40px 1fr',
              gap: 13,
              padding: '18px 22px',
              borderBottom: `1px solid ${C.hairline}`,
              transition: `background .35s ${EASE.scribble}`,
            }}
            hoverStyle={{ background: C.tint1 }}
          >
            <Avatar
              name={who?.name || ''}
              fileId={who?.avatarId}
              size={40}
              radius="14px 11px 15px 12px"
              title={who?.name}
              onClick={() => who && actions.openProfile(who.id)}
            />
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                <Hover
                  as="button"
                  type="button"
                  onClick={() => who && actions.openProfile(who.id)}
                  style={{
                    border: 'none',
                    background: 'none',
                    padding: 0,
                    fontFamily: 'inherit',
                    fontSize: 15,
                    fontWeight: 800,
                    color: C.ink,
                    cursor: 'pointer',
                    transition: `color .35s ${EASE.scribble}`,
                  }}
                  hoverStyle={{ color: C.soft }}
                >
                  {who?.name || 'someone'}
                </Hover>
                {!!who?.role && <span style={{ fontSize: 14, color: C.quietText }}>{who.role}</span>}
                <span style={{ fontSize: 14, color: C.quietText }}>· {since(k.createdAt)}</span>
              </div>

              <div style={{ fontSize: 16, lineHeight: 1.5, marginTop: 3, textWrap: 'pretty' }}>
                <RichText text={k.text} />
              </div>

              <div style={{ display: 'flex', gap: 24, marginTop: 9 }}>
                <CommentAction
                  onClick={() => actions.toggleCommentLike(post.id, k.id)}
                  color={liked ? C.ink : C.quiet}
                >
                  <Icon name="like" size={16} fill={liked ? C.ink : 'none'} />
                  {k.likes.length || ''}
                </CommentAction>
              </div>
            </div>
          </Hover>
        );
      })}

      {/* the sign-off after the last comment is gone; the prompt when there are
          none stays, because that one is asking for something */}
      {post.comments.length ? (
        <div style={{ height: 40 }} />
      ) : (
        <div
          style={{
            padding: '26px 22px 40px',
            textAlign: 'center',
            fontSize: 13,
            fontWeight: 700,
            color: C.quietText,
          }}
        >
          no comments yet — say something
        </div>
      )}
    </div>
  );
}

function CommentAction({
  children,
  color,
  onClick,
}: {
  children: React.ReactNode;
  color: string;
  onClick: () => void;
}) {
  return (
    <Hover
      as="button"
      type="button"
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 7,
        border: 'none',
        background: 'none',
        color,
        fontSize: 13,
        fontWeight: 700,
        padding: 0,
        cursor: 'pointer',
        transition: `color .35s ${EASE.scribble}`,
      }}
      hoverStyle={{ color: C.ink }}
    >
      {children}
    </Hover>
  );
}
