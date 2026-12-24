// ─── Signature ignitions and retractions ───
//
// Each one is an idea, not a wipe in another color: it depends on how you hold
// the hilt, overshoots, misfires, builds pressure. They have no drawing of
// their own in the engine. The preview runs exactly this code (see
// `InOutTrLTemplate` in template-eval), so what you see is what is exported.

import {
  backwards, BLADE, DARK, darkWhere, dimmed, glow, HILT, litTo, litWhere, MIDDLE, movingEnd, pick, progress, ring,
  slowsDown, speedsUp, time, TIP, travel,
} from './lightTransitions.js';
import type { Arg } from './lightTransitions.js';
import { FULL, int, part, t } from './motionStyles.js';
import type { StyleNode } from './types.js';

export interface SignatureTransition {
  id: string;
  build: (ms: number) => StyleNode;
  /** It takes the design's pace (`bendParts`). The first 21 don't: their designs would change. */
  paced?: true;
}

const wipe = (ms: StyleNode) => t('TrWipeX', ms);
const wipeIn = (ms: StyleNode) => t('TrWipeInX', ms);
const wait = (ms: number) => t('TrDelayX', time(ms));
const fade = (ms: number) => t('TrFadeX', time(ms));
const then = (...parts: Parameters<typeof t>[1][]) => t('TrConcat', ...parts);
const together = (...parts: StyleNode[]) => t('TrJoin', ...parts);
const NOW = 'TrInstant';
/** Shows one color for a while. All that moves by `progress` in it starts at once. */
const show = (color: Arg, ms: number) => then(NOW, color, wait(ms));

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

const orange = { r: 255, g: 80, b: 0 };
/** Five stretches of different length, as the places where they meet. */
const CELLS = [0, 0.17, 0.44, 0.58, 0.83, 1].map((x) => Math.round(x * 512) / 512);
/** A stretch of the blade around `middle`. */
const stretch = (middle: Arg, length: Arg) => t('LinearSectionF', middle, length);
/** The blade with two pieces missing. */
const torn = (...pieces: [middle: number, length: number][]) => darkWhere(t('Sum', ...pieces.map(([m, l]) => stretch(part(m), part(l)))));
const TORN = [torn([0.2, 0.2], [0.75, 0.3]), torn([0.45, 0.25], [0.94, 0.12])] as const;
/** Noise, new for every LED in every frame, with at least `least` of the light gone. */
const snow = (least: number) => darkWhere(t('Scale', 'RandomPerLEDF', part(least), part(1)));
/** A soft light in the middle, at `level` of its brightness. */
const heart = (width: number, level: number) => litWhere(t('Scale', t('Bump', MIDDLE, part(width)), int(0), part(level)));
/** Orange at both ends of a dark blade. */
const hotEnds = t('Layers', DARK, ...[HILT, TIP].map((end) => t('AlphaL', orange, t('Bump', end, part(0.3)))));
/** Bright white patches, other ones in every frame. */
const bolt = t('Layers', DARK, t('AlphaL', 'White', t('BrownNoiseF', int(6000))));
/**
 * A number for each LED, 0 to 32767, that stays the same and looks picked by
 * chance: the middle of a square. These four numbers came out best of many at
 * blades of 60 to 160 LEDs, as even and as free of patterns as real chance.
 */
const remainder = (f: Arg, every: number, times: number) => t('Mult', t('ModF', f, int(every)), int(times * FULL));
const squared = remainder('RampF', 825, 33);
const grain = t('ModF', remainder(t('Mult', squared, squared), 1519, 39), int(FULL));

/** Blocks of the blade between the hilt and their place, one after another. `share(k)` is the time of the kth. */
function blocks(effect: 'EFFECT_IGNITION' | 'EFFECT_RETRACTION', ms: number, share: (k: number) => number, place: (k: number) => number): StyleNode {
  const count = 5;
  const total = (count * (count + 1)) / 2;
  const below = -0.5 / count;
  let at = 0;
  return show(litWhere(t('Sum', ...Array.from({ length: count }, (_, k) => {
    const takes = share(k) / total;
    const way = progress(effect, takes * ms, at * ms);
    at += takes;
    const own = (place(k) + 0.5) / count;
    const [from, to] = effect === 'EFFECT_IGNITION' ? [below, own] : [own, below];
    return stretch(t('Scale', way, part(from), part(to)), part(1 / count));
  }))), ms);
}

/**
 * A stretch that runs around the blade and grows. It ends a little early: just
 * under the full length ProffieOS can round its two ends to one spot, and then
 * shows nothing at all (transitions/color_cycle.h). A pace that ends slowly
 * stays there for several frames.
 */
const spin = (ms: number, startRpm: number, endRpm: number) =>
  together(t('TrColorCycleX', time(ms), startRpm, endRpm), wait(ms * 0.97));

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
  // Three sparks race to the tip and wait there. The blade comes after them.
  {
    id: 'sparks-first',
    paced: true,
    build: (ms) => {
      const spark = () => head(time(ms * 0.34), HILT, 420);
      return together(spark(), then(wait(ms * 0.13), spark()), then(wait(ms * 0.26), spark()),
        then(wait(ms * 0.36), wipe(speedsUp(time(ms * 0.64), 1.5))));
    },
  },
  // Five points light up, one here, one there, and grow until they meet.
  {
    id: 'seeds',
    paced: true,
    build: (ms) => show(litWhere(t('Sum', ...[0.32, 0, 0.5, 0.18, 0.42].map((at, i) => {
      const [from, to] = [CELLS[i]!, CELLS[i + 1]!];
      return stretch(part((from + to) / 2), t('Scale', progress('EFFECT_IGNITION', (0.98 - at) * ms, at * ms), int(0), part(to - from)));
    }))), ms),
  },
  // A streak leaves at the tip, comes back in at the hilt, and gets longer.
  { id: 'spin-up', paced: true, build: (ms) => spin(ms, 0, 480) },
  // Eight slats that open together.
  {
    id: 'blinds',
    paced: true,
    build: (ms) => show(darkWhere(t('IsLessThan',
      t('Scale', progress('EFFECT_IGNITION', ms), int(0), int(FULL / 8)), t('ModF', 'RampF', int(FULL / 8)))), ms),
  },
  // Blocks fly up from the hilt and pile up from the tip down.
  { id: 'stack-up', paced: true, build: (ms) => blocks('EFFECT_IGNITION', ms, (k) => 5 - k, (k) => 4 - k) },
  // A spark bounces between the ends, faster each time, until it all flashes.
  {
    id: 'ping-pong',
    paced: true,
    build: (ms) => then(
      ...[0.28, 0.2, 0.15, 0.11, 0.08].flatMap((takes, i) => [head(time(ms * takes), i % 2 ? TIP : HILT, 130), DARK]),
      wipeIn(time(ms * 0.06)), 'White', fade(ms * 0.12),
    ),
  },
  // Three rings spread from the middle, then the blade itself.
  {
    id: 'stone-drop',
    paced: true,
    build: (ms) => {
      const wave = () => ring(BLADE, speedsUp(time(ms * 0.5), 3), 230, time(ms * 0.9), MIDDLE);
      return together(wave(), then(wait(ms * 0.17), wave()), then(wait(ms * 0.34), wave()),
        then(wait(ms * 0.5), t('TrCenterWipeX', time(ms * 0.5), MIDDLE)));
    },
  },
  // The ends warm up, it blinks twice, and stays on.
  {
    id: 'neon-tube',
    paced: true,
    build: (ms) => {
      const warm = (end: StyleNode) => glow(orange, backwards(time(ms * 0.3)), end, 215);
      // A wait ends by showing what comes next.
      return then(together(warm(HILT), warm(TIP)), dimmed(0.35), wait(ms * 0.06), hotEnds, wait(ms * 0.15),
        dimmed(0.6), wait(ms * 0.06), hotEnds, wait(ms * 0.11), dimmed(0.7), fade(ms * 0.32));
    },
  },
  // Lightning twice in the dark. Then the thunder rolls in.
  {
    id: 'thunderclap',
    paced: true,
    build: (ms) => then(
      wait(ms * 0.04), bolt, fade(ms * 0.14), DARK, wait(ms * 0.1), bolt, fade(ms * 0.08), DARK, wait(ms * 0.18),
      'White', fade(ms * 0.12), dimmed(0.25), t('TrFadeX', speedsUp(time(ms * 0.34), 2)),
    ),
  },
  // Heats up like steel until it is white, then cools to its color.
  {
    id: 'red-hot',
    paced: true,
    build: (ms) => then(
      fade(ms * 0.35), { r: 130, g: 0, b: 0 }, fade(ms * 0.2), { r: 255, g: 60, b: 0 },
      fade(ms * 0.15), { r: 255, g: 190, b: 70 }, fade(ms * 0.1), 'White', fade(ms * 0.2),
    ),
  },
  // Static, with a torn picture coming through twice. Then it holds.
  {
    id: 'tune-in',
    paced: true,
    build: (ms) => then(
      NOW, snow(0.35), wait(ms * 0.3), TORN[0], wait(ms * 0.1), snow(0.25), wait(ms * 0.15), TORN[1], wait(ms * 0.1),
      snow(0.15), wait(ms * 0.1), BLADE, wait(ms * 0.08), snow(0), fade(ms * 0.17),
    ),
  },
  // A soft double beat from the middle, a pause, a strong one, and it lives.
  {
    id: 'first-beats',
    paced: true,
    build: (ms) => then(
      fade(ms * 0.07), heart(0.5, 0.6), fade(ms * 0.07), heart(0.2, 0.15), fade(ms * 0.07), heart(0.8, 0.8),
      t('TrFadeX', slowsDown(time(ms * 0.32), 3)), DARK, fade(ms * 0.07), heart(1, 0.8), t('TrFadeX', speedsUp(time(ms * 0.18), 2)), 'White', fade(ms * 0.22),
    ),
  },
  // Fills in jumps, and waits a little too long just before the end.
  {
    id: 'loading',
    paced: true,
    build: (ms) => then(
      NOW, darkWhere(t('Scale', t('SmoothStep', travel('EFFECT_IGNITION', 0, [
        { at: 0.05 * ms, takes: 0.12 * ms, to: 0.34 }, { at: 0.3 * ms, takes: 0.04 * ms, to: 0.42 }, { at: 0.42 * ms, takes: 0.14 * ms, to: 0.94 },
      ]), int(0)), int(0), part(0.9))),
      wait(ms * 0.86), 'White', fade(ms * 0.14),
    ),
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
  // Dies down to six embers. They go out one by one.
  {
    id: 'last-embers',
    paced: true,
    build: (ms) => {
      const spots = [0.36, 0.9, 0.08, 0.62, 0.22, 0.76];
      const left = (gone: number) => t('Layers', DARK, t('AlphaL', { r: 255, g: 70, b: 0 }, t('Sum', ...spots.slice(gone).map((p) => t('Bump', part(p), part(0.12))))));
      return then(fade(ms * 0.2), ...spots.flatMap((_, i) => [left(i), fade(ms * (i === 5 ? 0.25 : 0.11))]));
    },
  },
  // Flickers like a candle, goes out, and leaves a red wick and its smoke.
  {
    id: 'blown-out',
    paced: true,
    build: (ms) => then(
      NOW, darkWhere(t('Scale', 'RandomF', int(0), part(0.48))), wait(ms * 0.2), litTo(part(0.3)), fade(ms * 0.08), DARK,
      together(ring({ r: 70, g: 70, b: 80 }, time(ms * 0.72), 26, time(ms * 0.8), HILT), glow({ r: 255, g: 60, b: 0 }, time(ms * 0.72), HILT, 260)),
    ),
  },
  // The picture tears twice and turns to static.
  {
    id: 'signal-lost',
    paced: true,
    build: (ms) => then(
      wait(ms * 0.12), snow(0), wait(ms * 0.06), BLADE, wait(ms * 0.12), TORN[0], wait(ms * 0.08), BLADE, wait(ms * 0.08),
      TORN[1], wait(ms * 0.08), snow(0.2), t('TrFadeX', speedsUp(time(ms * 0.46), 2.5)),
    ),
  },
  // Off at once, except for a dim glow that takes its time.
  { id: 'afterglow', paced: true, build: (ms) => then(NOW, 'White', fade(ms * 0.1), dimmed(0.3), fade(ms * 0.9)) },
  // Comes apart in blocks that drop into the hilt.
  { id: 'unstack', paced: true, build: (ms) => blocks('EFFECT_RETRACTION', ms, (k) => k + 1, (k) => k) },
  // A gap runs around the blade, grows, and slows down.
  { id: 'spin-down', paced: true, build: (ms) => spin(ms, 480, 0) },
  // Eight sections are switched off, one here, one there.
  {
    id: 'lights-out',
    paced: true,
    build: (ms) => show(darkWhere(t('Sum', ...[5, 1, 7, 3, 0, 6, 2, 4].map((section, i) =>
      stretch(part((section + 0.5) / 8), t('Scale', progress('EFFECT_RETRACTION', ms * 0.02, ms * (0.02 + i * 0.125)), int(0), part(1 / 8)))))), ms),
  },
  // Two beats, the second one weaker. Then a dot runs out along a dark blade.
  {
    id: 'flatline',
    paced: true,
    build: (ms) => then(
      fade(ms * 0.12), dimmed(0.12), fade(ms * 0.06), dimmed(0.7), fade(ms * 0.14), dimmed(0.05), wait(ms * 0.08), dimmed(0.05),
      fade(ms * 0.06), dimmed(0.4), fade(ms * 0.12), DARK, head(time(ms * 0.42), HILT),
    ),
  },
  // What is left runs from end to end, a shorter piece each time.
  {
    id: 'slosh',
    paced: true,
    build: (ms) => show(litWhere(stretch(
      travel('EFFECT_RETRACTION', 0.5, [
        { at: 0, takes: 0.3 * ms, to: 0.1 }, { at: 0.3 * ms, takes: 0.34 * ms, to: 0.92 }, { at: 0.64 * ms, takes: 0.36 * ms, to: 0 },
      ]),
      t('Scale', progress('EFFECT_RETRACTION', ms), part(1), int(0)))), ms),
  },
  // A flame eats it from the tip and leaves it glowing red.
  {
    id: 'burn-down',
    paced: true,
    build: (ms) => together(
      then(wipeIn(time(ms * 0.7)), { r: 255, g: 130, b: 20 }, wait(ms * 0.3)),
      then(wait(ms * 0.08), wipeIn(time(ms * 0.7)), { r: 110, g: 14, b: 0 }, wait(ms * 0.22)),
      then(wait(ms * 0.3), wipeIn(time(ms * 0.7))),
    ),
  },
  // Falls apart light by light.
  {
    id: 'dust',
    paced: true,
    build: (ms) => show(darkWhere(t('IsLessThan', grain, progress('EFFECT_RETRACTION', ms))), ms),
  },
  // Flares up white and is gone. What is left flies out from the middle.
  {
    id: 'supernova',
    paced: true,
    build: (ms) => then(
      t('TrFadeX', speedsUp(time(ms * 0.3), 1.6)), 'White', fade(ms * 0.06), DARK,
      together(ring('White', time(ms * 0.45), 200, time(ms * 0.7), MIDDLE), ring(orange, time(ms * 0.64), 110, time(ms * 1.3), MIDDLE),
        glow({ r: 120, g: 10, b: 0 }, time(ms * 0.64), MIDDLE, 110)),
    ),
  },
  // Pressed into a white-hot stub at the hilt until it pops off the tip.
  {
    id: 'squeeze',
    paced: true,
    build: (ms) => together(
      then(fade(ms * 0.45), 'White', wait(ms * 0.55)),
      then(wipeIn(time(ms * 0.45)), t('Layers', 'White', litTo(part(0.16))), wait(ms * 0.2), DARK, head(slowsDown(time(ms * 0.35), 1.5), HILT, 130)),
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

/** The outline without what a pace adds: bent times, and ramps in several pieces. */
function parts(node: StyleNode): string {
  let [code, before] = [outline(shape(node)), ''];
  while (code !== before) {
    before = code;
    code = code
      .replace(/BendTimePow(?:Inv)?X<((?:ReverseTimeX<)?Int<#>>?),Int<#>>/g, '$1')
      .replace(/Trigger<EFFECT_\w+(?:,Int<#>)+>/g, 'ramp')
      .replace(/Sum<(?:Int<#>,)?Scale<ramp,Int<#>,Int<#>>(?:,Scale<ramp,Int<#>,Int<#>>)+>/g, 'ramp');
  }
  return code;
}

const known = new Map<SignatureTransition, string>();

/** The one of `all` that takes a pace and has the same parts as `node`. */
export function findByParts(all: readonly SignatureTransition[], node: StyleNode): SignatureTransition | undefined {
  const wanted = parts(node);
  return all.find((own) => {
    if (!own.paced) return false;
    if (!known.has(own)) known.set(own, parts(own.build(1000)));
    return known.get(own) === wanted;
  });
}
