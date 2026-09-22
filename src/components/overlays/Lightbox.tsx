import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { Icon } from '@/components/icons/Icon';
import { PhotoFill, VideoStage } from '@/components/feed/Media';
import { Avatar } from '@/components/primitives/Avatar';
import { n, names, since } from '@/lib/format';
import { Hover } from '@/lib/hover';
import { clubById, mediaList, personById, useFranker } from '@/state/store';
import { C, EASE } from '@/styles/theme';

/** on black, only two values read: the page grey and a dimmer version of it */
const ON_BLACK = C.page;
const ON_BLACK_QUIET = 'rgba(233,233,233,.66)';

/**
 * A picture, at the size of the screen.
 *
 * It used to be a 66vh card on a grey scrim with 40px of padding all round and
 * two text buttons in the top-right corner to step with. On a desktop that was
 * a picture in a frame; on a phone it was a postage stamp with 80px of the
 * width given to padding, a light-grey card behind a portrait photo, and no
 * way to move but two small words.
 *
 * Now: black, edge to edge, the picture `contain`ed so none of it is cropped,
 * and the chrome laid over it rather than stacked under it. Swipe to move,
 * swipe down to close, tap the picture to put the chrome away. The two bars
 * sit on gradients because a caption over a white photograph has to stay
 * legible without a panel behind it.
 */
export function Lightbox() {
  const { data, ui, actions, vw } = useFranker();
  const open = ui.lightbox !== null;
  const phone = vw < 720;
  const [bare, setBare] = useState(false);
  const drag = useRef<{ x: number; y: number; on: boolean } | null>(null);
  const [slide, setSlide] = useState(0);

  useEffect(() => {
    if (!open) return;
    setBare(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') actions.closeLightbox();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, actions]);

  const source = ui.lbList.length ? ui.lbList : mediaList(data);

  /* arrows step, and the list length has to be in scope to say by how much */
  useEffect(() => {
    if (!open || !source.length) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') actions.stepLightbox(-1, source.length);
      if (e.key === 'ArrowRight') actions.stepLightbox(1, source.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, actions, source.length]);

  if (!open || !source.length) return null;

  const at = (((ui.lightbox as number) % source.length) + source.length) % source.length;
  const item = source[at];
  const post = data.posts.find((p) => p.id === item.postId);
  const club = clubById(data, item.clubId);
  const stop = (e: MouseEvent) => e.stopPropagation();
  const my = data.meId || '';
  const liked = !!post?.likes.includes(my);
  const boosted = !!post?.boosts.includes(my);
  const many = source.length > 1;

  /* A drag is a step if it went mostly sideways and far enough, a close if it
     went mostly down. Anything shorter is a tap, which puts the chrome away —
     the gesture people already expect from a photo viewer. */
  const down = (e: PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, on: true };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d?.on) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > Math.abs(e.clientY - d.y)) setSlide(dx);
  };
  const up = (e: PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    setSlide(0);
    if (!d?.on) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) {
      actions.stepLightbox(dx < 0 ? 1 : -1, source.length);
      return;
    }
    if (dy > 110 && Math.abs(dy) > Math.abs(dx)) {
      actions.closeLightbox();
      return;
    }
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) setBare((v) => !v);
  };

  const veil = (from: string) => `linear-gradient(${from}, rgba(0,0,0,.72), rgba(0,0,0,0))`;

  return (
    <div
      onClick={actions.closeLightbox}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 70,
        /* black, and only black: a photograph is the one thing in franker that
           should be looked at without the page around it */
        background: '#000',
        display: 'grid',
        gridTemplateRows: '1fr',
        overflow: 'hidden',
        animation: `frankerFadeIn .22s ${EASE.settle} both`,
      }}
    >
      {/* the picture itself, filling everything, chrome floating over it */}
      <div
        onClick={stop}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => {
          drag.current = null;
          setSlide(0);
        }}
        style={{
          position: 'relative',
          /* CSS paints a positioned box above a static one whatever the source
             order says, so this layer — relative, and transformed while a drag
             is in flight — covered the two bars and swallowed every tap meant
             for a button. The bars answer with a stacking order of their own;
             this end of it has to be written down too. */
          zIndex: 0,
          gridArea: '1 / 1',
          overflow: 'hidden',
          touchAction: 'none',
          cursor: item.kind === 'video' ? 'default' : 'zoom-out',
          transform: `translateX(${slide * 0.4}px)`,
          transition: slide ? 'none' : `transform .25s ${EASE.settle}`,
        }}
      >
        {item.kind === 'photo' ? (
          <PhotoFill fileId={item.fileId} label={item.caption} fit="contain" />
        ) : (
          <div style={{ position: 'absolute', inset: phone ? 0 : 40, display: 'grid', placeItems: 'center' }}>
            <VideoStage fileId={item.fileId} label={item.caption} large />
          </div>
        )}
      </div>

      {/* ---- top: the way out, and where you are ---- */}
      <div
        onClick={stop}
        style={{
          position: 'relative',
          zIndex: 1,
          gridArea: '1 / 1',
          alignSelf: 'start',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: phone ? '10px 12px 34px' : '14px 16px 40px',
          background: veil('to bottom'),
          opacity: bare ? 0 : 1,
          pointerEvents: bare ? 'none' : 'auto',
          transition: `opacity .25s ${EASE.settle}`,
        }}
      >
        <Round onClick={actions.closeLightbox} label="close">
          <Icon name="back" size={20} stroke={2.1} color={ON_BLACK} />
        </Round>
        {many && (
          <span
            style={{
              marginLeft: 'auto',
              fontSize: 13,
              fontWeight: 800,
              color: ON_BLACK,
              padding: '8px 12px',
              borderRadius: '11px 8px 10px 9px',
              background: 'rgba(255,255,255,.14)',
            }}
          >
            {at + 1} / {source.length}
          </span>
        )}
      </div>

      {/* ---- the two arrows, for a pointer that cannot swipe ---- */}
      {many && !phone && (
        <>
          <Side side="left" onClick={() => actions.stepLightbox(-1, source.length)} hidden={bare} />
          <Side side="right" onClick={() => actions.stepLightbox(1, source.length)} hidden={bare} />
        </>
      )}

      {/* ---- bottom: whose it is, what it says, what you can do ---- */}
      <div
        onClick={stop}
        style={{
          position: 'relative',
          zIndex: 1,
          gridArea: '1 / 1',
          alignSelf: 'end',
          display: 'flex',
          flexDirection: 'column',
          gap: 9,
          padding: phone ? '44px 14px 16px' : '52px 22px 20px',
          background: veil('to top'),
          cursor: 'default',
          opacity: bare ? 0 : 1,
          pointerEvents: bare ? 'none' : 'auto',
          transition: `opacity .25s ${EASE.settle}`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Avatar
            name={club?.name || ''}
            club
            fileId={club?.avatarId}
            size={34}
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
            <button
              type="button"
              onClick={() => {
                actions.closeLightbox();
                actions.openProfile(item.clubId, true);
              }}
              style={{
                display: 'block',
                border: 'none',
                background: 'none',
                padding: 0,
                fontFamily: 'inherit',
                fontSize: 15,
                fontWeight: 800,
                color: ON_BLACK,
                cursor: 'pointer',
                maxWidth: '100%',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {club?.name}
              {post && (
                <span style={{ color: ON_BLACK_QUIET, fontWeight: 400 }}> · {since(post.createdAt)}</span>
              )}
            </button>
            <div
              style={{
                fontSize: 12.5,
                color: ON_BLACK_QUIET,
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
        </div>

        {!!item.caption && (
          <div style={{ fontSize: 13.5, color: ON_BLACK_QUIET, lineHeight: 1.45, textWrap: 'pretty' }}>
            {item.caption}
          </div>
        )}

        {!!post?.text && !item.caption && (
          <div
            style={{
              fontSize: 14,
              lineHeight: 1.45,
              color: ON_BLACK_QUIET,
              textWrap: 'pretty',
              /* two lines of the post, not the post: the picture is the point */
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {post.text}
          </div>
        )}

        {post && (
          <div style={{ display: 'flex', alignItems: 'center', gap: phone ? 4 : 10, flexWrap: 'wrap' }}>
            <DarkAction onClick={() => actions.toggleLike(post.id)} color={liked ? ON_BLACK : ON_BLACK_QUIET}>
              <Icon name="like" size={19} fill={liked ? ON_BLACK : 'none'} />
              {n(post.likes.length)}
            </DarkAction>
            <DarkAction
              onClick={() => {
                actions.closeLightbox();
                actions.openPost(post.id);
              }}
              color={ON_BLACK_QUIET}
            >
              <Icon name="reply" size={19} />
              {n(post.comments.length)}
            </DarkAction>
            <DarkAction onClick={() => actions.toggleBoost(post.id)} color={boosted ? ON_BLACK : ON_BLACK_QUIET}>
              <Icon name="boost" size={19} />
              {n(post.boosts.length)}
            </DarkAction>
            <DarkAction
              onClick={() => {
                actions.closeLightbox();
                actions.openShare(post.id);
              }}
              color={ON_BLACK_QUIET}
            >
              <Icon name="share" size={19} />
            </DarkAction>
            <button
              type="button"
              onClick={() => {
                actions.closeLightbox();
                actions.openPost(post.id);
              }}
              style={{
                marginLeft: 'auto',
                flex: 'none',
                minHeight: 44,
                border: `1.5px solid rgba(233,233,233,.5)`,
                background: 'none',
                color: ON_BLACK,
                fontFamily: 'inherit',
                fontSize: 13,
                fontWeight: 800,
                padding: '9px 14px',
                borderRadius: '11px 8px 10px 9px',
                cursor: 'pointer',
              }}
            >
              open post
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** a 44px circle-ish button that reads on a photograph of anything */
function Round({
  children,
  onClick,
  label,
}: {
  children: React.ReactNode;
  onClick: () => void;
  label: string;
}) {
  return (
    <Hover
      as="button"
      type="button"
      aria-label={label}
      title={label}
      onClick={(e: MouseEvent) => {
        e.stopPropagation();
        onClick();
      }}
      style={{
        flex: 'none',
        display: 'grid',
        placeItems: 'center',
        width: 44,
        height: 44,
        border: 'none',
        background: 'rgba(255,255,255,.14)',
        borderRadius: '15px 11px 14px 12px',
        cursor: 'pointer',
        transition: `background .3s ${EASE.scribble}`,
      }}
      hoverStyle={{ background: 'rgba(255,255,255,.28)' }}
    >
      {children}
    </Hover>
  );
}

/** the desktop's way to step: a big target down the side, out of the picture's way */
function Side({
  side,
  onClick,
  hidden,
}: {
  side: 'left' | 'right';
  onClick: () => void;
  hidden: boolean;
}) {
  return (
    <div
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'relative',
        zIndex: 1,
        gridArea: '1 / 1',
        alignSelf: 'center',
        justifySelf: side === 'left' ? 'start' : 'end',
        padding: 16,
        opacity: hidden ? 0 : 1,
        pointerEvents: hidden ? 'none' : 'auto',
        transition: `opacity .25s ${EASE.settle}`,
      }}
    >
      <Round onClick={onClick} label={side === 'left' ? 'previous' : 'next'}>
        <Icon
          name="back"
          size={21}
          stroke={2.1}
          color={C.page}
          style={side === 'right' ? { transform: 'rotate(180deg)' } : undefined}
        />
      </Round>
    </div>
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
        justifyContent: 'center',
        gap: 7,
        minWidth: 44,
        minHeight: 44,
        border: 'none',
        background: 'none',
        color,
        fontFamily: 'inherit',
        fontSize: 14,
        fontWeight: 700,
        padding: '6px 9px',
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
