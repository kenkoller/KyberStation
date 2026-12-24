/**
 * The numbers behind the shapes, shared by the flat drawing (`draw.ts`) and
 * the 3D one (`HiltGeometry3D.ts`), so both show the same hilt. Lengths go
 * down from the blade end; angles are degrees round the hilt, 0 faces you.
 */

import type { Fitting, Section } from './types';

const bezier = (a: number, b: number, c: number, d: number, t: number) =>
  (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;

/** How far a bead is rounded off at its edges. */
export const beadRound = (h: number) => Math.min(h / 2, 2.8);
/** How thin a cove gets in the middle, if its curve went all the way there. */
export const coveWaist = (h: number, r: number, r2: number) => Math.min(r, r2) - Math.min(h * 0.35, 5);
/** Where the end of a dome starts to turn in. */
export const domeEdge = { at: 0.55, near: 0.6 };

/** A point on the outline of a section, `t` (0-1) of the way along its curve. */
export function outlineAt(s: Section, r: number, r2: number, t: number): [radius: number, down: number] {
  switch (s.form) {
    case 'bead': {
      const e = beadRound(s.h);
      const turn = Math.PI * (t - 0.5);
      return [r - e + e * Math.cos(turn), (s.h / 2) * (1 + Math.sin(turn))];
    }
    case 'cove':
      return [(1 - t) ** 2 * r + 2 * t * (1 - t) * coveWaist(s.h, r, r2) + t * t * r2, s.h * t];
    case 'dome':
      return [bezier(r, r, r2 + (r - r2) * domeEdge.near, r2, t), s.h * bezier(0, domeEdge.at, 1, 1, t)];
    default:
      return [r + (r2 - r) * t, s.h * t];
  }
}

/** A whole number of steps that fill the length. */
export function steps(h: number, every: number, least = 1): { count: number; pitch: number } {
  const count = Math.max(least, Math.round(h / every));
  return { count, pitch: h / count };
}

/** How much of each step of a ribbed section is rib. */
export const RIB_SHARE = 0.64;

/** Angles all the way round, for things spread evenly. An odd number has one in front, an even number leaves the front free. */
export function round360(count: number, turned = false): number[] {
  const step = 360 / count;
  const first = (count % 2 ? 0 : step / 2) + (turned ? step / 2 : 0);
  return Array.from({ length: count }, (_, i) => ((first + i * step + 180) % 360) - 180);
}

/** The same, but only the ones on the side you see. */
export const facing = (count: number, edge: number, turned = false): number[] =>
  round360(count, turned).filter((a) => Math.abs(a) < edge).sort((a, b) => a - b);

/**
 * Where the edges between flat sides show, from -1 (left) to 1 (right) for a
 * hilt that is 1 wide at its corners. One side faces you.
 */
export function facetEdges(count: number): number[] {
  const step = 360 / count;
  const edges: number[] = [];
  for (let a = step / 2; a <= 90.01; a += step) edges.push(Math.sin((a * Math.PI) / 180));
  return [...edges.map((x) => -x).reverse(), ...edges];
}

/** Half of what one groove or strip takes up, in degrees. */
export const fluteHalf = (count: number) => (360 / count) * 0.29;
export const trackHalf = (count: number) => Math.min(11, (360 / count) * 0.24);
/** How far rubber strips stick out. */
export const TRACK_OUT = 1.1;
/** Strips and grooves stop this far from the ends. */
export const trackInset = (h: number) => Math.min(2.4, h * 0.06);
export const fluteInset = (h: number) => Math.min(2, h * 0.08);
export const slotInset = (pitch: number) => Math.min(2.6, pitch * 0.14);

/** How far down a zigzag line is at this angle, from its highest point. */
export function zigzag(angle: number, count: number, every: number): number {
  const at = (((angle + 180) / 360) * count) % 1;
  return every * 1.1 * (1 - Math.abs(2 * at - 1));
}

type Claws = Extract<Fitting, { kind: 'claws' }>;

/** One prong, `t` of the way from its point (0) to its foot (1): how far out, and half its width in degrees. */
export function clawAt(f: Claws, r: number, t: number): { r: number; half: number; thick: number; down: number } {
  const back = 1 - t;
  return {
    r: r + f.out * (1 - 0.75 * back ** 2.4),
    half: (360 / f.count) * 0.36 * (1 - back ** 2.2) + 1.2,
    thick: Math.min(2.4, 0.9 + 1.8 * t),
    down: f.down ? f.h * back : f.h * t,
  };
}

/** Where the links of a chain are: along the side, hanging in a shallow curve. */
export function chainLinks(h: number): Array<{ down: number; out: number; lean: number; flat: boolean }> {
  const { count } = steps(h, 4.2, 3);
  return Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count;
    return { down: t * h, out: 2.6 + 4.6 * Math.sin(Math.PI * t), lean: Math.cos(Math.PI * t) * 34, flat: i % 2 === 1 };
  });
}

/** What the small screen shows: a row of bars, each a share of the width. */
export const SCREEN_BARS = [0.3, 0.55, 0.85, 0.6, 1, 0.7, 0.4, 0.65, 0.35] as const;
