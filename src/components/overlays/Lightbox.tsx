import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { flushSync } from 'react-dom';
import { Icon } from '@/components/icons/Icon';
import { PhotoFill, VideoStage } from '@/components/feed/Media';
import { Avatar } from '@/components/primitives/Avatar';
import { Count } from '@/components/primitives/Count';
import { names, since } from '@/lib/format';
import { Hover } from '@/lib/hover';
import { EDGE, picture, warmFull } from '@/lib/images';
import { CURVE, REDUCED_MOTION, findMedia, play, pop, takeMedia, type MediaOrigin } from '@/lib/motion';
import { clubById, mediaList, personById, useFranker } from '@/state/store';
import { C, EASE } from '@/styles/theme';

/** on black, only two values read: the page grey and a dimmer version of it */
const ON_BLACK = C.page;
const ON_BLACK_QUIET = 'rgba(233,233,233,.66)';

/** the whole picture, unclipped — where every zoom ends */
const FULL = 'inset(0px 0px 0px 0px round 0px 0px 0px 0px)';

/**
 * Where a picture drawn `contain` inside `box` would sit if it were instead the
 * thumbnail at `o` — the transform that puts it there and the clip that crops
 * it to the thumbnail's `cover`. Played forwards it is the picture growing out
 * of the thumbnail; backwards, shrinking into it.
 */
function fromThumb(box: DOMRect, o: MediaOrigin) {
  const fit = Math.min(box.width / o.nw, box.height / o.nh);
  const w = o.nw * fit;
  const h = o.nh * fit;
  const x = (box.width - w) / 2;
  const y = (box.height - h) / 2;
  /* cover: scaled until the thumbnail is filled, the overflow clipped away */
  const s = Math.max(o.rect.width / w, o.rect.height / h);
  const tx = o.rect.left + o.rect.width / 2 - (box.left + box.width / 2);
  const ty = o.rect.top + o.rect.height / 2 - (box.top + box.height / 2);
  const vw = o.rect.width / s;
  const vh = o.rect.height / s;
  const top = y + (h - vh) / 2;
  const left = x + (w - vw) / 2;
  const radii = (o.radius || '0px')
    .split('/')[0]
    .trim()
    .split(/\s+/)
    .map((r) => `${((parseFloat(r) || 0) / s).toFixed(2)}px`);
  while (radii.length < 4) radii.push(radii[radii.length % Math.max(1, radii.length)] || '0px');
  return {
    transform: `translate(${tx}px, ${ty}px) scale(${s})`,
    clipPath: `inset(${top}px ${box.width - left - vw}px ${box.height - top - vh}px ${left}px round ${radii.slice(0, 4).join(' ')})`,
  };
}

/**
 * A picture, at the size of the screen.
 *
 * Black, edge to edge, the picture `contain`ed so none of it is cropped, and
 * the chrome laid over it rather than stacked under it.
 *
 * It opens out of the thumbnail you tapped and closes back into it, so the
 * picture is one object the whole way rather than a copy appearing over the
 * original. Everything under a finger follows the finger: drag sideways and
 * the picture comes with you, 1:1, and either goes or settles back; drag down
 * and it shrinks away from you while the black thins, and lets go into its
 * thumbnail or back to full size. The drag writes straight to the element's
 * style — a re-render per pointer event is what made the old swipe lag behind
 * the thumb.
 */
export function Lightbox() {
  const { data, ui, actions, vw } = useFranker();
  const open = ui.lightbox !== null;
  const phone = vw < 720;
  const [bare, setBare] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const shadeRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; t: number; dx: number; dy: number; axis: 'x' | 'y' | null } | null>(
    null,
  );
  const closing = useRef(false);
  /** which way the last step went, so the next picture comes in from that side */
  const stepDir = useRef(0);
  const shownAt = useRef(-1);

  const source = ui.lbList.length ? ui.lbList : mediaList(data);
  const count = source.length;
  const at = open && count ? (((ui.lightbox as number) % count) + count) % count : 0;
  const item = open && count ? source[at] : null;
  const many = count > 1;

  /* Out: back into the thumbnail when it is still on screen, otherwise a
     shrink and fade. From wherever a drag left it — the first frame is the
     picture's current transform, not its resting one. */
  const close = () => {
    const layer = layerRef.current;
    const shade = shadeRef.current;
    const root = rootRef.current;
    if (closing.current) return;
    if (!item || !layer || !shade || !root || REDUCED_MOTION) {
      actions.closeLightbox();
      return;
    }
    closing.current = true;
    setBare(true);
    const was = layer.style.transform || 'none';
    const dim = shade.style.opacity || '1';
    layer.style.transform = '';
    shade.style.opacity = '';
    const home = item.kind === 'photo' ? findMedia(item.itemId) : null;
    const a = home
      ? layer.animate([{ transform: was, clipPath: FULL }, fromThumb(root.getBoundingClientRect(), home)], {
          duration: 320,
          easing: CURVE,
          fill: 'forwards',
        })
      : layer.animate(
          [
            { transform: was, opacity: 1 },
            { transform: 'scale(.9)', opacity: 0 },
          ],
          { duration: 220, easing: CURVE, fill: 'forwards' },
        );
    shade.animate([{ opacity: dim }, { opacity: 0 }], { duration: home ? 320 : 220, easing: CURVE, fill: 'forwards' });
    const done = () => {
      closing.current = false;
      actions.closeLightbox();
    };
    a.finished.then(done, done);
  };

  const closeNow = useRef(close);
  closeNow.current = close;

  useEffect(() => {
    if (!open) return;
    setBare(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeNow.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // close reads refs and the current item; binding it per item is not needed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, actions]);

  const step = (dir: number) => {
    stepDir.current = dir;
    actions.stepLightbox(dir, count);
  };

  /* arrows step, and the list length has to be in scope to say by how much */
  useEffect(() => {
    if (!open || !count) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, actions, count]);

  /* In: out of the thumbnail when there is one to come out of. */
  useLayoutEffect(() => {
    const layer = layerRef.current;
    const root = rootRef.current;
    if (!open || !item || !layer || !root) {
      shownAt.current = -1;
      return;
    }
    if (shownAt.current === -1) {
      shownAt.current = at;
      if (layer.dataset.opened) return;
      layer.dataset.opened = '1';
      play(shadeRef.current, [{ opacity: 0 }, { opacity: 1 }], 320);
      const from = item.kind === 'photo' ? takeMedia(item.itemId) : null;
      if (from) play(layer, [fromThumb(root.getBoundingClientRect(), from), { transform: 'none', clipPath: FULL }], 420);
      else play(layer, [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], 300);
      return;
    }
    if (shownAt.current === at) return;
    shownAt.current = at;
    /* the next picture comes in from the side the last one left by */
    const dir = stepDir.current || 1;
    stepDir.current = 0;
    layer.getAnimations().forEach((a) => a.cancel());
    play(layer, [{ opacity: 0, transform: `translateX(${dir * 72}px)` }, { opacity: 1, transform: 'none' }], 300);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, at, item?.itemId]);

  /* the pictures either side are fetched and decoded while this one is looked
     at, so a swipe lands on a picture that is already there */
  useEffect(() => {
    if (!open || count < 2) return;
    for (const d of [1, -1]) {
      const next = source[(((at + d) % count) + count) % count];
      if (next?.kind !== 'photo' || !next.fileId) continue;
      picture(next.fileId, EDGE.feed).catch(() => undefined);
      warmFull(next.fileId);
    }
    // the list is read through at and count
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, at, count]);

  if (!open || !item) return null;

  const post = data.posts.find((p) => p.id === item.postId);
  const club = clubById(data, item.clubId);
  const stop = (e: MouseEvent) => e.stopPropagation();
  const my = data.meId || '';
  const liked = !!post?.likes.includes(my);
  const boosted = !!post?.boosts.includes(my);

  /* A drag decides what it is after 8px: mostly sideways is a step, mostly
     down is a close, and nothing is a tap, which puts the chrome away. */
  const down = (e: PointerEvent) => {
    if (closing.current || !e.isPrimary) return;
    drag.current = { x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, dy: 0, axis: null };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    const layer = layerRef.current;
    const shade = shadeRef.current;
    if (!d || !layer || !shade) return;
    d.dx = e.clientX - d.x;
    d.dy = e.clientY - d.y;
    if (!d.axis) {
      if (Math.hypot(d.dx, d.dy) < 8) return;
      d.axis = Math.abs(d.dx) > Math.abs(d.dy) ? 'x' : 'y';
    }
    if (d.axis === 'x') {
      /* one picture has nowhere to go, so it gives a little and no more */
      layer.style.transform = `translateX(${many ? d.dx : d.dx * 0.22}px)`;
      return;
    }
    const dy = d.dy > 0 ? d.dy : d.dy * 0.2;
    const k = Math.min(1, Math.abs(dy) / (window.innerHeight * 0.6));
    layer.style.transform = `translate(${d.dx * 0.6}px, ${dy}px) scale(${1 - k * 0.3})`;
    shade.style.opacity = String(Math.max(0.12, 1 - k * 1.3));
  };
  const settle = () => {
    const layer = layerRef.current;
    const shade = shadeRef.current;
    if (!layer || !shade) return;
    const was = layer.style.transform;
    const dim = shade.style.opacity;
    layer.style.transform = '';
    shade.style.opacity = '';
    if (was) play(layer, [{ transform: was }, { transform: 'none' }], 320);
    if (dim) play(shade, [{ opacity: dim }, { opacity: 1 }], 320);
  };
  const up = () => {
    const d = drag.current;
    drag.current = null;
    const layer = layerRef.current;
    if (!d || !layer) return;
    const dt = Math.max(1, performance.now() - d.t);
    if (!d.axis) {
      setBare((v) => !v);
      return;
    }
    if (d.axis === 'x') {
      const flung = Math.abs(d.dx) / dt > 0.45 && Math.abs(d.dx) > 24;
      if (!many || (Math.abs(d.dx) < 70 && !flung)) {
        settle();
        return;
      }
      const dir = d.dx < 0 ? 1 : -1;
      const out = layer.animate(
        [
          { transform: `translateX(${d.dx}px)`, opacity: 1 },
          { transform: `translateX(${-dir * layer.clientWidth * 0.6}px)`, opacity: 0 },
        ],
        { duration: 170, easing: CURVE, fill: 'forwards' },
      );
      layer.style.transform = '';
      out.finished
        .then(() => {
          /* synchronously, so the next picture is in and animating before the
             held-out frame of this one is let go */
          flushSync(() => step(dir));
          out.cancel();
        })
        .catch(() => undefined);
      return;
    }
    const flung = d.dy / dt > 0.5 && d.dy > 30;
    if (d.dy > 120 || flung) close();
    else settle();
  };

  const veil = (from: string) => `linear-gradient(${from}, rgba(0,0,0,.72), rgba(0,0,0,0))`;
  /* the chrome arrives a beat after the picture, so it is not in the way of the zoom */
  const chromeIn = `frankerFadeIn .3s ${CURVE} .16s backwards`;

  return (
    <div
      ref={rootRef}
      onClick={close}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 70,
        display: 'grid',
        gridTemplateRows: '1fr',
        overflow: 'hidden',
      }}
    >
      {/* black, and only black: a photograph is the one thing in franker that
          should be looked at without the page around it. its own layer, so it
          can thin out under a drag while the picture stays solid */}
      <div ref={shadeRef} aria-hidden="true" style={{ position: 'absolute', inset: 0, background: '#000' }} />

      {/* the picture itself, filling everything, chrome floating over it */}
      <div
        ref={layerRef}
        onClick={stop}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => {
          drag.current = null;
          settle();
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
        }}
      >
        {item.kind === 'photo' ? (
          <PhotoFill fileId={item.fileId} label={item.caption} fit="contain" size="full" />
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
          animation: chromeIn,
        }}
      >
        <Round onClick={close} label="close">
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
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {at + 1} / {count}
          </span>
        )}
      </div>

      {/* ---- the two arrows, for a pointer that cannot swipe ---- */}
      {many && !phone && (
        <>
          <Side side="left" onClick={() => step(-1)} hidden={bare} />
          <Side side="right" onClick={() => step(1)} hidden={bare} />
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
          animation: chromeIn,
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
            <DarkAction onClick={() => actions.toggleLike(post.id)} pops={!liked} color={liked ? ON_BLACK : ON_BLACK_QUIET}>
              <Icon name="like" size={19} fill={liked ? ON_BLACK : 'none'} />
              <Count n={post.likes.length} />
            </DarkAction>
            <DarkAction
              onClick={() => {
                actions.closeLightbox();
                actions.openPost(post.id);
              }}
              color={ON_BLACK_QUIET}
            >
              <Icon name="reply" size={19} />
              <Count n={post.comments.length} />
            </DarkAction>
            <DarkAction onClick={() => actions.toggleBoost(post.id)} pops={!boosted} color={boosted ? ON_BLACK : ON_BLACK_QUIET}>
              <Icon name="boost" size={19} />
              <Count n={post.boosts.length} />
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
  pops,
}: {
  children: React.ReactNode;
  color: string;
  onClick: () => void;
  /** turning this on gets the overshoot a like gets */
  pops?: boolean;
}) {
  return (
    <Hover
      as="button"
      type="button"
      onClick={(e: MouseEvent) => {
        e.stopPropagation();
        if (pops) pop((e.currentTarget as HTMLElement).querySelector('svg'));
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
