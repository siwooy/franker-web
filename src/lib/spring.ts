/**
 * Springs, for the things a finger throws.
 *
 * A curve and a duration can say where something goes and how long it takes,
 * but not how fast it was already moving when a thumb let go of it — so a
 * flicked picture would stop dead and start again on the curve's own schedule.
 * A spring starts from the velocity it is handed and settles on its own time:
 * thrown hard, it arrives fast and overshoots a little; let go gently, it
 * eases in. It can also be grabbed again halfway and simply carries on from
 * wherever it is. That is most of what makes a native photo viewer feel the
 * way it does.
 *
 * Described the way iOS describes them: `response` is roughly how long one
 * swing takes, in seconds, and `damping` is how much of the bounce is taken
 * out — 1 settles without overshooting, lower bounces more.
 *
 * Several values move together (a picture's x, y, scale and crop), each with
 * its own velocity, and the whole set is written out once per frame.
 */

export type SpringConfig = { response: number; damping: number };

/* Stiff. A photo viewer is something you flick through, and every one of
   these used to leave you waiting on its last few pixels: the first set here
   took the better part of a second to come to rest. */
export const SPRINGS = {
  /** opening out of a thumbnail: fast and dead straight — no overshoot at full size */
  open: { response: 0.24, damping: 1 },
  /** back into a thumbnail: straight home — the landing bounce is the thumbnail's own (`land`) */
  close: { response: 0.24, damping: 1 },
  /** the thumbnail, frame and all, taking the picture back: a squash and a rebound */
  land: { response: 0.34, damping: 0.42 },
  /** settling back after a drag that was not far enough */
  settle: { response: 0.24, damping: 0.82 },
  /** zoom, pan and the snap back inside the edges */
  zoom: { response: 0.22, damping: 0.9 },
  /** from one picture to the next */
  page: { response: 0.2, damping: 1 },
} satisfies Record<string, SpringConfig>;

type Vals<K extends string> = Record<K, number>;

export class Springs<K extends string> {
  readonly v: Vals<K>;
  readonly vel: Vals<K>;
  private target: Vals<K>;
  private cfg: Partial<Record<K, SpringConfig>> = {};
  private moving = new Set<K>();
  private frame = 0;
  private last = 0;
  private rest: (() => void) | null = null;
  /** called whenever everything has come to rest, whoever set it moving */
  idle: (() => void) | null = null;

  constructor(
    init: Vals<K>,
    private readonly write: (v: Vals<K>) => void,
    /** how close is at rest, per value: a pixel for positions, a thousandth for a scale */
    private readonly eps: Partial<Record<K, number>> = {},
  ) {
    this.v = { ...init };
    this.target = { ...init };
    this.vel = Object.fromEntries(Object.keys(init).map((k) => [k, 0])) as Vals<K>;
  }

  /** jump there, no motion; whatever was springing toward it stops */
  set(vals: Partial<Vals<K>>, velocity?: Partial<Vals<K>>) {
    for (const k in vals) {
      const key = k as K;
      this.v[key] = vals[key]!;
      this.target[key] = vals[key]!;
      this.vel[key] = velocity?.[key] ?? 0;
      this.moving.delete(key);
    }
    this.write(this.v);
  }

  /**
   * Spring the given values to their targets. `velocity` is in units per
   * second — what a gesture was doing when it let go. `onRest` runs once,
   * when everything that was set moving has come to rest; starting another
   * spring before then replaces it.
   */
  to(targets: Partial<Vals<K>>, cfg: SpringConfig, velocity?: Partial<Vals<K>>, onRest?: () => void) {
    for (const k in targets) {
      const key = k as K;
      this.target[key] = targets[key]!;
      this.cfg[key] = cfg;
      if (velocity && velocity[key] !== undefined) this.vel[key] = velocity[key]!;
      this.moving.add(key);
    }
    this.rest = onRest || null;
    if (!this.frame) {
      this.last = performance.now();
      this.frame = requestAnimationFrame(this.tick);
    }
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.moving.clear();
    this.rest = null;
    for (const k in this.vel) this.vel[k as K] = 0;
  }

  get busy(): boolean {
    return this.moving.size > 0;
  }

  private tick = (now: number) => {
    /* a frame late is a frame late; a tab that was hidden for a minute is not
       sixty seconds of physics to catch up on */
    const dt = Math.min(0.064, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    const steps = Math.ceil(dt / 0.004);
    const h = dt / steps;
    for (const key of this.moving) {
      const { response, damping } = this.cfg[key]!;
      const k = (2 * Math.PI / response) ** 2;
      const c = (4 * Math.PI * damping) / response;
      let x = this.v[key];
      let v = this.vel[key];
      const t = this.target[key];
      for (let i = 0; i < steps; i++) {
        v += (-k * (x - t) - c * v) * h;
        x += v * h;
      }
      const e = this.eps[key] ?? 0.5;
      if (Math.abs(x - t) < e && Math.abs(v) < e * 10) {
        x = t;
        v = 0;
        this.moving.delete(key);
      }
      this.v[key] = x;
      this.vel[key] = v;
    }
    this.write(this.v);
    if (this.moving.size) {
      this.frame = requestAnimationFrame(this.tick);
      return;
    }
    this.frame = 0;
    const done = this.rest;
    this.rest = null;
    done?.();
    if (!this.moving.size) this.idle?.();
  };
}

/**
 * A spring's path, sampled once a frame, for handing to the compositor as
 * keyframes: from `from` to `to`, starting at `velocity` (units per second).
 * For a bounce nothing will interrupt, this is cheaper than a spring run by
 * hand every frame — it plays off the main thread like any other animation.
 */
export function springPath(from: number, to: number, velocity: number, cfg: SpringConfig, eps = 0.001): number[] {
  const k = (2 * Math.PI / cfg.response) ** 2;
  const c = (4 * Math.PI * cfg.damping) / cfg.response;
  const out = [from];
  let x = from;
  let v = velocity;
  const h = 1 / 240;
  for (let frame = 0; frame < 180; frame++) {
    for (let i = 0; i < 4; i++) {
      v += (-k * (x - to) - c * v) * h;
      x += v * h;
    }
    out.push(x);
    if (Math.abs(x - to) < eps && Math.abs(v) < eps * 10) break;
  }
  out[out.length - 1] = to;
  return out;
}
