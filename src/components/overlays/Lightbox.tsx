import { useEffect, type MouseEvent } from 'react';
import { Icon } from '@/components/icons/Icon';
import { PhotoFill, VideoStage } from '@/components/feed/Media';
import { Avatar } from '@/components/primitives/Avatar';
import { ME } from '@/data/types';
import { n, names, since } from '@/lib/format';
import { Hover } from '@/lib/hover';
import { clubById, mediaList, personById, useFranker } from '@/state/store';
import { C, EASE } from '@/styles/theme';

const PAGE_QUIET = 'rgba(233,233,233,.72)';

/** full-bleed media over a dimmed page — the only dark surface in franker */
export function Lightbox() {
  const { data, ui, actions } = useFranker();
  const open = ui.lightbox !== null;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') actions.closeLightbox();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, actions]);

  if (!open) return null;

  const source = ui.lbList.length ? ui.lbList : mediaList(data);
  if (!source.length) return null;
  const at = (((ui.lightbox as number) % source.length) + source.length) % source.length;
  const item = source[at];
  const post = data.posts.find((p) => p.id === item.postId);
  const club = clubById(data, item.clubId);
  const stop = (e: MouseEvent) => e.stopPropagation();
  const liked = !!post?.likes.includes(ME);
  const boosted = !!post?.boosts.includes(ME);

  return (
    <div
      onClick={actions.closeLightbox}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 70,
        background: 'rgba(68,68,68,.82)',
        backdropFilter: 'blur(6px)',
        display: 'grid',
        placeItems: 'center',
        padding: 40,
        cursor: 'pointer',
        overflow: 'auto',
        animation: `frankerFadeIn .25s ${EASE.settle} both`,
      }}
    >
      <div style={{ maxWidth: 820, width: '100%', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div
          onClick={item.kind === 'video' ? stop : undefined}
          style={{
            position: 'relative',
            height: '66vh',
            background: C.page,
            borderRadius: '18px 13px 16px 14px',
            overflow: 'hidden',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          {item.kind === 'photo' ? (
            <PhotoFill fileId={item.fileId} label={item.caption} />
          ) : (
            <VideoStage fileId={item.fileId} label={item.caption} large />
          )}

          <span
            style={{
              position: 'absolute',
              right: 14,
              top: 14,
              fontSize: 12,
              fontWeight: 800,
              color: C.ink,
              background: 'rgba(233,233,233,.6)',
              backdropFilter: 'blur(7px)',
              padding: '6px 11px',
              borderRadius: '10px 8px 9px 7px',
            }}
          >
            {at + 1} / {source.length}
          </span>
        </div>

        <div onClick={stop} style={{ display: 'flex', flexDirection: 'column', gap: 11, cursor: 'default' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Avatar
              name={club?.name || ''}
              club
              fileId={club?.avatarId}
              size={36}
              radius="13px 10px 12px 11px"
              bg={C.page}
              title={club?.name}
              onClick={(e) => {
                e.stopPropagation();
                actions.closeLightbox();
                actions.openProfile(item.clubId, true);
              }}
              style={{ color: C.ink }}
            />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => {
                    actions.closeLightbox();
                    actions.openProfile(item.clubId, true);
                  }}
                  style={{
                    border: 'none',
                    background: 'none',
                    padding: 0,
                    fontFamily: 'inherit',
                    fontSize: 16,
                    fontWeight: 800,
                    color: C.page,
                    cursor: 'pointer',
                  }}
                >
                  {club?.name}
                </button>
                {post && (
                  <span style={{ fontSize: 13, color: 'rgba(233,233,233,.62)' }}>
                    · {since(post.createdAt)}
                  </span>
                )}
              </div>
              <div
                style={{
                  fontSize: 13,
                  color: 'rgba(233,233,233,.62)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {post
                  ? names(
                      post.personIds.slice(0, 2).map((id) => personById(data, id)?.name || ''),
                      Math.max(0, post.personIds.length - 2),
                    )
                  : ''}
              </div>
            </div>
            <StepButton onClick={() => actions.stepLightbox(-1, source.length)} radius="12px 9px 11px 10px">
              previous
            </StepButton>
            <StepButton onClick={() => actions.stepLightbox(1, source.length)} radius="10px 12px 9px 11px">
              next
            </StepButton>
          </div>

          {!!post?.text && (
            <div style={{ fontSize: 16, lineHeight: 1.5, color: C.page, textWrap: 'pretty', maxWidth: 640 }}>
              {post.text}
            </div>
          )}

          {!!item.caption && (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginLeft: 3 }}>
              <Icon
                name="caption"
                size={15}
                stroke={1.7}
                color="rgba(233,233,233,.5)"
                style={{ flex: 'none', marginTop: 2 }}
              />
              <div style={{ fontSize: 13, color: PAGE_QUIET, lineHeight: 1.45 }}>{item.caption}</div>
            </div>
          )}

          {post && (
            <div
              style={{
                display: 'flex',
                gap: 6,
                flexWrap: 'wrap',
                borderTop: '1px solid rgba(233,233,233,.22)',
                paddingTop: 8,
              }}
            >
              <DarkAction
                onClick={() => {
                  actions.closeLightbox();
                  actions.openPost(post.id);
                }}
                color={PAGE_QUIET}
              >
                <Icon name="reply" size={18} />
                {n(post.comments.length)}
              </DarkAction>
              <DarkAction onClick={() => actions.toggleBoost(post.id)} color={boosted ? C.page : PAGE_QUIET}>
                <Icon name="boost" size={18} />
                {n(post.boosts.length)}
              </DarkAction>
              <DarkAction onClick={() => actions.toggleLike(post.id)} color={liked ? C.page : PAGE_QUIET}>
                <Icon name="like" size={18} fill={liked ? C.page : 'none'} />
                {n(post.likes.length)}
              </DarkAction>
              <DarkAction
                onClick={() => {
                  actions.closeLightbox();
                  actions.openShare(post.id);
                }}
                color={PAGE_QUIET}
              >
                <Icon name="share" size={18} />
              </DarkAction>
              <StepButton
                onClick={() => {
                  actions.closeLightbox();
                  actions.openPost(post.id);
                }}
                radius="11px 8px 10px 9px"
                style={{ marginLeft: 'auto' }}
              >
                open post
              </StepButton>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StepButton({
  children,
  onClick,
  radius,
  style,
}: {
  children: React.ReactNode;
  onClick: () => void;
  radius: string;
  style?: React.CSSProperties;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      style={{
        flex: 'none',
        border: '1.5px solid rgba(233,233,233,.55)',
        background: 'none',
        color: C.page,
        fontFamily: 'inherit',
        fontSize: 13,
        fontWeight: 800,
        padding: '9px 15px',
        borderRadius: radius,
        cursor: 'pointer',
        ...style,
      }}
    >
      {children}
    </button>
  );
}

function DarkAction({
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
      onClick={(e: MouseEvent) => {
        e.stopPropagation();
        onClick();
      }}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        border: 'none',
        background: 'none',
        color,
        fontFamily: 'inherit',
        fontSize: 14,
        fontWeight: 700,
        padding: '6px 8px',
        borderRadius: '10px 8px 9px 11px',
        cursor: 'pointer',
        transition: `color .35s ${EASE.scribble}`,
      }}
      hoverStyle={{ color: C.page }}
    >
      {children}
    </Hover>
  );
}
