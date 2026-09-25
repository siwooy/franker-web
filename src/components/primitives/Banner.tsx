import { usePicture } from '@/lib/images';
import { url as cssUrl } from '@/lib/format';
import { C } from '@/styles/theme';

/**
 * What sits behind a name at the top of a profile.
 *
 * Every profile used to carry the same scribble, which was fine as a stand-in
 * and wrong as a permanent answer: a club is a thing people want to make look
 * like theirs. There are two ways to change it — pick one of the drawings
 * below, or put a picture there — and an uploaded picture wins.
 *
 * The drawings are in the house hand: one grey, flat strokes, no gradients and
 * no colour. They are patterns rather than pictures on purpose. A banner is
 * behind a name and an avatar, so anything with a subject in it fights them.
 */

export interface BannerPreset {
  key: string;
  label: string;
  /** drawn into a 200 × 60 box, stretched to whatever the banner is */
  paths: string[];
  width: number;
  opacity: number;
}

export const BANNER_PRESETS: BannerPreset[] = [
  {
    key: 'scribble',
    label: 'scribble',
    paths: [
      'M8 12 C60 4, 140 8, 192 6 C140 18, 60 14, 8 24 C64 32, 146 28, 192 20 C140 34, 56 38, 8 44 C60 52, 150 48, 192 40',
    ],
    width: 13,
    opacity: 0.45,
  },
  {
    key: 'rule',
    label: 'ruled',
    paths: [
      'M0 11 C40 9, 160 13, 200 10',
      'M0 24 C50 27, 150 21, 200 25',
      'M0 37 C60 34, 140 40, 200 36',
      'M0 50 C45 53, 155 47, 200 51',
    ],
    width: 3,
    opacity: 0.5,
  },
  {
    key: 'grid',
    label: 'graph',
    paths: [
      'M0 15 C50 13, 150 17, 200 14',
      'M0 30 C60 33, 140 27, 200 31',
      'M0 45 C45 43, 155 47, 200 44',
      'M25 0 C23 20, 27 40, 24 60',
      'M60 0 C62 20, 58 40, 61 60',
      'M100 0 C98 20, 102 40, 99 60',
      'M140 0 C142 20, 138 40, 141 60',
      'M175 0 C173 20, 177 40, 174 60',
    ],
    width: 2,
    opacity: 0.42,
  },
  {
    key: 'waves',
    label: 'waves',
    paths: [
      'M0 16 C25 6, 50 26, 75 16 C100 6, 125 26, 150 16 C175 6, 190 22, 200 15',
      'M0 34 C25 24, 50 44, 75 34 C100 24, 125 44, 150 34 C175 24, 190 40, 200 33',
      'M0 52 C25 42, 50 62, 75 52 C100 42, 125 62, 150 52 C175 42, 190 58, 200 51',
    ],
    width: 4,
    opacity: 0.4,
  },
  {
    key: 'hatch',
    label: 'hatched',
    paths: [
      'M-5 60 L25 -5',
      'M20 60 L50 -5',
      'M45 60 L75 -5',
      'M70 60 L100 -5',
      'M95 60 L125 -5',
      'M120 60 L150 -5',
      'M145 60 L175 -5',
      'M170 60 L200 -5',
      'M195 60 L225 -5',
    ],
    width: 3,
    opacity: 0.35,
  },
  {
    key: 'plain',
    label: 'plain',
    paths: [],
    width: 0,
    opacity: 0,
  },
];

export const DEFAULT_BANNER = 'scribble';

function presetOf(key: string | undefined): BannerPreset {
  return BANNER_PRESETS.find((p) => p.key === key) || BANNER_PRESETS[0];
}

/** the drawing on its own, at whatever size the box is */
export function BannerArt({ preset }: { preset: string | undefined }) {
  const p = presetOf(preset);
  if (!p.paths.length) return null;
  return (
    <svg viewBox="0 0 200 60" preserveAspectRatio="none" style={{ width: '100%', height: '100%' }}>
      {p.paths.map((d, i) => (
        <path
          key={i}
          d={d}
          fill="none"
          stroke={C.quiet}
          strokeWidth={p.width}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          opacity={p.opacity}
        />
      ))}
    </svg>
  );
}

/**
 * The banner as it appears on a profile: an uploaded picture if there is one,
 * otherwise the chosen drawing, otherwise the scribble everything started with.
 */
export function Banner({
  bannerId,
  preset,
  height = 132,
}: {
  bannerId?: string;
  preset?: string;
  height?: number;
}) {
  /* the column is 640 wide: a copy for twice that, not the photograph */
  const src = usePicture(bannerId, 1280);

  return (
    <div
      style={{
        height,
        position: 'relative',
        overflow: 'hidden',
        background: bannerId ? C.wash : 'none',
        backgroundImage: bannerId ? cssUrl(src) : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        borderBottom: `1px solid ${C.hairline}`,
      }}
    >
      {!bannerId && <BannerArt preset={preset} />}
    </div>
  );
}
