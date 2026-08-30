import type { CSSProperties } from 'react';
import { C } from '@/styles/theme';

/** the marker scribble that stands in for an image, edge to edge */
export const MEDIA_SCRIBBLE =
  'M9 13 C60 5, 140 7, 191 7 C140 18, 60 16, 10 26 C65 33, 145 31, 192 22 C140 36, 58 38, 9 45 C60 52, 150 51, 191 41 C140 56, 55 58, 10 65 C60 72, 150 71, 192 61 C140 77, 55 79, 9 87 C60 94, 150 93, 191 82 C140 97, 60 99, 10 101';

/** the wider, flatter scribble used behind a profile banner */
export const BANNER_SCRIBBLE =
  'M8 12 C60 4, 140 8, 192 6 C140 18, 60 14, 8 24 C64 32, 146 28, 192 20 C140 34, 56 38, 8 44 C60 52, 150 48, 192 40';

interface MediaScribbleProps {
  strokeWidth?: number;
  opacity?: number;
  style?: CSSProperties;
}

/** flat scribble fill for any box waiting on a real image */
export function MediaScribble({ strokeWidth = 15, opacity = 0.55, style }: MediaScribbleProps) {
  return (
    <svg
      viewBox="0 0 200 108"
      preserveAspectRatio="none"
      style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', ...style }}
    >
      <path
        d={MEDIA_SCRIBBLE}
        fill="none"
        stroke={C.quiet}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        opacity={opacity}
      />
    </svg>
  );
}
