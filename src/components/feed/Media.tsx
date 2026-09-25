import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { Icon } from '@/components/icons/Icon';
import { MEDIA_SCRIBBLE } from '@/components/primitives/Scribble';
import type { ID } from '@/data/types';
import { useFileUrl } from '@/lib/files';
import { EDGE, useNear, usePicture } from '@/lib/images';
import { clock } from '@/lib/format';
import { Hover } from '@/lib/hover';
import { CURVE, REDUCED_MOTION } from '@/lib/motion';
import { C, EASE, T } from '@/styles/theme';

const TRACK = 'M0 7 C50 5.6, 100 8.3, 150 6.9 C200 5.6, 250 8.2, 300 7 C333 6.2, 366 7.9, 400 7';

/**
 * The marker scribble behind every media box — it draws itself in while the
 * file loads. This is the handoff's signature loading state and it stays on
 * every device; the only thing that turns it off is somebody asking their
 * system for less motion.
 */
export function ScribbleFill({ loading = false, opacity = 0.55 }: { loading?: boolean; opacity?: number }) {
  return (
    <svg
      viewBox="0 0 200 108"
      preserveAspectRatio="none"
      style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' }}
    >
      <path
        pathLength={100}
        d={MEDIA_SCRIBBLE}
        fill="none"
        stroke={C.quiet}
        strokeWidth={15}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        opacity={opacity}
        style={
          loading && !REDUCED_MOTION
            ? { strokeDasharray: '100 100', animation: 'frankerScribbleDraw 2.8s linear infinite both' }
            : undefined
        }
      />
    </svg>
  );
}

/**
 * A stored photo, cropped to fill its box.
 *
 * An <img>, not a background-image, so it decodes off the main thread. What
 * it draws is the feed copy (lib/images): a picture 1080 on its long edge, not
 * the file somebody's phone saved. It starts loading a screen and a half
 * before it scrolls into view rather than once it already has.
 *
 * The lightbox asks for `size="full"`: the feed copy is up at once — it is
 * almost always already in memory, from the card that was just tapped — and
 * the full picture takes its place once it has decoded, so it sharpens in
 * place instead of the screen waiting on it.
 */
export function PhotoFill({
  fileId,
  label,
  fit = 'cover',
  size = 'feed',
}: {
  fileId?: ID;
  label?: string;
  /** the lightbox shows the whole picture; everywhere else fills its box */
  fit?: 'cover' | 'contain';
  size?: 'feed' | 'full';
}) {
  const probe = useRef<HTMLSpanElement>(null);
  const full = size === 'full';
  const near = useNear(probe, full);
  const small = usePicture(fileId, EDGE.feed, near);

  const bigUrl = useFileUrl(full ? fileId : undefined);
  const [big, setBig] = useState<string | null>(null);
  useEffect(() => {
    setBig(null);
    if (!bigUrl) return;
    let live = true;
    const img = new Image();
    img.decoding = 'async';
    img.src = bigUrl;
    /* swapped in decoded, so the swap costs nothing to paint */
    img
      .decode()
      .catch(() => undefined)
      .then(() => {
        if (live) setBig(bigUrl);
      });
    return () => {
      live = false;
    };
  }, [bigUrl]);

  const src = (full && big) || small;

  /* A picture that had to be fetched fades up over its scribble once it has
     decoded, instead of painting in top to bottom or popping in whole. One
     that is already decoded — the same picture the lightbox is opening out of
     — is simply there, because fading it would undo the zoom. And only the
     first picture fades: the full one replacing the feed copy is a sharpening,
     not an arrival. */
  const [painted, setPainted] = useState<ID | null>(null);
  const ready = !!src && painted === fileId;
  const cover = fit === 'cover';
  const seen = (img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth && fileId && painted !== fileId) setPainted(fileId);
  };
  return (
    <>
      <span ref={probe} aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} />
      {/* under a cropped picture until it has loaded, and under a contained one
          never — in the lightbox it showed in the letterboxing either side */}
      {(!src || (cover && !ready)) && <ScribbleFill loading={!!fileId} />}
      {src && (
        <img
          ref={seen}
          src={src}
          alt={label || ''}
          decoding="async"
          draggable={false}
          onLoad={(e) => {
            if (!fileId || painted === fileId) return;
            if (!REDUCED_MOTION) e.currentTarget.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: CURVE });
            setPainted(fileId);
          }}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: '100%',
            height: '100%',
            objectFit: fit,
            objectPosition: 'center',
          }}
        />
      )}
    </>
  );
}

/** hand-drawn timeline: a wobbly track, a thicker fill and a squarish thumb */
export function Scrubber({
  at,
  duration,
  onSeek,
}: {
  at: number;
  duration: number;
  onSeek: (pct: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const pct = duration > 0 ? Math.min(100, (at / duration) * 100) : 0;

  const drag = (e: MouseEvent) => {
    e.stopPropagation();
    const el = box.current;
    if (!el) return;
    const move = (ev: { clientX: number }) => {
      const r = el.getBoundingClientRect();
      onSeek(Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)));
    };
    move(e);
    const up = () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  };

  return (
    <div
      ref={box}
      onMouseDown={drag}
      style={{ position: 'relative', flex: 1, minWidth: 0, height: 20, cursor: 'pointer' }}
    >
      <svg
        viewBox="0 0 400 14"
        preserveAspectRatio="none"
        style={{ position: 'absolute', left: 0, top: 3, width: '100%', height: 14, overflow: 'visible' }}
      >
        <path
          d={TRACK}
          fill="none"
          stroke={C.quiet}
          strokeWidth={3}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        <path
          pathLength={100}
          d={TRACK}
          fill="none"
          stroke={C.ink}
          strokeWidth={4.4}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          style={{ strokeDasharray: `${pct.toFixed(2)} 1000`, transition: 'stroke-dasharray .1s linear' }}
        />
      </svg>
      <span
        style={{
          position: 'absolute',
          top: 1,
          left: `calc(${pct}% - 9px)`,
          width: 18,
          height: 18,
          background: C.ink,
          border: `2px solid ${C.page}`,
          borderRadius: '8px 6px 9px 7px',
          transition: 'left .1s linear',
        }}
      />
    </div>
  );
}

interface VideoStageProps {
  fileId?: ID;
  label?: string;
  /** the lightbox runs everything a size up */
  large?: boolean;
  onDuration?: (seconds: number) => void;
}

/** a real clip with franker's controls bolted on: one ring, one hand-drawn timeline */
export function VideoStage({ fileId, label, large = false, onDuration }: VideoStageProps) {
  const src = useFileUrl(fileId);
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    setPlaying(false);
    setAt(0);
  }, [src]);

  const toggle = (e: MouseEvent) => {
    e.stopPropagation();
    const el = video.current;
    if (!el) return;
    if (el.paused) void el.play();
    else el.pause();
  };

  const ring = large ? 76 : 64;

  return (
    <>
      <ScribbleFill loading={!!fileId && !src} />
      {src && (
        <video
          ref={video}
          src={src}
          playsInline
          preload="metadata"
          aria-label={label}
          onClick={toggle}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d)) {
              setDuration(d);
              onDuration?.(d);
            }
          }}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            cursor: 'pointer',
          }}
        />
      )}

      <Hover
        as="button"
        type="button"
        aria-label={playing ? 'pause' : 'play'}
        onClick={toggle}
        style={{
          position: 'relative',
          width: ring,
          height: ring,
          border: `2.5px solid ${C.ink}`,
          borderRadius: large ? '40px 35px 38px 36px' : '34px 30px 33px 31px',
          background: `rgba(233,233,233,${playing ? '.55' : '.88'})`,
          color: C.ink,
          display: 'grid',
          placeItems: 'center',
          cursor: 'pointer',
          transition: T,
        }}
        hoverStyle={{ background: C.ink, color: C.page }}
      >
        {playing ? (
          <Icon name="pause" size={large ? 28 : 24} stroke={2.1} />
        ) : (
          <Icon name="play" size={large ? 30 : 26} stroke={1.9} />
        )}
      </Hover>

      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: large ? 16 : 13,
          right: large ? 16 : 57,
          bottom: large ? 16 : 13,
          display: 'flex',
          alignItems: 'center',
          gap: large ? 13 : 11,
          background: 'rgba(233,233,233,.42)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          padding: large ? '10px 15px' : '8px 13px',
          borderRadius: large ? '14px 11px 13px 12px' : '13px 10px 12px 11px',
        }}
      >
        <Scrubber
          at={at}
          duration={duration}
          onSeek={(pct) => {
            const el = video.current;
            if (el && Number.isFinite(el.duration)) el.currentTime = pct * el.duration;
          }}
        />
        <span
          style={{ flex: 'none', fontSize: 12, fontWeight: large ? 800 : 700, color: C.ink }}
        >
          {clock(at)} / {clock(duration)}
        </span>
      </div>
    </>
  );
}

/** first frame only — for gallery and profile tiles */
export function VideoPoster({ fileId, label }: { fileId?: ID; label?: string }) {
  const src = useFileUrl(fileId);
  return (
    <>
      <ScribbleFill loading={!!fileId && !src} opacity={0.5} />
      {src && (
        <video
          src={src}
          muted
          playsInline
          preload="metadata"
          aria-label={label}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            pointerEvents: 'none',
          }}
        />
      )}
    </>
  );
}

/** the frosted square that names what a tile holds */
export function KindBadge({ kind, style }: { kind: 'photo' | 'video'; style?: CSSProperties }) {
  return (
    <span
      style={{
        position: 'absolute',
        right: 9,
        bottom: 9,
        display: 'grid',
        placeItems: 'center',
        width: 28,
        height: 28,
        background: 'rgba(233,233,233,.42)',
        backdropFilter: 'blur(7px)',
        WebkitBackdropFilter: 'blur(7px)',
        color: C.ink,
        borderRadius: '10px 8px 11px 9px',
        ...style,
      }}
    >
      <Icon name={kind === 'video' ? 'video' : 'photo'} size={17} stroke={2} />
    </span>
  );
}

export const MEDIA_TRANSITION = `opacity .35s ${EASE.scribble}`;
