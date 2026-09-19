import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { Icon } from '@/components/icons/Icon';
import { MEDIA_SCRIBBLE } from '@/components/primitives/Scribble';
import type { ID } from '@/data/types';
import { useFileUrl } from '@/lib/files';
import { clock } from '@/lib/format';
import { Hover } from '@/lib/hover';
import { REDUCED_MOTION } from '@/lib/motion';
import { C, EASE, T } from '@/styles/theme';

const TRACK = 'M0 7 C50 5.6, 100 8.3, 150 6.9 C200 5.6, 250 8.2, 300 7 C333 6.2, 366 7.9, 400 7';

/**
 * The marker scribble behind every media box.
 *
 * While the file loads it breathes rather than redrawing itself. The draw-in
 * animated stroke-dashoffset along the whole path, which the browser has to
 * re-rasterise every frame on the main thread; opacity is composited, so this
 * is free and — the reason it changed — it is the same on every device.
 * Turning it off on phones left them with a frozen scribble, which read as
 * broken rather than as loading.
 */
export function ScribbleFill({ loading = false, opacity = 0.55 }: { loading?: boolean; opacity?: number }) {
  const breathe = loading && !REDUCED_MOTION;
  return (
    <svg
      viewBox="0 0 200 108"
      preserveAspectRatio="none"
      style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' }}
    >
      <path
        d={MEDIA_SCRIBBLE}
        fill="none"
        stroke={C.quiet}
        strokeWidth={15}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        opacity={breathe ? undefined : opacity}
        style={breathe ? { animation: 'frankerScribblePulse 1.8s ease-in-out infinite' } : undefined}
      />
    </svg>
  );
}

/**
 * A stored photo, cropped to fill its box.
 *
 * An <img>, not a background-image. A background cannot be lazy-loaded and
 * cannot be decoded off the main thread, so every photo in the feed — straight
 * off somebody's camera, several thousand pixels wide — was fetched and
 * decoded at full size the moment it was in the DOM, whether or not it was
 * anywhere near the screen. `object-fit: cover` crops identically to
 * `background-size: cover`, so this looks the same and costs a fraction.
 */
export function PhotoFill({ fileId, label }: { fileId?: ID; label?: string }) {
  const src = useFileUrl(fileId);
  return (
    <>
      <ScribbleFill loading={!!fileId && !src} />
      {src && (
        <img
          src={src}
          alt={label || ''}
          loading="lazy"
          decoding="async"
          draggable={false}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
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
