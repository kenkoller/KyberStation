// Where everything on the saber is, in inches from the point where the main
// blade comes out of the hilt: x towards that blade's tip, y down. The preview
// draws hilt, tube and light on this one scale.

import type { BladeTopology } from '@kyberstation/engine';
import type { HiltSize } from '@/lib/hilts';
import { AUTO_FIT_FILL, MAX_BLADE_INCHES } from '@/lib/bladeRenderMetrics';

/** Which way a blade points when the main one points right. */
export type Heading = 'right' | 'left' | 'up' | 'down';

export interface PlacedBlade {
  /** Its place in the topology, for `engine.bladeLeds`. */
  segment: number;
  heading: Heading;
  x: number;
  y: number;
  length: number;
}

/** Side blades leave a hilt without arms this far behind its end. */
const SIDE_AT = 0.7;

/** Every blade of the saber, the main one first. */
export function placeBlades(topology: BladeTopology, mainInches: number, hilt: HiltSize | null): PlacedBlade[] {
  const leds = (i: number) => topology.segments[i]!.endLED - topology.segments[i]!.startLED + 1;
  const lengthOf = (i: number) => (mainInches * leds(i)) / Math.max(1, leds(0));
  const blades: PlacedBlade[] = [];
  let side = 0;
  topology.segments.forEach(({ role }, segment) => {
    const length = lengthOf(segment);
    if (segment === 0) blades.push({ segment, heading: 'right', x: 0, y: 0, length });
    else if (role === 'secondary-blade') blades.push({ segment, heading: 'left', x: -(hilt?.length ?? 0), y: 0, length });
    else if (role === 'quillon') {
      const { at, reach } = hilt?.guard ?? { at: SIDE_AT, reach: (hilt?.emitter ?? 1.4) / 2 };
      const up = side++ % 2 === 0;
      blades.push({ segment, heading: up ? 'up' : 'down', x: -at, y: up ? -reach : reach, length });
    }
  });
  return blades;
}

/** Inches between the left end of the saber and the point where its main blade starts. */
export const inchesBehind = (blades: readonly PlacedBlade[], hiltInches: number): number =>
  blades.reduce((most, b) => (b.heading === 'left' ? Math.max(most, b.length - b.x) : most), hiltInches);

/** Inches from the middle of the hilt to the tip of a side blade. 0 without side blades. */
export const inchesAside = (blades: readonly PlacedBlade[]): number =>
  blades.reduce((most, b) => (b.heading === 'up' || b.heading === 'down' ? Math.max(most, Math.abs(b.y) + b.length) : most), 0);

/**
 * Where the main blade starts, in thousandths of the width: where the user put
 * it, or further right when what is behind it wouldn't fit otherwise. The same
 * number gives the scale: 40 inches of blade always end at `AUTO_FIT_FILL`.
 */
export function bladeStartFor(wanted: number, behind: number): number {
  const lengths = behind / MAX_BLADE_INCHES;
  // A second blade needs the same room for its glow as the first one.
  const margin = behind > MAX_BLADE_INCHES / 2 ? 1 - AUTO_FIT_FILL : 0.008;
  return Math.max(wanted, (1000 * (margin + AUTO_FIT_FILL * lengths)) / (1 + lengths));
}

/** Pixels per inch in a picture this wide. */
export const inchPx = (width: number, startFrac: number): number =>
  Math.max(0, (width * (AUTO_FIT_FILL - startFrac / 1000)) / MAX_BLADE_INCHES);

/** Pixels kept free above and below side blades. */
const SIDE_MARGIN = 14;

/**
 * How much of the width the saber takes, 1 for all of it. Side blades need room
 * across the picture, so in a low one the whole saber gets smaller, in the middle.
 */
export function shareOfWidth(blades: readonly PlacedBlade[], startFrac: number, long: number, across: number): number {
  const aside = 2 * inchesAside(blades) * inchPx(1, startFrac);
  if (aside === 0 || long === 0) return 1;
  return Math.min(1, Math.max(0, across - 2 * SIDE_MARGIN) / (aside * long));
}

/**
 * Turns a picture so that a blade with this heading points right in it, which
 * is how `BladeLight` draws. `at` says where a point of the picture is then.
 */
export function turnedTo(heading: Heading, width: number, height: number): {
  matrix: [number, number, number, number, number, number];
  width: number;
  height: number;
  at: (x: number, y: number) => [number, number];
} {
  switch (heading) {
    case 'right': return { matrix: [1, 0, 0, 1, 0, 0], width, height, at: (x, y) => [x, y] };
    case 'left': return { matrix: [-1, 0, 0, -1, width, height], width, height, at: (x, y) => [width - x, height - y] };
    case 'up': return { matrix: [0, -1, 1, 0, 0, height], width: height, height: width, at: (x, y) => [height - y, x] };
    case 'down': return { matrix: [0, 1, -1, 0, width, 0], width: height, height: width, at: (x, y) => [y, width - x] };
  }
}

/**
 * The part of a turned drawing that shows on a `width` × `height` canvas, in the
 * drawing's own coordinates and whole pixels. Light painted over less than this
 * ends in a straight line across the picture.
 */
export function areaSeen({ a, b, c, d, e, f }: Pick<DOMMatrix, 'a' | 'b' | 'c' | 'd' | 'e' | 'f'>, width: number, height: number): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  const size = a * d - b * c;
  const corners = [[0, 0], [width, 0], [0, height], [width, height]].map(([px, py]) => [
    (d * (px! - e) - c * (py! - f)) / size,
    (a * (py! - f) - b * (px! - e)) / size,
  ]);
  // Rounding errors must not add a pixel.
  const from = (axis: number) => Math.floor(Math.min(...corners.map((p) => p[axis]!)) + 1e-6);
  const to = (axis: number) => Math.ceil(Math.max(...corners.map((p) => p[axis]!)) - 1e-6);
  const [x, y] = [from(0), from(1)];
  return { x, y, width: to(0) - x, height: to(1) - y };
}
