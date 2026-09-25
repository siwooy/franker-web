import { useId, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { REDUCED_MOTION } from '@/lib/motion';

/**
 * The logo — the real one, the brand's own drawing in /public — and a way to
 * watch it being written.
 *
 * What is on screen is always the actual logo file. The writing is a mask:
 * a set of broad strokes that follow the letters in the order a hand makes
 * them, drawn in over the picture, uncovering it as they go. When the last
 * stroke is down the mask is dropped, so the finished logo is the file itself,
 * pixel for pixel, with nothing traced about it.
 *
 * `mark` is the "f" alone, for the folded rail.
 */

type Art = {
  src: string;
  w: number;
  h: number;
  /** the strokes are written in their own units and scaled onto the picture */
  scale: number;
  /** the mask's brush: wider than the marker, so it uncovers every edge */
  brush: number;
  strokes: string[];
};

const WORD: Art = {
  src: '/logo-mark.png',
  w: 3007,
  h: 907,
  scale: 3007 / 2000,
  brush: 118,
  /* in a 2000 × 603 box over the picture, in writing order */
  strokes: [
    'M233,103 C205,88 160,95 150,128 C142,210 138,330 140,430 C140,468 144,484 154,490',
    'M79,237 C120,236 165,236 205,235',
    'M303,213 C303,260 302,290 303,318 C305,345 318,350 318,410 L317,490',
    'M320,285 C335,262 352,248 368,228 C385,200 405,196 428,218',
    'M517,280 C512,245 530,230 548,218 C600,200 650,200 670,218 C690,242 705,262 725,290 C738,318 746,340 748,370 C750,420 745,455 752,470 L735,497',
    'M720,325 C650,340 612,352 566,360 C530,368 515,380 500,398 C472,430 478,474 514,488 C552,503 602,496 642,488 C690,478 702,455 702,425 C702,395 708,375 728,368',
    'M838,210 C832,262 846,300 842,345 C837,395 836,445 845,510',
    'M852,320 C870,280 893,258 925,245 C972,226 1010,230 1025,258 C1043,294 1052,318 1050,360 C1047,410 1050,432 1058,446 L1060,495',
    'M1166,80 C1188,150 1195,300 1188,410 C1172,452 1168,475 1170,510',
    'M1345,197 C1318,212 1293,238 1270,276 C1252,306 1234,335 1212,362 C1200,376 1192,392 1186,410',
    'M1234,376 C1250,400 1264,410 1280,430 C1310,468 1332,492 1345,480',
    'M1422,348 C1490,362 1600,362 1672,340 C1700,320 1690,300 1660,275 C1630,245 1580,238 1548,222 C1508,206 1470,215 1455,240 C1430,266 1428,300 1432,340 C1436,382 1450,440 1470,460 C1500,488 1560,508 1600,505 C1630,500 1650,470 1670,437',
    'M1786,203 C1788,300 1790,420 1797,522',
    'M1800,300 C1830,265 1855,232 1880,210 C1892,224 1908,234 1918,237',
  ],
};

const MARK: Art = {
  src: '/logo-f.png',
  w: 907,
  h: 907,
  scale: 1,
  brush: 150,
  strokes: ['M580,190 C530,160 470,178 456,240 C445,320 448,520 452,700', 'M360,370 L525,366'],
};

export function Logo({
  height,
  mark = false,
  title = 'franker',
  trace = false,
  style,
  svgRef,
}: {
  height: number;
  mark?: boolean;
  title?: string;
  /** write itself in once, on arrival */
  trace?: boolean;
  style?: CSSProperties;
  svgRef?: (el: SVGSVGElement | null) => void;
}) {
  const own = useRef<SVGSVGElement | null>(null);
  const art = mark ? MARK : WORD;
  const id = `logo-${useId().replace(/:/g, '')}`;

  useLayoutEffect(() => {
    const svg = own.current;
    const key = mark ? 'mark' : 'full';
    /* once a visit: the rail folding for messages remounts it, and a logo that
       writes itself again every time you open your chats is a tic */
    if (!trace || !svg || REDUCED_MOTION || written.has(key)) return;
    written.add(key);
    const ms = mark ? 560 : 1300;
    const began = performance.now();
    const stop = writeOnce(svg, ms);
    return () => {
      /* taken down halfway (react's strict mode does this on purpose): it has
         not been written yet, so the next one may */
      if (performance.now() - began < ms) written.delete(key);
      stop();
    };
  }, [trace, mark]);

  return (
    <svg
      ref={(el) => {
        own.current = el;
        svgRef?.(el);
      }}
      role="img"
      aria-label={title}
      viewBox={`0 0 ${art.w} ${art.h}`}
      height={height}
      width={Math.round((height * art.w) / art.h)}
      style={{ display: 'block', ...style }}
    >
      <defs>
        <mask id={id} maskUnits="userSpaceOnUse" x={0} y={0} width={art.w} height={art.h}>
          <g
            transform={`scale(${art.scale})`}
            fill="none"
            stroke="#fff"
            strokeWidth={art.brush}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {art.strokes.map((d, i) => (
              <path key={i} d={d} pathLength={1} strokeDasharray="1 1" data-stroke="" />
            ))}
          </g>
          {/* the whole picture, once the writing is done */}
          <rect data-whole="" width={art.w} height={art.h} fill="#fff" />
        </mask>
      </defs>
      <image href={art.src} width={art.w} height={art.h} mask={`url(#${id})`} />
    </svg>
  );
}

const written = new Set<string>();

/* the strokes' real lengths, so each takes its share of the time */
const lengthsFor = new WeakMap<SVGSVGElement, number[]>();
function weights(svg: SVGSVGElement, paths: SVGPathElement[]): number[] {
  let w = lengthsFor.get(svg);
  if (!w) {
    w = paths.map((p) => p.getTotalLength() || 1);
    lengthsFor.set(svg, w);
  }
  return w;
}

/**
 * Write the logo to `p`: 0 is nothing, 1 is all of it, uncovered stroke by
 * stroke in order. Past 1 it rubs out again from the last stroke back, gone at 2 —
 * the two halves of the loop a refresh spins.
 */
export function traceLogo(svg: SVGSVGElement | null, p: number) {
  if (!svg) return;
  const paths = [...svg.querySelectorAll<SVGPathElement>('path[data-stroke]')];
  const whole = svg.querySelector<SVGRectElement>('rect[data-whole]');
  const w = weights(svg, paths);
  const total = w.reduce((a, b) => a + b, 0);
  const erasing = p > 1;
  const q = erasing ? p - 1 : p;
  /* finished is the picture itself, not the brush strokes over it */
  if (whole) whole.style.opacity = !erasing && q >= 1 ? '1' : '0';
  /* written from the first stroke; rubbed out from the last, each stroke
     shrinking back from its end — eaten from the right */
  const order = paths.map((_, i) => (erasing ? paths.length - 1 - i : i));
  let at = 0;
  for (const i of order) {
    const path = paths[i];
    const from = at / total;
    at += w[i];
    const to = at / total;
    const k = Math.min(1, Math.max(0, (q - from) / (to - from)));
    /* a stroke not yet begun (or already rubbed out) is hidden outright: its
       round end would otherwise uncover a dot */
    const shown = erasing ? k < 0.999 : k > 0.001;
    path.style.opacity = shown ? '1' : '0';
    path.style.strokeDashoffset = String(erasing ? k : 1 - k);
  }
}

/** write it in once over `ms` */
function writeOnce(svg: SVGSVGElement, ms: number): () => void {
  let frame = 0;
  const start = performance.now();
  traceLogo(svg, 0);
  const tick = (now: number) => {
    const t = Math.min(1, (now - start) / ms);
    /* ease in and out over the whole word */
    const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    traceLogo(svg, e);
    if (t < 1) frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(frame);
    traceLogo(svg, 1);
  };
}
