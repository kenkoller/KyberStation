// ─── Looks for the combat effects and for swings ───
//
// Per effect, a choice of what the blade does. `config.effectLooks` holds the
// ids, `config.effectLookSettings` the sliders. This file is the only list:
// the editor, the docs and the hardware checks read it.
//
// Unset or unknown means the plain effect in ASTBuilder. Everything here is a
// ProffieOS layer, so the preview (which runs the exported code) shows it too.
//
// Two rules keep the parts of one look together on a real saber:
//  - Everything about a hit is worked out from one falling level, `since`,
//    which starts at full in the frame of the hit. No layer keeps time itself.
//  - `Sin`, `Saw`, `SlowNoise` and `RandomF` start anywhere, so two of them
//    never agree. Each is used once per look, or in parts that need not match.

import type { BladeConfig, RGB } from './ASTBuilder.js';
import type { EditColorKey } from './EditArgManager.js';
import { FULL, follow, int, part, t } from './motionStyles.js';
import { holdThenFade, quietFor } from './timers.js';
import type { StyleNode } from './types.js';

export type LookEffect = 'clash' | 'blast' | 'stab' | 'force' | 'lockup' | 'drag' | 'melt' | 'lightning' | 'swing';

/** The chosen look per effect. */
export type EffectLooks = Partial<Record<LookEffect, string>>;
/** Slider values per effect, for the look that is chosen there. */
export type EffectLookSettings = Partial<Record<LookEffect, Record<string, number>>>;

export interface LookSlider {
  id: string;
  label: string;
  min: number;
  max: number;
  default: number;
  unit: string;
}

export interface EffectLook {
  id: string;
  label: string;
  /** One line: what you see. */
  about: string;
  sliders: readonly LookSlider[];
  /** It runs along the blade, so a place chosen for the effect makes no difference. */
  noPlace?: true;
}

interface Look extends EffectLook {
  build: (c: LookInput) => StyleNode[];
}

/** What a look is built from. */
interface LookInput {
  /** Full for one frame when it happens. For a lockup: full while it lasts. */
  on: StyleNode;
  color: RGB;
  /** Where. The saber can't tell where it was hit, so usually a new spot each time. */
  at: StyleNode;
  /** How hard the hit was; full when that isn't known. */
  power: StyleNode;
  s: Record<string, number>;
}

// ─── Parts ───

type Color = RGB | 'White' | 'Black' | StyleNode;

const paint = (color: Color, ...alpha: StyleNode[]) => t('AlphaL', color, times(...alpha));
/** ProffieOS's Mult takes two. */
const times = (...f: StyleNode[]): StyleNode => f.reduceRight((rest, x) => t('Mult', x, rest));
/** Lights added without going over full. */
const both = (...f: StyleNode[]) => t('LayerFunctions', ...f);
/**
 * `from` when x is 0, `to` when it is full. ProffieOS multiplies in 32 bits, so
 * the two must be less than 2 apart: use `stretch` for more.
 */
const line = (x: StyleNode, from: number, to: number) => t('Scale', x, part(from), part(to));
/** Not for a bare sensor: ProffieOS's ClampF doesn't compile around a SingleValueAdapter. */
const clamp = (x: StyleNode) => t('ClampF', x, 0, FULL);
/**
 * Goes from `a` to `b` while x goes from `lo` to `hi`, and stays there outside.
 * The slope is rounded toward zero: one step past `b` would be a negative
 * opacity, which ProffieOS shows as a wrong color.
 */
const stretch = (x: StyleNode, lo: number, hi: number, a: number, b: number) => {
  const [from, to, start, end] = [lo, hi, a, b].map((v) => Math.round(v * FULL)) as [number, number, number, number];
  const slope = Math.trunc(((end - start) * FULL) / (to - from));
  return t('Scale', t('Subtract', t('ClampF', x, from, to), int(from)), int(start), int(start + slope));
};
const flip = (x: StyleNode) => line(x, 1, 0);
const square = (x: StyleNode) => t('Mult', x, x);
const less = (a: StyleNode, b: StyleNode) => t('IsLessThan', a, b);
const more = (a: StyleNode, b: StyleNode) => t('IsGreaterThan', a, b);

/** Full at the hit, then falls to nothing in `ms`. */
const since = (pulse: StyleNode, ms: number, holdMs = 0) =>
  t('HoldPeakF', pulse, int(holdMs), int(Math.max(1, (FULL * 1000) / ms)));
/** Stays bright for most of the time and is gone at the end. */
const lasting = (level: StyleNode) => flip(square(flip(level)));

const spot = (at: StyleNode, width: number) => t('Bump', at, part(width));
/** Sharp piece of the blade; `width` may move. */
const piece = (at: StyleNode, width: StyleNode) => t('LinearSectionF', at, width);
/** From the hilt up to a place. */
const below = (at: StyleNode, soft: number) => t('SmoothStep', at, part(-soft));
/** From a place up to the tip. */
const above = (at: StyleNode, soft: number) => t('SmoothStep', at, part(soft));
/** Two spots, the same distance to either side. */
const pair = (at: StyleNode, distance: StyleNode, width: number) =>
  both(spot(t('Sum', at, distance), width), spot(t('Subtract', at, distance), width));

/** Position of each LED, 0 at the hilt. */
const led = () => t('CenterDistF', int(0));
/** Counts far past full, so it works in sixteenths and scales up at the end. */
const SMALL = 1 / 16;
/** Up and down between hilt and tip, `trips` lengths of the blade as x falls to 0, where it is at `end`. */
const zigzag = (x: StyleNode, trips: number, end?: StyleNode) => {
  const way = line(x, 0, trips * SMALL);
  const m = t('ModF', end ? t('Sum', times(end, part(SMALL)), way) : way, part(2 * SMALL));
  return line(t('Scale', less(m, part(SMALL)), t('Subtract', part(2 * SMALL), m), m), 0, 1 / SMALL);
};
/** x times `amount`, for more than 2. */
const far = (x: StyleNode, amount: number) => {
  const steps = Math.ceil(amount / 1.9);
  return steps === 1 ? [line(x, 0, amount)] : Array.from({ length: steps }, () => line(x, 0, amount / steps));
};
/** Thin lines every `gap`, `width` wide, both in parts of the blade. */
const lines = (where: StyleNode, gap: number, width: number) => less(t('ModF', where, part(gap)), part(width));
/** The same uneven grain each time, so flakes and embers go out one by one. */
const GRAIN = 7100;
const grain = () => t('Sum', t('ModF', led(), int(4211)), t('ModF', led(), int(2903)));
/** Shows the grains that are below `level`. */
const grains = (level: StyleNode) => less(grain(), t('Scale', level, int(0), int(GRAIN)));

const crackle = (grade = 6000) => t('BrownNoiseF', int(grade));
/** Flickers with the sound, never fully out. */
const hum = (low = 0.6) => line(t('NoisySoundLevelCompat'), low, 1);
const swing = (degreesPerSecond: number) => t('SwingSpeed', degreesPerSecond);
/** Rises while `on`, falls when not. Half a second is the shortest fall: faster overflows in Scale. */
const build = (on: StyleNode, upMs: number, downMs: number) =>
  follow(on, t('Scale', on, int((FULL * 1000) / downMs), int((FULL * 1000) / upMs)));
/** `on` that fades out instead of stopping. */
const softly = (on: StyleNode, ms = 300) => since(on, ms);
const letGo = (on: StyleNode) => t('ThresholdPulseF', flip(on));
/** Another spot each time, the same for all layers that count the same pulse. */
const newSpot = (pulse: StyleNode, from = 0.15, to = 0.85) =>
  line(t('IncrementModuloF', pulse, int(FULL), int(20251)), from, to);
/** How many in a row, as a part of `max`. Back to none after `ms` without one. */
const streak = (pulse: StyleNode, max: number, ms: number) =>
  t('IncrementWithReset', pulse, less(since(pulse, ms), int(1)), int(FULL), int(Math.ceil(FULL / max)));
/** ProffieOS counts wave sizes backwards: 100 is about a fifth of the blade. */
const wave = (color: Color, fadeMs: number, size: number, ms: number, from: StyleNode, pulse: StyleNode) =>
  t('TransitionPulseL', t('TrWaveX', color, int(fadeMs), int(20 / size), int(ms), from), pulse);

// ─── Sliders ───

const slider = (id: string, label: string, min: number, max: number, value: number, unit: string): LookSlider =>
  ({ id, label, min, max, default: value, unit });
const percent = (id: string, label: string, value: number, min = 10, max = 100) => slider(id, label, min, max, value, '%');
const ms = (id: string, label: string, min: number, max: number, value: number) => slider(id, label, min, max, value, 'ms');
const seconds = (id: string, label: string, min: number, max: number, value: number) => slider(id, label, min, max, value, 's');
const swingAt = (value: number) => slider('speed', 'Swing speed for the full effect', 150, 900, value, '°/s');

// ─── Clash ───

const CLASH: readonly Look[] = [
  {
    id: 'fracture', label: 'Fracture',
    about: 'The blade cracks where it is hit and heals slowly. Harder hits crack further.',
    sliders: [percent('reach', 'How far it cracks', 70), ms('heal', 'Healing time', 500, 8000, 3000)],
    build: ({ on, color, at, power, s }) => {
      const open = () => piece(at, times(since(on, s.heal!), power, part((s.reach! / 100) * 1.3)));
      // Measured from the hit, so the cracks differ each time.
      const from = t('CenterDistF', t('Subtract', at, int(40000)));
      const cracks = (width: number) => both(lines(from, 0.145, width), lines(from, 0.223, width));
      return [paint(color, open(), cracks(0.046)), paint('Black', open(), cracks(0.017)), paint('White', spot(at, 0.25), since(on, 160))];
    },
  },
  {
    id: 'shockwave', label: 'Shockwave',
    about: 'Two rings race away from the hit and leave a dark wake. Harder hits throw them further.',
    sliders: [percent('reach', 'Reach', 80), ms('length', 'Length', 200, 2000, 600)],
    build: ({ on, color, at, power, s }) => {
      const level = since(on, s.length!);
      const ring = (scale: number) => times(flip(level), power, part((scale * s.reach!) / 100));
      return [
        paint('Black', pair(at, ring(0.8), 0.3), lasting(level), part(0.85)),
        paint(color, pair(at, ring(1.1), 0.16), lasting(level)),
      ];
    },
  },
  {
    id: 'bell', label: 'Bell',
    about: 'The whole blade rings like a struck bell: bright and dark bands swap places until it is quiet.',
    sliders: [ms('length', 'Ringing time', 500, 6000, 2200), slider('pitch', 'Pitch', 60, 900, 360, '/min')],
    build: ({ on, color, power, s }) => {
      const bands = (a: Color, b: Color) => t('Gradient', a, b, a, b, a, b, a);
      return [paint(t('Mix', t('Sin', int(s.pitch!)), bands(color, 'Black'), bands('Black', color)), since(on, s.length!), power)];
    },
  },
  {
    id: 'brownout', label: 'Brownout',
    about: 'The hit cuts the power. The blade goes dark and sputters back. Light taps only dim it.',
    sliders: [ms('length', 'Length', 300, 4000, 1300), percent('depth', 'How dark', 95, 20)],
    build: ({ on, color, power, s }) => [
      paint(color, since(on, 120)),
      paint('Black', less(t('SlowNoise', int(9000)), t('Scale', since(on, s.length!), int(-3000), int(40000))), power, part(s.depth! / 100)),
    ],
  },
  {
    id: 'combo', label: 'Combo',
    about: 'Every hit in quick succession fills more of the blade. Take a break and it drains.',
    sliders: [slider('hits', 'Hits to fill it', 2, 12, 5, ''), seconds('patience', 'Time between hits', 1, 10, 3)],
    build: ({ on, color, s }) => {
      const level = follow(streak(on, s.hits!, s.patience! * 1000), part(1.6));
      return [
        paint(t('Mix', level, color, 'White'), below(line(level, -0.1, 1.1), 0.15), crackleOver(0.55)),
        paint(color, since(on, 180)),
      ];
    },
  },
  {
    id: 'shrapnel', label: 'Shrapnel',
    about: 'White-hot pieces fly off both ways, slow down and cool to your color.',
    sliders: [percent('reach', 'How far they fly', 75), ms('length', 'Length', 300, 3000, 1000)],
    build: ({ on, color, at, power, s }) => {
      const level = since(on, s.length!);
      const flown = times(flip(square(level)), power, part(s.reach! / 100));
      const pieces = [1, 0.6, 0.27, -0.2, -0.5, -0.85].map((v) => spot(t('Sum', at, t('Mult', flown, part(v))), 0.12));
      return [paint(t('Mix', level, color, 'White'), both(...pieces), lasting(level)), paint('White', spot(at, 0.3), since(on, 120))];
    },
  },
  {
    id: 'frost', label: 'Frost',
    about: 'Ice creeps out from the hit, holds, then breaks off in flakes.',
    sliders: [percent('reach', 'Reach', 65), ms('hold', 'How long it stays', 200, 6000, 1500)],
    build: ({ on, color, at, power, s }) => {
      const ice = () => piece(at, times(flip(since(on, 450)), power, part((s.reach! / 100) * 1.5)));
      const left = holdThenFade(on, 450 + s.hold!, 900);
      return [paint(color, ice(), grains(left)), paint('White', ice(), grains(left), lines(led(), 0.071, 0.012))];
    },
  },
  {
    id: 'echo', label: 'Echo',
    about: 'The flash comes back again and again, each time weaker and smaller.',
    sliders: [slider('times', 'How many', 2, 6, 4, ''), ms('gap', 'Time between', 120, 800, 280)],
    build: ({ on, color, at, power, s }) => {
      const level = since(on, s.times! * s.gap!);
      return [paint(color, t('Bump', at, line(level, 0.15, 2.1)),
        line(t('ModF', line(level, 0, s.times! * SMALL), part(SMALL)), 0, 1 / SMALL), lasting(level), power)];
    },
  },
  {
    id: 'implosion', label: 'Implosion',
    about: 'All light is pulled into the hit, then bursts back out.',
    sliders: [ms('length', 'Length', 300, 2500, 900)],
    build: ({ on, color, at, s }) => {
      const level = since(on, s.length!);
      const out = less(level, part(0.4));
      const lit = t('Scale', out, stretch(level, 0.4, 1, 0, 1.95), stretch(level, 0, 0.4, 1.95, 0));
      return [
        paint('Black', flip(piece(at, lit)), more(level, int(0))),
        paint(color, piece(at, lit), out, stretch(level, 0, 0.4, 0, 1)),
        paint('White', spot(at, 0.12), flip(out), more(level, int(0))),
      ];
    },
  },
  {
    id: 'runoff', label: 'Runoff',
    about: 'Molten drops run from the hit to whichever end points down. Hold it steeper and they run faster.',
    sliders: [ms('length', 'Length', 800, 6000, 2200), percent('weight', 'Weight', 60)],
    build: ({ on, color, at, s }) => {
      const level = since(on, s.length!);
      const pull = (s.weight! / 100) * 1.7;
      const fallen = t('Mult', line(t('BladeAngle'), 0.95, -0.95), square(flip(level)));
      const drops = [1, 0.55, 0.22].map((v) => spot(t('Sum', at, t('Mult', fallen, part(v * pull))), 0.09));
      return [paint(t('Mix', square(level), color, 'White'), both(...drops), lasting(level))];
    },
  },
];

function crackleOver(low: number) {
  return line(crackle(4000), low, 1);
}

// ─── Blast ───

const BLAST: readonly Look[] = [
  {
    id: 'ricochet', label: 'Ricochet',
    about: 'The bolt bounces between hilt and tip, slower and slower, until it dies.',
    sliders: [slider('trips', 'Lengths of the blade', 2, 10, 5, ''), ms('length', 'Length', 600, 4000, 1700)],
    build: ({ on, color, at, s }) => {
      const level = since(on, s.length!);
      const where = zigzag(square(level), s.trips!, at);
      return [paint(color, spot(where, 0.32), lasting(level)), paint('White', spot(where, 0.1), lasting(level))];
    },
  },
  {
    id: 'ripples', label: 'Ripples',
    about: 'Three soft rings spread from the shot, like a stone dropped in water.',
    sliders: [percent('reach', 'Reach', 55), ms('length', 'Length', 400, 3000, 1200)],
    build: ({ on, color, at, s }) => {
      const level = since(on, s.length!);
      const ring = (scale: number) => pair(at, times(flip(level), part((scale * s.reach!) / 100)), 0.16);
      return [paint(color, both(ring(1), ring(0.62), ring(0.28)), level)];
    },
  },
  {
    id: 'crater', label: 'Crater',
    about: 'The shot burns a dark hole with glowing edges that slowly closes.',
    sliders: [percent('size', 'Size', 22, 5, 60), ms('length', 'Closing time', 300, 4000, 1200)],
    build: ({ on, color, at, s }) => {
      const level = since(on, s.length!);
      const size = s.size! / 100;
      return [
        paint(color, piece(at, line(level, 0, size + 0.12)), hum(0.7)),
        paint('Black', piece(at, line(level, 0, size))),
      ];
    },
  },
  {
    id: 'returnFire', label: 'Return fire',
    about: 'The blade catches the bolt, squeezes it to a point and fires it off the tip.',
    sliders: [ms('hold', 'How long it holds', 100, 1500, 450), ms('fly', 'Flight time', 80, 800, 260)],
    build: ({ on, color, at, s }) => {
      const level = since(on, s.hold! + s.fly!);
      const flight = s.fly! / (s.hold! + s.fly!);
      const where = t('Scale', stretch(level, 0, flight, 1, 0), at, part(1.15));
      const seen = more(level, int(0));
      return [paint(color, t('Bump', where, line(level, 0.16, 0.6)), seen), paint('White', spot(where, 0.12), seen)];
    },
  },
  {
    id: 'splitShot', label: 'Split shot',
    about: 'The bolt splits in two, and each half splits again.',
    sliders: [percent('spread', 'Spread', 70), ms('length', 'Length', 300, 2500, 900)],
    build: ({ on, color, at, s }) => {
      const level = since(on, s.length!);
      const first = times(stretch(level, 0.5, 1, 1, 0), part((s.spread! / 100) * 0.32));
      const second = times(stretch(level, 0, 0.5, 1, 0), part((s.spread! / 100) * 0.15));
      return [paint(t('Mix', level, color, 'White'),
        both(pair(t('Sum', at, first), second, 0.14), pair(t('Subtract', at, first), second, 0.14)), lasting(level))];
    },
  },
  {
    id: 'tally', label: 'Tally', noPlace: true,
    about: 'Every shot lights one more notch from the hilt up. Stop blocking and they go out.',
    sliders: [slider('shots', 'Notches', 4, 20, 8, ''), seconds('patience', 'How long they stay', 1, 15, 4)],
    build: ({ on, color, s }) => {
      const count = streak(on, s.shots!, s.patience! * 1000);
      return [
        paint(color, lines(led(), 1 / s.shots!, 0.62 / s.shots!), less(led(), count), stretch(since(on, s.patience! * 1000), 0, 1 / 6, 0, 1)),
        paint('White', less(led(), count), since(on, 200)),
      ];
    },
  },
  {
    id: 'grounded', label: 'Grounded',
    about: 'The shot is led down into the hilt, which swells with light and cools off.',
    sliders: [ms('length', 'Length', 300, 3000, 1000), percent('size', 'Glow at the hilt', 35)],
    build: ({ on, color, at, s }) => {
      const level = since(on, s.length!);
      const down = stretch(level, 0.5, 1, 0, 1);
      return [
        paint(color, below(times(at, down), 0.1), down),
        paint('White', spot(times(at, down), 0.1), more(level, part(0.45))),
        paint(color, spot(int(0), (s.size! / 100) * 2), stretch(level, 0, 0.5, 0, 1), stretch(level, 0.75, 1, 1, 0)),
      ];
    },
  },
];

// ─── Stab ───

const STAB: readonly Look[] = [
  {
    id: 'burnIn', label: 'Burn in',
    about: 'The tip turns white-hot, and the heat sinks back out through it as it cools.',
    sliders: [percent('reach', 'How deep', 45), ms('length', 'Cooling time', 400, 6000, 2000)],
    build: ({ on, color, s }) => {
      const level = since(on, s.length!);
      return [
        paint(color, above(line(level, 1.15, 1.05 - s.reach! / 100), 0.25)),
        paint('White', above(line(level, 1.4, 1.05 - (s.reach! / 100) * 0.5), 0.2)),
      ];
    },
  },
  {
    id: 'lance', label: 'Lance',
    about: 'All light shoots into the tip. The blade lights up again from the hilt.',
    sliders: [percent('depth', 'How dark it leaves the blade', 90, 20), ms('length', 'Length', 300, 3000, 1000)],
    build: ({ on, color, s }) => {
      const level = since(on, s.length!);
      const dark = times(below(stretch(level, 0.8, 1, 0.75, -0.15), 0.2), above(stretch(level, 0, 0.65, 1.05, -0.15), 0.2));
      return [
        paint('Black', dark, part(s.depth! / 100)),
        paint(color, above(part(0.8), 0.25), stretch(level, 0.8, 0.95, 1, 0), stretch(level, 0, 0.3, 0, 1)),
        paint('White', spot(part(1), 0.3), stretch(level, 0.8, 0.9, 1, 0), stretch(level, 0.3, 0.7, 0, 1)),
      ];
    },
  },
  {
    id: 'recoil', label: 'Recoil',
    about: 'The blade is pushed in and springs back out, a little less each time.',
    sliders: [percent('kick', 'Kick', 40, 10, 80), ms('length', 'Length', 300, 3000, 1100)],
    build: ({ on, color, s }) => {
      const level = since(on, s.length!);
      const end = line(times(level, zigzag(level, 5)), 1.03, 1 - s.kick! / 100);
      return [paint(color, spot(end, 0.14), lasting(level)), paint('Black', above(end, 0.02))];
    },
  },
  {
    id: 'drill', label: 'Drill',
    about: 'Bands of light screw forward into the tip.',
    sliders: [ms('length', 'Length', 300, 3000, 1000), slider('turns', 'Turns', 2, 15, 8, '')],
    build: ({ on, color, s }) => {
      const level = since(on, s.length!);
      const thread = lines(t('Sum', led(), line(level, 0, s.turns! * 0.12)), 0.12, 0.06);
      const end = () => above(line(level, 0.95, 0.4), 0.3);
      return [paint('Black', end(), lasting(level)), paint(color, end(), lasting(level), thread)];
    },
  },
];

// ─── Force ───

const FORCE: readonly Look[] = [
  {
    id: 'push', label: 'Push',
    about: 'A wall of light gathers speed from the hilt, leaves by the tip and drags the light along.',
    sliders: [percent('size', 'Size', 40), ms('length', 'Length', 300, 3000, 1000)],
    build: ({ on, color, s }) => {
      const level = since(on, s.length!);
      const front = line(square(flip(level)), -0.1, 1.3);
      return [
        paint('Black', below(front, 0.3), stretch(level, 0, 1 / 3, 0, 1), part(0.8)),
        paint(color, spot(front, (s.size! / 100) * 1.2), more(level, int(0))),
      ];
    },
  },
  {
    id: 'pull', label: 'Pull',
    about: 'Streaks are drawn from the tip into the hilt, faster and faster.',
    sliders: [slider('streaks', 'Streaks', 2, 16, 7, ''), ms('length', 'Length', 400, 4000, 1500)],
    build: ({ on, color, s }) => {
      const level = since(on, s.length!);
      const moving = t('Sum', led(), ...far(square(flip(level)), s.streaks! * 0.31));
      return [
        paint(color, lines(moving, 0.31, 0.07), lasting(level)),
        paint(color, spot(int(0), 0.7), flip(level), stretch(level, 0, 0.2, 0, 1)),
      ];
    },
  },
  {
    id: 'calm', label: 'Calm',
    about: 'The blade sinks to a low glow in the Force color and takes slow, deep breaths.',
    sliders: [slider('breaths', 'Breaths', 1, 5, 2, ''), seconds('length', 'Length', 1, 12, 5), percent('depth', 'Depth', 80, 20, 95)],
    build: ({ on, color, s }) => {
      const breath = zigzag(since(on, s.length! * 1000), s.breaths! * 2);
      return [paint(color, breath, part(0.7)), paint('Black', breath, part(s.depth! / 100))];
    },
  },
  {
    id: 'gather', label: 'Gather',
    about: 'Points of light from all over the blade drift together and flare up.',
    sliders: [ms('length', 'Length', 500, 5000, 1800)],
    build: ({ on, color, s }) => {
      const level = since(on, s.length!);
      const apart = square(clamp(line(level, -0.33, 1)));
      const points = [0.48, 0.31, 0.16, -0.22, -0.36, -0.5].map((v) => spot(t('Sum', part(0.5), t('Mult', apart, part(v))), 0.08));
      const burst = stretch(level, 0, 0.25, 0, 1);
      return [
        paint('Black', burst, part(0.75), stretch(level, 0.875, 1, 1, 0)),
        paint(color, both(...points), more(level, part(0.2))),
        paint(color, t('Bump', part(0.5), line(burst, 2, 0.1)), burst, less(level, part(0.25))),
      ];
    },
  },
  {
    id: 'stasis', label: 'Stasis',
    about: 'One point of light hangs in the air, trembling. Swing, and it lets go.',
    sliders: [slider('speed', 'Swing speed that lets it go', 80, 600, 250, '°/s'), percent('depth', 'How dark the rest gets', 60, 0, 95)],
    build: ({ on, color, s }) => {
      const held = t('IncrementWithReset', on, more(swing(s.speed!), part(0.98)), int(FULL), int(FULL));
      const go = since(times(letGo(held), more(since(held, 100), int(0))), 350);
      return [
        paint('Black', softly(held, 200), part(s.depth! / 100)),
        paint(color, spot(t('Sum', part(0.65), line(t('SlowNoise', int(4000)), -0.02, 0.02)), 0.16), held),
        paint(color, spot(line(go, 1.15, 0.65), 0.3), go),
      ];
    },
  },
];

// ─── Lockup ───

const LOCKUP: readonly Look[] = [
  {
    id: 'heat', label: 'Build heat',
    about: 'Heat builds and spreads the longer the blades stay locked. It vents both ways when you let go.',
    sliders: [seconds('build', 'Time to full heat', 1, 12, 4), percent('size', 'Size', 60)],
    build: ({ on, color, at, s }) => {
      const heat = build(on, s.build! * 1000, 900);
      return [
        paint(t('Mix', heat, color, 'White'), softly(on), t('Bump', at, line(heat, 0.2, (s.size! / 100) * 1.8)), hum()),
        wave(color, 700, 0.45, 600, at, times(letGo(on), more(heat, part(0.25)))),
      ];
    },
  },
  {
    id: 'grinder', label: 'Grinder',
    about: 'Sparks fly both ways from where the blades touch. Push harder and they fly faster.',
    sliders: [slider('speed', 'Speed', 30, 400, 130, '/min'), percent('reach', 'Reach', 70)],
    build: ({ on, color, at, s }) => {
      const flying = t('Sum', t('CenterDistF', at),
        t('Saw', t('Scale', swing(250), int(s.speed!), int(s.speed! * 4)), part(0.13), int(0)));
      return [
        paint(color, softly(on), spot(at, (s.reach! / 100) * 1.8), lines(flying, 0.13, 0.05)),
        paint('White', softly(on), spot(at, 0.16), hum()),
      ];
    },
  },
  {
    id: 'struggle', label: 'Struggle', noPlace: true,
    about: 'The other blade pushes down yours. Raise the blade and you push it back.',
    sliders: [percent('ease', 'How easily it moves', 50), percent('seam', 'Size of the clash point', 14, 5, 40)],
    build: ({ on, color, s }) => {
      const seam = follow(line(t('BladeAngle', 8000, 24000), 0.2, 0.85), part((s.ease! / 100) * 1.4));
      return [paint(color, softly(on), above(seam, 0.06), hum(0.7)), paint('White', softly(on), spot(seam, (s.seam! / 100) * 1.6), crackleOver(0.4))];
    },
  },
  {
    id: 'overload', label: 'Overload', noPlace: true,
    about: 'The blade pulses faster and faster until it blazes without a break.',
    sliders: [seconds('build', 'Time to overload', 1, 12, 4), slider('top', 'Fastest pulse', 200, 1200, 700, '/min')],
    build: ({ on, color, s }) => {
      const load = build(on, s.build! * 1000, 520);
      return [paint(t('Mix', square(load), color, 'White'), softly(on),
        both(t('Sin', t('Scale', square(load), int(50), int(s.top!)), part(0.08), part(0.95)), more(load, part(0.97))))];
    },
  },
  {
    id: 'bite', label: 'Bite',
    about: 'The other blade bites a dark gap into yours, deeper the longer you press. Its edges blaze.',
    sliders: [percent('size', 'Deepest bite', 35, 10, 70), seconds('build', 'Time to get there', 1, 12, 3)],
    build: ({ on, color, at, s }) => {
      const deep = build(on, s.build! * 1000, 520);
      const wide = (extra: number) => piece(at, line(deep, extra, s.size! / 100 + extra));
      return [
        paint(color, softly(on), wide(0.16), crackleOver(0.5)),
        paint('Black', softly(on), wide(0.03)),
      ];
    },
  },
];

// ─── Drag ───

const DRAG: readonly Look[] = [
  {
    id: 'flyingSparks', label: 'Flying sparks',
    about: 'Sparks jump from the tip and run up the blade. The faster you drag, the faster they run.',
    sliders: [slider('speed', 'Speed', 20, 200, 60, '/min'), percent('reach', 'How far they run', 60)],
    build: ({ on, color, s }) => {
      const reach = s.reach! / 100;
      const run = (k: number) => spot(
        t('Saw', t('Scale', swing(200), int(s.speed! * k), int(s.speed! * k * 5)), part(1.05), part(1 - reach)), 0.07);
      return [
        paint(color, softly(on), both(run(1), run(1.37), run(1.83)), above(part(1 - reach / 2), reach)),
        paint('White', softly(on), spot(part(1), 0.14), hum()),
      ];
    },
  },
  {
    id: 'embers', label: 'Embers',
    about: 'The longer you drag, the more embers glow. After you lift the tip they go out one by one.',
    sliders: [percent('reach', 'How far up', 60), seconds('build', 'Time to full glow', 1, 10, 3), seconds('cool', 'Time to go out', 1, 15, 4)],
    build: ({ on, color, s }) => {
      const glow = build(on, s.build! * 1000, s.cool! * 1000);
      const reach = s.reach! / 100;
      return [
        paint(color, grains(glow), above(part(1 - reach * 0.7), reach * 0.8), crackleOver(0.35)),
        paint('White', softly(on), spot(part(1), 0.18), hum()),
      ];
    },
  },
  {
    id: 'wornDown', label: 'Worn down',
    about: 'The ground grinds the blade shorter behind a glowing edge. Lift it and it grows back.',
    sliders: [percent('size', 'How much is worn off', 40, 10, 80), seconds('build', 'Time to get there', 1, 12, 4)],
    build: ({ on, color, s }) => {
      const edge = line(build(on, s.build! * 1000, 500), 1.05, 1 - s.size! / 100);
      return [paint(color, softly(on), spot(edge, 0.22), crackleOver(0.5)), paint('Black', above(edge, 0.02))];
    },
  },
  {
    id: 'chatter', label: 'Chatter',
    about: 'The tip skips over the ground, and every skip sends a jolt to the hilt.',
    sliders: [slider('skips', 'Skips', 40, 240, 110, '/min'), percent('size', 'Size of the jolt', 25, 10, 60)],
    build: ({ on, color, s }) => [
      wave(color, 420, s.size! / 100, 380, part(1),
        times(on, t('ThresholdPulseF', t('Saw', t('Scale', swing(200), int(s.skips!), int(s.skips! * 2))), part(0.5)))),
      paint(color, softly(on), spot(part(1), 0.1), hum()),
    ],
  },
];

// ─── Melt ───

const MELT: readonly Look[] = [
  {
    id: 'drip', label: 'Molten drops',
    about: 'The tip glows and drops run down the blade. Point it down and they fall off the tip.',
    sliders: [slider('speed', 'Speed', 6, 80, 24, '/min'), percent('size', 'Size of the glow', 30, 10, 60)],
    build: ({ on, color, s }) => {
      const drop = (k: number) => spot(
        t('Saw', int(s.speed! * k), part(1), line(t('BladeAngle'), 1.45, -0.5)), 0.11);
      return [
        paint(color, softly(on, 500), both(drop(1), drop(1.41), drop(0.73))),
        paint(color, softly(on, 500), above(part(1 - (s.size! / 100) * 0.7), s.size! / 100)),
        paint('White', softly(on, 500), spot(part(1), 0.2), hum()),
      ];
    },
  },
  {
    id: 'forge', label: 'Forge',
    about: 'Red, then your color, then white heat climbs from the tip. Roll the hilt to work it deeper.',
    sliders: [percent('reach', 'How far it climbs', 60), seconds('build', 'Time to full heat', 1, 12, 5)],
    build: ({ on, color, s }) => {
      const heat = times(build(on, s.build! * 1000, 1500), line(t('TwistAngle', 1), 0.75, 1));
      const step = (k: number) => above(line(heat, 1.08, 1.05 - (s.reach! / 100) * k), 0.12);
      return [paint({ r: 170, g: 0, b: 0 }, step(1.2)), paint(color, step(0.85)), paint('White', step(0.5))];
    },
  },
  {
    id: 'boil', label: 'Boiling',
    about: 'Bubbles swell in the hot metal at the tip, and pop.',
    sliders: [slider('speed', 'Bubbles', 20, 200, 70, '/min'), percent('size', 'Size', 25, 10, 50)],
    build: ({ on, color, s }) => {
      const size = s.size! / 100;
      const bubble = (at: number, k: number) => t('Bump', part(at), t('Saw', int(s.speed! * k), part(0.01), part(size)));
      return [
        paint('Black', softly(on, 500), above(part(0.7), 0.15), part(0.75)),
        paint(color, softly(on, 500), both(bubble(0.72, 1), bubble(0.81, 1.37), bubble(0.89, 0.81), bubble(0.97, 1.61))),
      ];
    },
  },
  {
    id: 'breakthrough', label: 'Breakthrough',
    about: 'A small spot heats up until the blade breaks through. Then a flash runs back to the hilt.',
    sliders: [seconds('build', 'Time to break through', 1, 12, 4), percent('size', 'Glow after that', 45)],
    build: ({ on, color, s }) => {
      const heat = build(on, s.build! * 1000, 600);
      const through = more(heat, part(0.985));
      return [
        paint(t('Mix', heat, color, 'White'), softly(on, 500), spot(part(1), 0.22), t('Scale', heat, hum(0.3), part(1))),
        paint(color, softly(through, 700), above(part(1 - (s.size! / 100) * 0.7), s.size! / 100)),
        wave('White', 700, 0.35, 600, part(1), t('ThresholdPulseF', through)),
      ];
    },
  },
];

// ─── Lightning block ───

const LIGHTNING: readonly Look[] = [
  {
    id: 'crawl', label: 'Crawling',
    about: 'Lightning crawls from the tip toward your hand. Raise the blade to push it back.',
    sliders: [percent('speed', 'How fast it crawls', 35), percent('reach', 'How close it gets', 90, 30)],
    build: ({ on, color, s }) => {
      const front = follow(t('Scale', on, part(1.2), line(t('BladeAngle'), 1 - s.reach! / 100, 0.9)), part((s.speed! / 100) * 1.2));
      return [paint(color, above(front, 0.08), crackle()), paint('White', softly(on), spot(front, 0.12), hum(0.5))];
    },
  },
  {
    id: 'strikes', label: 'Strikes',
    about: 'Single bolts hit the blade in random places, each with a white core.',
    sliders: [slider('rate', 'Bolts', 60, 900, 320, '/min'), percent('size', 'Size', 18, 5, 40)],
    build: ({ on, color, s }) => {
      const bolt = (what: Color, rate: number, size: number, fade: number) =>
        wave(what, fade, size, 500, t('RandomF'), times(on, t('ThresholdPulseF', t('Saw', int(rate)), part(0.5))));
      return [paint(color, softly(on, 500), part(0.25)), bolt(color, s.rate! * 0.61, (s.size! / 100) * 1.6, 260), bolt('White', s.rate!, s.size! / 100, 130)];
    },
  },
  {
    id: 'tether', label: 'Restless arcs',
    about: 'Thin arcs wander along the blade and never settle.',
    sliders: [percent('speed', 'How restless', 40), percent('size', 'Thickness', 12, 4, 30)],
    build: ({ on, color, s }) => {
      const arc = (k: number) => spot(t('SlowNoise', int(60 + s.speed! * 6 * k)), (s.size! / 100) * 1.4);
      return [
        paint('Black', softly(on, 500), part(0.6)),
        paint(color, softly(on, 500), both(arc(1), arc(1.3), arc(0.7)), line(t('RandomF'), 0.5, 1)),
        paint('White', softly(on, 500), arc(1.6), t('RandomF')),
      ];
    },
  },
  {
    id: 'charge', label: 'Soak it up',
    about: 'Bolts run down into the hilt and the charge climbs. Let go and it shoots out of the tip.',
    sliders: [seconds('build', 'Time to full charge', 1, 12, 4), slider('speed', 'Bolt speed', 60, 600, 220, '/min')],
    build: ({ on, color, s }) => {
      const charge = build(on, s.build! * 1000, 500);
      const falling = t('Sum', led(), t('Saw', int(s.speed!), int(0), part(0.37)));
      return [
        paint(color, softly(on), lines(falling, 0.37, 0.06)),
        paint(color, softly(on), below(line(charge, -0.05, 0.8), 0.1), hum()),
        wave('White', 600, 0.3, 450, int(0), times(letGo(on), more(charge, part(0.2)))),
      ];
    },
  },
  {
    id: 'thunder', label: 'Thunder',
    about: 'It breaks out from the middle, further the louder your sound font crackles.',
    sliders: [percent('reach', 'Reach', 90, 30), ms('fade', 'How fast it shrinks', 80, 1000, 300)],
    build: ({ on, color, s }) => {
      const loud = since(t('NoisySoundLevelCompat'), s.fade!);
      return [
        paint(color, softly(on), t('Bump', part(0.5), line(loud, 0.15, (s.reach! / 100) * 2)), crackle(3000)),
        paint('White', softly(on), t('Bump', part(0.5), line(loud, 0.05, (s.reach! / 100) * 0.5))),
      ];
    },
  },
];

// ─── Swing ───

const SWING: readonly Look[] = [
  {
    id: 'afterimage', label: 'Afterimage',
    about: 'Light climbs the blade with your swing and leaves an image that sinks slowly after it.',
    sliders: [swingAt(450), ms('length', 'How long it lingers', 300, 4000, 1300)],
    build: ({ color, s }) => {
      const now = line(since(swing(s.speed!), 160), -0.1, 1.05);
      const left = line(since(swing(s.speed!), s.length!, 100), -0.1, 1.05);
      return [paint(color, below(left, 0.12), above(now, 0.12)), paint('White', spot(now, 0.1), since(swing(s.speed!), 160))];
    },
  },
  {
    id: 'sonicBoom', label: 'Sonic boom',
    about: 'Break the speed limit and a ring snaps off the tip, runs to the hilt and leaves a bright wake.',
    sliders: [slider('speed', 'Speed limit', 150, 900, 420, '°/s'), ms('length', 'Length', 200, 1500, 500)],
    build: ({ color, s }) => {
      const level = since(t('ThresholdPulseF', swing(s.speed!), part(0.98), int(50)), s.length!);
      const ring = line(level, -0.15, 1.1);
      return [paint(color, above(ring, 0.05), level), paint('White', spot(ring, 0.14), more(level, int(0)))];
    },
  },
  {
    id: 'centrifuge', label: 'Centrifuge',
    about: 'Swinging throws the light outward: the hilt goes dark and the tip blazes.',
    sliders: [swingAt(450), percent('depth', 'How dark the hilt gets', 85, 20)],
    build: ({ color, s }) => {
      const thrown = since(swing(s.speed!), 400);
      return [paint('Black', below(line(thrown, -0.25, 0.75), 0.5), part(s.depth! / 100)), paint(color, above(line(thrown, 1.3, 0.75), 0.35))];
    },
  },
  {
    id: 'slipstream', label: 'Slipstream',
    about: 'Thin streaks rush to the tip, faster and denser with the swing.',
    sliders: [swingAt(400), percent('size', 'Length of the streaks', 9, 3, 25)],
    build: ({ color, s }) => {
      const fast = () => since(swing(s.speed!), 350);
      const rush = (gap: number, k: number) => less(
        t('ModF', t('Sum', led(), t('Saw', t('Scale', fast(), int(20 * k), int(420 * k)), part(gap), int(0))), part(gap)),
        line(fast(), 0, s.size! / 100));
      return [paint(color, stretch(fast(), 0, 0.5, 0, 1), both(rush(0.31, 1), rush(0.43, 1.3)))];
    },
  },
  {
    id: 'stoke', label: 'Stoke the fire',
    about: 'Swinging fans embers into a blaze that keeps burning after you stop.',
    sliders: [swingAt(450), ms('length', 'Burning time', 500, 8000, 2500)],
    build: ({ color, s }) => {
      const fire = since(swing(s.speed!), s.length!, 200);
      return [
        paint(color, grains(fire), crackleOver(0.4)),
        paint('White', grains(line(fire, -1.2, 0.5)), t('RandomF')),
      ];
    },
  },
  {
    id: 'doppler', label: 'Doppler',
    about: 'One color while the swing speeds up, the opposite one while it slows down.',
    sliders: [swingAt(500), percent('strength', 'Strength', 90)],
    build: ({ color, s }) => {
      const calm = follow(swing(s.speed!), int(50000));
      const change = (a: StyleNode, b: StyleNode) => stretch(t('Subtract', a, b), 0, 1 / 3, 0, 1);
      const max = Math.max(color.r, color.g, color.b);
      const min = Math.min(color.r, color.g, color.b);
      const opposite = { r: max + min - color.r, g: max + min - color.g, b: max + min - color.b };
      return [
        paint(color, change(swing(s.speed!), calm), part(s.strength! / 100)),
        paint(opposite, change(calm, swing(s.speed!)), part(s.strength! / 100)),
      ];
    },
  },
  {
    id: 'slosh', label: 'Slosh',
    about: 'The light sloshes back and forth like water after a swing, until it settles.',
    sliders: [swingAt(400), ms('length', 'Time to settle', 800, 8000, 3000), slider('pace', 'Pace', 20, 160, 60, '/min')],
    build: ({ color, s }) => {
      const stir = since(swing(s.speed!), s.length!, 100);
      return [paint(color, stretch(stir, 0, 0.5, 0, 1), spot(t('Sin', int(s.pace!), line(stir, 0.5, 0), line(stir, 0.5, 1)), 0.55))];
    },
  },
  {
    id: 'shutter', label: 'Shutter',
    about: 'Fast swings chop the blade into flickering segments, like an old film.',
    sliders: [swingAt(450), slider('segments', 'Segments', 3, 20, 9, ''), slider('rate', 'Flicker', 120, 1200, 600, '/min')],
    build: ({ color, s }) => {
      const gap = 1 / s.segments!;
      const shift = line(less(t('Saw', int(s.rate!)), part(0.5)), 0, gap / 2);
      const cut = lines(t('Sum', led(), shift), gap, gap / 2);
      return [paint(t('Mix', cut, color, 'Black'), clamp(line(since(swing(s.speed!), 200), -0.5, 1)))];
    },
  },
  {
    id: 'whip', label: 'Whip crack',
    about: 'Stop a fast swing short, and a crack runs from the hilt and bursts at the tip.',
    sliders: [slider('speed', 'Swing speed it needs', 150, 700, 300, '°/s'), ms('length', 'Length', 150, 1200, 450)],
    build: ({ color, s }) => {
      // Fast a moment ago and nearly still now.
      const wasFast = flip(quietFor(more(swing(s.speed!), part(0.98)), 250));
      const level = since(t('ThresholdPulseF', times(wasFast, less(swing(s.speed!), part(0.3)))), s.length!);
      return [
        paint(color, t('Bump', square(flip(stretch(level, 0.3, 1, 0, 1))), line(level, 0.08, 0.6)), more(level, part(0.25))),
        paint('White', above(part(0.8), 0.25), less(level, part(0.3)), stretch(level, 0, 0.3, 0, 1)),
      ];
    },
  },
];

// ─── The list ───

const CATALOG: Readonly<Record<LookEffect, readonly Look[]>> = {
  clash: CLASH, blast: BLAST, stab: STAB, force: FORCE,
  lockup: LOCKUP, drag: DRAG, melt: MELT, lightning: LIGHTNING, swing: SWING,
};

/** Every look, per effect. */
export const EFFECT_LOOKS: Readonly<Record<LookEffect, readonly EffectLook[]>> = CATALOG;

export const LOOK_EFFECTS = Object.keys(CATALOG) as LookEffect[];

/** What the saber does without a chosen look. */
export const PLAIN_LOOKS: Readonly<Record<LookEffect, string>> = {
  clash: 'The whole blade flashes.',
  blast: 'A short ripple somewhere on the blade.',
  stab: 'The same flash as a clash.',
  force: 'Nothing on the blade, only the sound.',
  lockup: 'The whole blade flickers.',
  drag: 'The whole blade flickers.',
  melt: 'The tip glows.',
  lightning: 'Stripes race along the blade.',
  swing: 'Nothing extra.',
};

export const DEFAULT_FORCE_COLOR: RGB = { r: 120, g: 190, b: 255 };
export const DEFAULT_SWING_COLOR: RGB = { r: 255, g: 255, b: 255 };

function findLook(config: BladeConfig, effect: LookEffect): Look | null {
  const chosen: unknown = (config.effectLooks as EffectLooks | null | undefined)?.[effect];
  return CATALOG[effect].find((x) => x.id === chosen) ?? null;
}

/** The chosen look, or null for the plain effect. */
export const chosenLook = (config: BladeConfig, effect: LookEffect): EffectLook | null => findLook(config, effect);

/** Slider values within their limits; whatever is missing or broken gets its default. */
export function lookSettings(look: EffectLook, saved: unknown): Record<string, number> {
  const values = (typeof saved === 'object' && saved !== null ? saved : {}) as Record<string, unknown>;
  return Object.fromEntries(look.sliders.map((x) => {
    const v = values[x.id];
    return [x.id, typeof v === 'number' && Number.isFinite(v) ? Math.max(x.min, Math.min(x.max, v)) : x.default];
  }));
}

const LOCKUP_TYPES: Partial<Record<LookEffect, string>> = {
  lockup: 'SaberBase::LOCKUP_NORMAL', drag: 'SaberBase::LOCKUP_DRAG',
  melt: 'SaberBase::LOCKUP_MELT', lightning: 'SaberBase::LOCKUP_LIGHTNING_BLOCK',
};

const ROLES: Partial<Record<LookEffect, EditColorKey>> = {
  clash: 'clashColor', blast: 'blastColor', stab: 'stabColor',
  lockup: 'lockupColor', drag: 'dragColor', melt: 'meltColor', lightning: 'lightningColor',
};

/** Which Edit Mode color a layer from here shows. */
const layerRoles = new WeakMap<StyleNode, EditColorKey>();
export const lookLayerRole = (layer: StyleNode): EditColorKey | undefined => layerRoles.get(layer);

/** How hard the hit was: a tap is a third, 14 g is full. */
const impact = () => line(t('ClashImpactF', 200, 1200), 0.35, 1);

/** The layers of the chosen look, or null for the plain effect. */
export function lookLayers(config: BladeConfig, effect: LookEffect, color: RGB): StyleNode[] | null {
  const look = findLook(config, effect);
  if (!look) return null;
  const lockup = LOCKUP_TYPES[effect];
  const on = lockup ? t('LockupPulseF', lockup) : t('EffectPulseF', `EFFECT_${effect.toUpperCase()}`);
  const placed = effect === 'lockup' ? config.lockupPosition : effect === 'blast' ? config.blastPosition : undefined;
  const at = typeof placed === 'number' && Number.isFinite(placed) ? part(Math.max(0, Math.min(1, placed)))
    : lockup ? part(0.55) : newSpot(on);
  const layers = look.build({
    on, color, at,
    power: effect === 'clash' ? impact() : part(1),
    s: lookSettings(look, (config.effectLookSettings as EffectLookSettings | null | undefined)?.[effect]),
  });
  const role = ROLES[effect];
  if (role) for (const layer of layers) layerRoles.set(layer, role);
  return layers;
}

// ─── For reactions ───

/** Looks of a hit that any reaction can use. */
export const REACTION_LOOKS = {
  crack: ['clash', 'fracture'],
  rings: ['blast', 'ripples'],
  shards: ['clash', 'shrapnel'],
  bounce: ['blast', 'ricochet'],
  bell: ['clash', 'bell'],
  freeze: ['clash', 'frost'],
  implode: ['clash', 'implosion'],
  drops: ['clash', 'runoff'],
} as const satisfies Record<string, readonly [LookEffect, string]>;

export type ReactionLook = keyof typeof REACTION_LOOKS;

/** A look set off by `pulse` instead of its own effect. `reach` is 0-100. */
export function reactionLook(id: ReactionLook, on: StyleNode, color: RGB, at: StyleNode, power: StyleNode, reach: number, lengthMs: number): StyleNode[] {
  const [effect, lookId] = REACTION_LOOKS[id];
  const look = CATALOG[effect].find((x) => x.id === lookId)!;
  const length = Math.max(100, lengthMs);
  return look.build({ on, color, at, power, s: { ...lookSettings(look, null), reach, length, heal: length, hold: length } });
}
