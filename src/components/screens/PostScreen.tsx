import { useEffect, useRef, type MouseEvent } from 'react';
import { RichText } from '@/components/primitives/RichText';
import { Dropdown } from '@/components/primitives/Dropdown';
import { Icon } from '@/components/icons/Icon';
import { PostCard } from '@/components/feed/PostCard';
import { Avatar } from '@/components/primitives/Avatar';
import { EmptyCard } from '@/components/primitives/Controls';
import { Count } from '@/components/primitives/Count';
import { LinkCard } from '@/components/feed/LinkCard';
import { firstLink } from '@/lib/links';
import { isAdminOf } from '@/lib/derive';
import { since } from '@/lib/format';
import { Hover } from '@/lib/hover';
import { closeSlot, pop, useArrival } from '@/lib/motion';
import { commentLink } from '@/lib/route';
import { clubById, personById, useFranker } from '@/state/store';
import type { Comment, Post } from '@/data/types';
import { C, EASE } from '@/styles/theme';

/**
 * one post, its stamp, and everything said underneath it
 *
 * Replies nest exactly one level. A reply to a reply joins the same run rather
 * than starting a third column, because the alternative on a 360px phone is a
 * conversation that walks off the right edge after four turns.
 */
export function PostScreen() {
  const { data, ui } = useFranker();
  const post = data.posts.find((p) => p.id === ui.openPost);
  const here = post?.id;

  /* /post/<id>#c<comment> is handed out by copy link and by the share sheet,
     so it has to arrive somewhere. waits for the comments to be on the page,
     which on a cold load is a fetch away. */
  useEffect(() => {
    const want = location.hash.slice(1);
    if (!here || !want.startsWith('c')) return;
    const el = document.getElementById(want);
    el?.scrollIntoView({ block: 'center' });
  }, [here, post?.comments.length]);

  if (!post) {
    return <EmptyCard title="post not found" note="it was deleted, or the link is out of date." />;
  }

  /* a comment whose parent is gone — or points at something not on this post —
     is shown at the top level rather than hidden */
  const byId = new Map(post.comments.map((k) => [k.id, k]));
  const roots = post.comments.filter((k) => !k.parentId || !byId.has(k.parentId));
  const repliesTo = (id: string) => post.comments.filter((k) => k.parentId === id);

  return (
    <div>
      <PostCard post={post} />
      {roots.map((k) => (
        <div key={k.id}>
          <Said post={post} comment={k} />
          {repliesTo(k.id).map((r) => (
            <Said key={r.id} post={post} comment={r} inset />
          ))}
        </div>
      ))}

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

/** one remark, whoever it was made by and whatever can be done to it */
function Said({ post, comment: k, inset }: { post: Post; comment: Comment; inset?: boolean }) {
  const { data, ui, actions } = useFranker();
  const my = data.meId || '';
  const who = personById(data, k.personId);
  /* a comment made in a club's name shows the club; the account behind it is
     still named, quietly, because a hat is not a disguise */
  const hat = k.asClubId ? clubById(data, k.asClubId) : undefined;
  const liked = !!my && k.likes.includes(my);
  const boosted = !!my && k.boosts.includes(my);
  const answering = ui.replyTo === k.id;
  const menuBtn = useRef<HTMLElement>(null);
  const rowRef = useRef<HTMLElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  /* your reply flies in from the reply box; anybody else's opens a slot */
  useArrival(k.id, rowRef, { kind: `comment:${post.id}`, text: () => textRef.current });

  /* your own, or a club's whose page this is and which you run */
  const mine = !!my && k.personId === my;
  const canRemove = mine || isAdminOf(data, post.clubId);

  const close = () => actions.setUi({ commentMenu: null });
  const menu = [
    ...(hat
      ? [{ label: `open ${hat.name}`, run: () => { close(); actions.openProfile(hat.id, true); } }]
      : who
        ? [{ label: `open ${who.name}`, run: () => { close(); actions.openProfile(who.id); } }]
        : []),
    {
      label: 'copy link',
      run: () => {
        navigator.clipboard?.writeText(commentLink(post.id, k.id)).catch(() => undefined);
        close();
        actions.flash('link copied');
      },
    },
    ...(canRemove
      ? [
          {
            label: 'delete comment',
            run: () => {
              close();
              /* a comment at the top of a run takes its replies with it, so
                 the whole run folds; a reply folds on its own */
              const row = rowRef.current;
              closeSlot(inset ? row : (row?.parentElement as HTMLElement | null)).then(() =>
                actions.deleteComment(post.id, k.id),
              );
            },
          },
        ]
      : []),
  ];

  return (
    <Hover
      as="article"
      ref={rowRef}
      id={`c${k.id}`}
      style={{
        display: 'grid',
        gridTemplateColumns: inset ? '34px 1fr' : '40px 1fr',
        gap: 13,
        padding: inset ? '14px 22px 14px 52px' : '18px 22px',
        borderBottom: `1px solid ${C.hairline}`,
        background: answering ? C.tint2 : undefined,
        transition: `background .35s ${EASE.scribble}`,
      }}
      hoverStyle={{ background: answering ? C.tint2 : C.tint1 }}
    >
      <Avatar
        name={hat?.name || who?.name || ''}
        club={!!hat}
        fileId={hat?.avatarId || who?.avatarId}
        size={inset ? 34 : 40}
        radius="14px 11px 15px 12px"
        title={hat?.name || who?.name}
        onClick={() => (hat ? actions.openProfile(hat.id, true) : who && actions.openProfile(who.id))}
      />
      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
          <Hover
            as="button"
            type="button"
            onClick={() =>
              hat ? actions.openProfile(hat.id, true) : who && actions.openProfile(who.id)
            }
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
            {hat?.name || who?.name || 'someone'}
          </Hover>
          {hat ? (
            <span style={{ fontSize: 14, color: C.quietText }}>by {who?.name || 'a member'}</span>
          ) : (
            !!who?.role && <span style={{ fontSize: 14, color: C.quietText }}>{who.role}</span>
          )}
          <span style={{ fontSize: 14, color: C.quietText }}>· {since(k.createdAt)}</span>
        </div>

        <div ref={textRef} style={{ fontSize: 16, lineHeight: 1.5, marginTop: 3, textWrap: 'pretty' }}>
          <RichText text={k.text} />
        </div>
        {!!firstLink(k.text) && (
          <div style={{ marginTop: 8 }}>
            <LinkCard url={firstLink(k.text)!} inset />
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginTop: 9 }}>
          <CommentAction
            label={liked ? 'unlike' : 'like'}
            onClick={() => actions.toggleCommentLike(post.id, k.id)}
            pops={!liked}
            color={liked ? C.ink : C.quiet}
          >
            <Icon name="like" size={16} fill={liked ? C.ink : 'none'} />
            <Count n={k.likes.length} blank />
          </CommentAction>

          <CommentAction
            label={answering ? 'stop replying' : 'reply'}
            onClick={() => actions.replyToComment(answering ? null : k.id)}
            color={answering ? C.ink : C.quiet}
          >
            <Icon name="reply" size={16} />
            {answering ? 'replying' : 'reply'}
          </CommentAction>

          <CommentAction
            label={boosted ? 'undo repost' : 'repost'}
            onClick={() => actions.toggleCommentBoost(post.id, k.id)}
            pops={!boosted}
            color={boosted ? C.ink : C.quiet}
          >
            <Icon name="boost" size={16} />
            <Count n={k.boosts.length} blank />
          </CommentAction>

          <CommentAction
            label="share"
            onClick={() => actions.openShare(post.id, k.id)}
            color={C.quiet}
          >
            <Icon name="share" size={16} />
          </CommentAction>

          <div style={{ marginLeft: 'auto' }}>
            <CommentAction
              ref={menuBtn}
              label="more"
              onClick={() => actions.toggleCommentMenu(k.id)}
              color={ui.commentMenu === k.id ? C.ink : C.quiet}
            >
              <Icon name="dots" size={16} />
            </CommentAction>
            <Dropdown open={ui.commentMenu === k.id} onClose={close} anchorRef={menuBtn}>
              {menu.map((a) => (
                <Hover
                  key={a.label}
                  as="button"
                  type="button"
                  role="menuitem"
                  onClick={(e: MouseEvent) => {
                    e.stopPropagation();
                    a.run();
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    minHeight: 44,
                    textAlign: 'left',
                    border: 'none',
                    background: 'none',
                    color: C.ink,
                    fontFamily: 'inherit',
                    fontSize: 14,
                    fontWeight: 600,
                    padding: '9px 10px',
                    borderRadius: '11px 8px 10px 9px',
                    cursor: 'pointer',
                    transition: `background .3s ${EASE.scribble}`,
                  }}
                  hoverStyle={{ background: C.tint4 }}
                >
                  {a.label}
                </Hover>
              ))}
            </Dropdown>
          </div>
        </div>
      </div>
    </Hover>
  );
}

function CommentAction({
  children,
  color,
  label,
  onClick,
  pops,
  ref,
}: {
  children: React.ReactNode;
  color: string;
  label: string;
  onClick: () => void;
  /** turning this on gets the overshoot a like gets */
  pops?: boolean;
  ref?: React.Ref<HTMLElement>;
}) {
  return (
    <Hover
      ref={ref}
      as="button"
      type="button"
      aria-label={label}
      title={label}
      onClick={(e: MouseEvent) => {
        if (pops) pop((e.currentTarget as HTMLElement).querySelector('svg'));
        onClick();
      }}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 7,
        /* 44 tall and nothing wider than it needs to be: the row holds five of
           these and still has to fit a phone */
        minHeight: 44,
        border: 'none',
        background: 'none',
        color,
        fontFamily: 'inherit',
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
