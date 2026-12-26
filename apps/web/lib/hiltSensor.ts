// ─── The phone as a hilt ───
//
// Turns a phone's sensors into what ProffieOS reads from a saber's: how fast
// the blade sweeps, how high it points, how far the hilt is rolled, and hits.
// The blade grows out of the top edge of the phone, so it lies along the
// phone's y axis.
//
// Everything about turning comes from the orientation angles. Browsers don't
// agree on the axis order of `rotationRate`.

import type { Heading } from './blade/saberLayout';

export interface HiltPose {
  /** 0-1 of a full swing. */
  swing: number;
  /** -1 straight down, 1 straight up. */
  angle: number;
  /** -1 to 1, in half turns from how it was held at the start. */
  twist: number;
}

export type Impact = 'clash' | 'stab';

/** Degrees per second, the same as a full swing everywhere in the app. */
const FULL_SWING = 500;
/** How long it takes a swing to register, in ms. Hides sensor noise. */
const SWING_SMOOTHING = 40;
/** A jump in acceleration between two readings, in m/s², that counts as a hit. */
const HIT = 18;
/** The phone keeps shaking for a moment after a hit. */
const HIT_PAUSE_MS = 250;

type Vec = readonly [number, number, number];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const RAD = Math.PI / 180;

/** The phone's long axis and its right edge, in a world where z is up. */
function axes(alpha: number, beta: number, gamma: number): { blade: Vec; side: Vec } {
  const [ca, sa, cb, sb, cg, sg] = [alpha, beta, gamma].flatMap((d) => [Math.cos(d * RAD), Math.sin(d * RAD)]) as [number, number, number, number, number, number];
  return {
    blade: [-sa * cb, ca * cb, sb],
    side: [ca * cg - sa * sb * sg, sa * cg + ca * sb * sg, -cb * sg],
  };
}

export class HiltSensor {
  private last: { blade: Vec; side: Vec; time: number } | null = null;
  private swing = 0;
  private roll = 0;
  private push: Vec | null = null;
  private hitAt = -Infinity;

  /** A `deviceorientation` reading, in degrees; `time` in ms. */
  turn(alpha: number, beta: number, gamma: number, time: number): HiltPose {
    const { blade, side } = axes(alpha, beta, gamma);
    const last = this.last;
    const dt = last ? time - last.time : 0;
    if (last && dt > 0 && dt < 500) {
      const swept = Math.atan2(Math.hypot(...cross(last.blade, blade)), dot(last.blade, blade));
      const speed = swept / RAD / (dt / 1000);
      this.swing += (Math.min(1, speed / FULL_SWING) - this.swing) * (1 - Math.exp(-dt / SWING_SMOOTHING));
      this.roll += Math.atan2(dot(cross(last.side, side), blade), dot(last.side, side)) / Math.PI;
      this.roll -= 2 * Math.round(this.roll / 2);
    } else if (dt >= 500) {
      this.swing = 0;
    }
    if (!last || dt > 0) this.last = { blade, side, time };
    return { swing: this.swing, angle: Math.asin(Math.max(-1, Math.min(1, blade[2]))) / (Math.PI / 2), twist: this.roll };
  }

  /** A `devicemotion` reading in m/s². Says when the phone was hit. */
  shake(x: number, y: number, z: number, time: number): Impact | null {
    const before = this.push;
    this.push = [x, y, z];
    if (!before || time - this.hitAt < HIT_PAUSE_MS) return null;
    const jump: Vec = [x - before[0], y - before[1], z - before[2]];
    const size = Math.hypot(...jump);
    if (size < HIT) return null;
    this.hitAt = time;
    return Math.abs(jump[1]) > size * 0.9 ? 'stab' : 'clash';
  }
}

/**
 * Where the top of the phone is on the page, which turns with the phone unless
 * that is locked. The blade always comes out of that end.
 */
export function topOfPhone(): Heading {
  const turned = window.screen.orientation?.angle ?? window.orientation ?? 0;
  return (['up', 'left', 'down', 'right'] as const)[((turned / 90) % 4 + 4) % 4] ?? 'up';
}

/** Brave says so itself. It keeps the sensors back unless they are allowed for a site. */
export const isBrave = (): boolean => 'brave' in navigator;

/** Phones and tablets; laptops have the events but no sensors. */
export const canBeHilt = (): boolean =>
  typeof window !== 'undefined' && 'DeviceOrientationEvent' in window && window.matchMedia?.('(pointer: coarse)').matches === true;

type Askable = { requestPermission?: () => Promise<string> };

/** Safari asks the user, and only right after a tap. */
export async function askForSensors(): Promise<boolean> {
  try {
    const kinds = [window.DeviceOrientationEvent, window.DeviceMotionEvent] as unknown as Array<Askable | undefined>;
    const answers = await Promise.all(kinds.map((k) => k?.requestPermission?.() ?? 'granted'));
    return answers.every((a) => a === 'granted');
  } catch {
    return false;
  }
}
