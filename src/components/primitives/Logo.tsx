import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { REDUCED_MOTION } from '@/lib/motion';
import { C } from '@/styles/theme';

/**
 * The wordmark, as the marker strokes it was written with.
 *
 * The brand's logo is a hand-lettered "franker" in one fat marker, and the
 * files in /public are pictures of it. These are the strokes themselves,
 * traced over that picture in the order a hand would write them — so the
 * logo can be *written*: on arrival, and as the thing a pull-to-refresh
 * draws while you pull and loops while it loads. Drawn in the page's ink at
 * any size, it is also sharper than the png ever was.
 *
 * `mark` is the "f" alone, for the narrow rail.
 */

/* in a 2000 × 603 box, the marker 64 wide with round ends */
const STROKES = [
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
];
const BOX = { full: '30 30 1940 543', mark: '30 30 240 510' } as const;
const WIDE = 1940 / 543;
const NARROW = 240 / 510;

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
  const strokes = mark ? STROKES.slice(0, 2) : STROKES;

  useLayoutEffect(() => {
    const svg = own.current;
    const key = mark ? 'mark' : 'full';
    /* once a visit: the rail folding for messages remounts it, and a logo that
       writes itself again every time you open your chats is a tic */
    if (!trace || !svg || REDUCED_MOTION || written.has(key)) return;
    written.add(key);
    const ms = mark ? 520 : 1300;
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
      viewBox={mark ? BOX.mark : BOX.full}
      height={height}
      width={Math.round(height * (mark ? NARROW : WIDE))}
      fill="none"
      stroke={C.ink}
      strokeWidth={64}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: 'block', overflow: 'visible', ...style }}
    >
      {strokes.map((d, i) => (
        <path key={i} d={d} pathLength={1} strokeDasharray="1 1" />
      ))}
    </svg>
  );
}

const written = new Set<string>();

/* the strokes' real lengths, so each takes its share of the time */
let lengths: number[] | null = null;
function weights(svg: SVGSVGElement): number[] {
  const paths = [...svg.querySelectorAll('path')];
  if (!lengths || lengths.length < paths.length) lengths = paths.map((p) => p.getTotalLength() || 1);
  return lengths.slice(0, paths.length);
}

/**
 * Draw the logo to `p`: 0 is nothing, 1 is all of it, written stroke by stroke
 * in order. Past 1 it rubs out again from the first stroke, gone at 2 — the
 * two halves of the loop a refresh spins.
 */
export function traceLogo(svg: SVGSVGElement | null, p: number) {
  if (!svg) return;
  const paths = [...svg.querySelectorAll('path')];
  const w = weights(svg);
  const total = w.reduce((a, b) => a + b, 0);
  const erasing = p > 1;
  const q = erasing ? p - 1 : p;
  let at = 0;
  paths.forEach((path, i) => {
    const from = at / total;
    at += w[i];
    const to = at / total;
    const k = Math.min(1, Math.max(0, (q - from) / (to - from)));
    /* a stroke not yet begun (or already rubbed out) is hidden outright: its
       round end would otherwise sit there as a dot */
    const shown = erasing ? k < 0.999 : k > 0.001;
    path.style.opacity = shown ? '1' : '0';
    path.style.strokeDashoffset = String(erasing ? -k : 1 - k);
  });
}

/** write it in once over `ms`, like a hand would — quick in the middle of a stroke */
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
