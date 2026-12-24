// ─── Signature ignitions and retractions ───
//
// Each one is an idea, not a wipe in another color: it depends on how you hold
// the hilt, overshoots, misfires, builds pressure. They have no drawing of
// their own in the engine. The preview runs exactly this code (see
// `InOutTrLTemplate` in template-eval), so what you see is what is exported.

import {
  backwards, BLADE, DARK, darkWhere, dimmed, glow, HILT, litTo, MIDDLE, movingEnd, pick, ring, slowsDown, speedsUp,
  time, TIP,
} from './lightTransitions.js';
import { int, part, t } from './motionStyles.js';
import type { StyleNode } from './types.js';

export interface SignatureTransition {
  id: string;
  build: (ms: number) => StyleNode;
}

const wipe = (ms: StyleNode) => t('TrWipeX', ms);
const wipeIn = (ms: StyleNode) => t('TrWipeInX', ms);
const wait = (ms: number) => t('TrDelayX', time(ms));
const fade = (ms: number) => t('TrFadeX', time(ms));
const then = (...parts: Parameters<typeof t>[1][]) => t('TrConcat', ...parts);
const together = (...parts: StyleNode[]) => t('TrJoin', ...parts);
const NOW = 'TrInstant';

/** A bright point running along with a wipe of the same length. */
const head = (ms: StyleNode, from: StyleNode, size = 260) => t('TrSparkX', 'White', int(size), ms, from);

/** 0 pointing down, 32768 pointing up. */
const tilt = t('BladeAngle');
/** The place on the blade your wrist picks, clear of both ends. */
const twistSpot = t('Scale', t('TwistAngle', 1), part(0.12), part(0.88));
const swungHard = pick(t('IsLessThan', int(9000), t('SwingSpeed', 400)));

/** Glowing coals: patches of orange that never sit still. */
const embers = t('BrownNoiseFlicker', 'Black', { r: 255, g: 72, b: 0 }, 60);
/** Four dark bars, as wide as the light between them. */
const teeth = darkWhere(t('Sum', ...[0.1875, 0.4375, 0.6875, 0.9375].map((x) => t('LinearSectionF', part(x), part(0.125)))));
/** The whole blade trembling between two levels of light. */
const failing = (low: number, high: number) => darkWhere(t('Scale', t('RandomF'), part(1 - high), part(1 - low)));

export const SIGNATURE_IGNITIONS: readonly SignatureTransition[] = [
  // Light with weight: it drops out of a blade that points down, faster and
  // faster, and has to climb one that points up, slowing near the tip.
  {
    id: 'gravity',
    build: (ms) => {
      const fall = t('BendTimePowX', t('Scale', tilt, time(ms * 0.45), time(ms)), t('Scale', tilt, part(2.4), part(0.5)));
      return together(wipe(fall), head(fall, HILT));
    },
  },
  // A hot point appears where your wrist puts it, then opens both ways.
  {
    id: 'fulcrum',
    build: (ms) => then(
      glow('White', backwards(time(ms * 0.35)), twistSpot, 300),
      t('TrCenterWipeX', slowsDown(time(ms * 0.65), 1.8), twistSpot),
    ),
  },
  // Held still it unrolls gently. Swung, it cracks: full length at once and a
  // white shock running back from the tip.
  {
    id: 'whip-crack',
    build: (ms) => t('TrSelect', swungHard,
      wipe(slowsDown(time(ms), 2.5)),
      then(wipe(time(ms * 0.1)), BLADE, ring('White', time(ms * 0.9), 110, time(ms * 0.6), TIP))),
  },
  // Shoots out, recoils, and swings less each time until it settles.
  {
    id: 'spring',
    build: (ms) => then(
      wipe(time(ms * 0.14)),
      movingEnd('EFFECT_IGNITION', 1, [
        { at: ms * 0.16, takes: ms * 0.14, to: 0.45 },
        { at: ms * 0.3, takes: ms * 0.14, to: 1 },
        { at: ms * 0.46, takes: ms * 0.11, to: 0.7 },
        { at: ms * 0.57, takes: ms * 0.11, to: 1 },
        { at: ms * 0.7, takes: ms * 0.09, to: 0.86 },
        { at: ms * 0.79, takes: ms * 0.09, to: 1 },
      ]),
      wait(ms * 0.86),
    ),
  },
  // Two fronts race in from hilt and tip, and hit each other in the middle.
  {
    id: 'collision',
    build: (ms) => {
      const race = ms * 0.5;
      const front = (from: StyleNode) => ring('White', speedsUp(time(race), 9), 280, time(race * 2), from);
      return then(
        together(t('TrCenterWipeInX', time(race)), front(HILT), front(TIP)),
        BLADE,
        together(glow('White', time(ms * 0.2), MIDDLE, 40), ring('White', time(ms * 0.5), 90, time(ms * 0.75), MIDDLE)),
      );
    },
  },
  // A spark runs up the blade and leaves it smouldering. Then the fire takes.
  {
    id: 'fuse',
    build: (ms) => then(
      together(wipe(time(ms * 0.45)), head(time(ms * 0.45), HILT, 420)), embers,
      wait(ms * 0.15), wipe(speedsUp(time(ms * 0.4), 1.8)),
    ),
  },
  // Three, two, one: a third, two thirds, all of it, and then it is on.
  {
    id: 'count-in',
    build: (ms) => then(
      NOW, litTo(part(1 / 3)), fade(ms * 0.2), DARK, wait(ms * 0.05), DARK,
      NOW, litTo(part(2 / 3)), fade(ms * 0.2), DARK, wait(ms * 0.05), DARK,
      NOW, BLADE, fade(ms * 0.2), DARK, wait(ms * 0.05), DARK,
      NOW, 'White', fade(ms * 0.25),
    ),
  },
  // Coughs, dies, coughs louder, dies. Then it catches.
  {
    id: 'misfire',
    build: (ms) => then(
      wipe(time(ms * 0.12)), litTo(part(0.18)),
      NOW, DARK, wait(ms * 0.13), DARK,
      wipe(time(ms * 0.1)), litTo(part(0.42)),
      t('TrBlinkX', time(ms * 0.17), 3, part(0.55)), DARK, wait(ms * 0.23), DARK,
      wipe(speedsUp(time(ms * 0.25), 0.6)),
    ),
  },
  // Glows hotter and hotter at the hilt until it can't be held back.
  {
    id: 'overpressure',
    build: (ms) => then(
      glow('White', backwards(speedsUp(time(ms * 0.6), 1.6)), HILT, 90), DARK,
      wipe(time(ms * 0.07)), 'White', fade(ms * 0.33),
    ),
  },
  // A bead of light is pulled back from the tip to the hilt, and let go.
  {
    id: 'slingshot',
    build: (ms) => then(
      t('TrSparkX', BLADE, int(150), slowsDown(time(ms * 0.62), 2.2), TIP), DARK,
      together(wipe(time(ms * 0.08)), head(time(ms * 0.08), HILT)), BLADE,
      ring('White', time(ms * 0.3), 140, time(ms * 0.3), TIP),
    ),
  },
  // Built in three passes, up, down and up, each one brighter.
  {
    id: 'light-printer',
    build: (ms) => then(
      together(wipe(time(ms * 0.36)), head(time(ms * 0.36), HILT)), dimmed(0.12),
      together(wipeIn(time(ms * 0.33)), head(time(ms * 0.33), TIP)), dimmed(0.42),
      together(wipe(time(ms * 0.31)), head(time(ms * 0.31), HILT)),
    ),
  },
  // Every other section lights on the way up; the gaps close on the way back.
  {
    id: 'zipper',
    build: (ms) => then(wipe(time(ms * 0.5)), teeth, wipeIn(time(ms * 0.5))),
  },
];

export const SIGNATURE_RETRACTIONS: readonly SignatureTransition[] = [
  // Sinks, gasps back up, and goes.
  {
    id: 'last-gasp',
    build: (ms) => then(
      NOW,
      movingEnd('EFFECT_RETRACTION', 1, [
        { at: 0, takes: ms * 0.36, to: 0.2 },
        { at: ms * 0.44, takes: ms * 0.12, to: 0.62 },
        { at: ms * 0.62, takes: ms * 0.38, to: 0 },
      ]),
      wait(ms),
    ),
  },
  // Burns down to coals, which go out from the tip.
  {
    id: 'smoulder',
    build: (ms) => then(fade(ms * 0.28), embers, wipeIn(speedsUp(time(ms * 0.72), 1.7))),
  },
  // The light runs out of the lower end: hilt, tip, or both when level.
  {
    id: 'hourglass',
    build: (ms) => {
      const falling = () => speedsUp(time(ms), 2.2);
      const above = (limit: number) => pick(t('IsLessThan', part(limit), tilt));
      return t('TrSelect', t('Sum', above(0.36), above(0.64)),
        wipe(falling()), t('TrCenterWipeX', falling(), MIDDLE), wipeIn(falling()));
    },
  },
  // Creeps back, then snaps in and hits the hilt.
  {
    id: 'tape-measure',
    build: (ms) => then(wipeIn(speedsUp(time(ms * 0.78), 5)), DARK, glow('White', time(ms * 0.22), HILT, 130)),
  },
  // An old television: a white flash, a line that shrinks to a dot, a dot that
  // takes its time.
  {
    id: 'tube-tv',
    build: (ms) => then(
      fade(ms * 0.08), 'White', t('TrCenterWipeInX', slowsDown(time(ms * 0.3), 1.6), MIDDLE), DARK,
      glow('White', time(ms * 0.62), MIDDLE, 420),
    ),
  },
  // The power fails in steps, trembling, with one last surge.
  {
    id: 'brownout',
    build: (ms) => then(
      NOW, failing(0.55, 0.7), wait(ms * 0.26), failing(0.28, 0.42), wait(ms * 0.24), failing(0.06, 0.16), wait(ms * 0.24),
      BLADE, fade(ms * 0.26),
    ),
  },
  // Every other section goes out on the way down, the rest on the way back.
  {
    id: 'unzip',
    build: (ms) => then(wipeIn(time(ms * 0.5)), teeth, wipe(time(ms * 0.5))),
  },
  // Swing as you switch off and the light flies off the tip. Held still, it
  // sinks into the hilt.
  {
    id: 'flick-off',
    build: (ms) => {
      const throwing = speedsUp(time(ms * 0.45), 1.6);
      return t('TrSelect', swungHard,
        wipeIn(slowsDown(time(ms), 2.5)),
        then(together(wipe(throwing), head(throwing, HILT, 160)), DARK, glow('White', time(ms * 0.55), TIP, 200)));
    },
  },
  // Your wrist picks where the blade is cut. It burns open from there.
  {
    id: 'sever',
    build: (ms) => then(
      glow('White', backwards(time(ms * 0.22)), twistSpot, 260), BLADE,
      t('TrCenterWipeX', time(ms * 0.4), twistSpot), { r: 255, g: 84, b: 8 },
      t('TrCenterWipeX', speedsUp(time(ms * 0.38), 1.5), twistSpot),
    ),
  },
];

// ─── Reading exported code back in ───

const shape = (n: StyleNode): string => (n.args.length ? `${n.name}<${n.args.map(shape)}>` : n.name);
const numbers = /-?\d+/g;
const outline = (code: string) => code.replace(numbers, '#');

/** The largest plain number of milliseconds is never the whole length, so try. */
function lengthOf({ build }: SignatureTransition, code: string): number | null {
  if (outline(shape(build(1000))) !== outline(code)) return null;
  // The numbers grow with the length, except the fixed ones. Search by halves.
  const target = (code.match(numbers) ?? []).map(Number);
  const compare = (ms: number) => {
    const own = (shape(build(ms)).match(numbers) ?? []).map(Number);
    return own.reduce((sum, x, i) => sum + Math.abs(x) - Math.abs(target[i]!), 0);
  };
  let [low, high] = [1, 60_000];
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (compare(middle) < 0) low = middle + 1;
    else high = middle;
  }
  // Rounding can make neighbours equal; prefer a round number.
  const same = [];
  for (let ms = Math.max(1, low - 6); ms <= low + 6; ms++) if (shape(build(ms)) === code) same.push(ms);
  return same.find((ms) => ms % 50 === 0) ?? same.find((ms) => ms % 10 === 0) ?? same[0] ?? null;
}

/** Milliseconds if `node` is what this transition exports, else null. */
export function recognize(transition: SignatureTransition, node: StyleNode): number | null {
  return lengthOf(transition, shape(node));
}
