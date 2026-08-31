/* The Drizzly palette, curves and hand-drawn radii as TS constants.
   Mirrors src/styles/tokens/*.css — the CSS variables stay the source of truth
   for anything written in CSS, these are for inline styles. */

export const C = {
  page: '#E9E9E9',
  ink: '#444444',
  quiet: '#ADADAD',
  soft: '#606060',
  /* #ADADAD on the #E9E9E9 page is 1.85:1 — below WCAG AA's 4.5:1 by a wide
     margin, and in practice barely visible. The brand board assigns #ADADAD to
     "muted text, quiet borders and all scribble ink"; it keeps the borders and
     the ink, and quiet *text* moves to the palette's own in-between tone
     (#606060, 5.18:1). No colour is added to the system — one that was already
     in it does more work. */
  quietText: '#606060',
  hairline: 'rgba(173,173,173,.6)',
  hairlineSoft: 'rgba(173,173,173,.35)',
  wash: 'rgba(173,173,173,.34)',
  tint1: 'rgba(255,255,255,.45)',
  tint2: 'rgba(255,255,255,.6)',
  tint3: 'rgba(255,255,255,.75)',
  tint4: 'rgba(255,255,255,.85)',
  headerVeil: 'rgba(233,233,233,.92)',
} as const;

export const EASE = {
  scribble: 'cubic-bezier(.5,.39,0,.96)',
  glide: 'cubic-bezier(.3,0,.35,1)',
  settle: 'cubic-bezier(.4,0,.3,1)',
  impact: 'cubic-bezier(.34,1.3,.5,1)',
} as const;

/** the standard state transition — .35s on the brand curve */
export const T = `all .35s ${EASE.scribble}`;
export const t = (prop: string, dur = '.35s') => `${prop} ${dur} ${EASE.scribble}`;

export const FONT = 'Manrope, Verdana, sans-serif';

/** no corner set in franker is symmetric — four values, always */
export const R = {
  a: '12px 9px 13px 10px',
  b: '10px 13px 9px 12px',
  c: '13px 10px 12px 9px',
  d: '9px 12px 10px 13px',
  sm: '9px 7px 10px 8px',
  md: '15px 11px 14px 12px',
  lg: '18px 13px 16px 14px',
  pill: '11px 8px 10px 9px',
  round: '34px 30px 33px 31px',
} as const;
