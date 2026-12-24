import type { Preset } from '../types.js';
import type { RecipeExpressionNode, SerializedBinding } from '../recipes/modulation/types.js';

/**
 * Blades with one idea each, made from layers, reactions, phases and live
 * routes. None of them comes from a film, a game or another blade here.
 *
 * Checked against ProffieOS's own code. Not tried on a saber yet.
 */

type Color = Preset['config']['baseColor'];
type Look = Partial<Preset['config']>;

const rgb = (r: number, g: number, b: number): Color => ({ r, g, b });
const WHITE = rgb(255, 255, 255);
const BLACK = rgb(0, 0, 0);

// ─── Parts ───
// The shapes are StyleLayer, Reaction and Phase in packages/engine/src/types.ts.
// This package doesn't import the engine, so tests/originals.test.ts checks
// that each part changes the exported code.

/** A band of color between two places, 0 (hilt) to 100 (tip). */
const band = (id: string, color: Color, from: number, to: number, softness = 3, strength = 100) =>
  ({ id, kind: 'color', color, from, to, softness, strength });

/** A spot of light, `width` % of the blade wide, that moves by itself or with the hand. */
const mover = (id: string, moves: string, color: Color, width: number, speed = 12, strength = 100) =>
  ({ id, kind: 'color', color, from: 0, to: width, softness: 0, strength, moves, speed });

interface Then {
  amount?: number;
  gradual?: boolean;
  while?: string;
  whileAmount?: number;
  color?: Color;
  style?: string;
  /** Where; the whole blade when left out. */
  at?: number | 'new';
  size?: number;
  strength?: number;
  hold?: number;
  fade?: number;
}

/** "When this happens, do that." Later ones cover earlier ones. */
const on = (id: string, when: string, action: string, { at, hold = 0, fade = 400, color = WHITE, size = 40, strength = 100, ...rest }: Then = {}) => ({
  id, when, do: action, color, size, strength, holdMs: hold, fadeMs: fade, ...rest,
  place: at === undefined ? 'all' : at === 'new' ? 'new' : 'spot',
  at: typeof at === 'number' ? at : 50,
});

/** A style that stands still and has no flicker of its own, from one color to another. */
const still = (color: Color, tip: Color = color): Look => ({ style: 'gradient', baseColor: color, gradientEnd: tip });

const EFFECTS = {
  clashColor: WHITE,
  lockupColor: rgb(255, 200, 80),
  blastColor: WHITE,
  shimmer: 0,
};

/** Several looks; `by` says what goes on to the next one. */
function phases(by: { by: string; amount?: number; fadeMs?: number }, looks: Array<Look & { name: string }>): Look {
  const complete = looks.map(({ name, ...look }) => ({ id: name.toLowerCase().replace(/\W+/g, '-'), name, look: { ...EFFECTS, ...look } }));
  return { ...complete[0]!.look, phases: complete, phase: 0, phaseSwitch: by };
}

// ─── Formulas for routes ───

const n = (value: number): RecipeExpressionNode => ({ kind: 'literal', value });
const ANGLE: RecipeExpressionNode = { kind: 'var', id: 'angle' };
const times = (lhs: RecipeExpressionNode, rhs: RecipeExpressionNode): RecipeExpressionNode => ({ kind: 'binary', op: '*', lhs, rhs });
const max = (...args: RecipeExpressionNode[]): RecipeExpressionNode => ({ kind: 'call', fn: 'max', args });

/** How far the base color goes, per channel, while the blade points up or down. */
function skyRoutes(up: Color, down: Color): SerializedBinding[] {
  const part = (name: string, tilt: RecipeExpressionNode, tiltText: string, change: Color) =>
    (['r', 'g', 'b'] as const).map((channel): SerializedBinding => ({
      id: `sky-${name}-${channel}`,
      source: null,
      expression: { source: `${tiltText} * ${change[channel]}`, ast: times(tilt, n(change[channel])) },
      target: `baseColor.${channel}`,
      combinator: 'add',
      amount: 1,
      label: `Sky, ${name}`,
      bypassed: false,
    }));
  return [
    ...part('raised', max(ANGLE, n(0)), 'max(angle, 0)', up),
    ...part('lowered', max(times(ANGLE, n(-1)), n(0)), 'max(angle * -1, 0)', down),
  ];
}

// ─── The preset ───

type Timing = Pick<Preset['config'], 'ignition' | 'retraction' | 'ignitionMs' | 'retractionMs'>;

const original = (id: string, name: string, description: string, look: Look, timing: Timing): Preset => ({
  id: `original-${id}`,
  name,
  character: 'Original',
  era: 'expanded-universe',
  affiliation: 'other',
  tier: 'detailed',
  continuity: 'creative',
  screenAccurate: false,
  author: 'KyberStation',
  description,
  config: { name, ledCount: 144, style: 'gradient', baseColor: WHITE, ...EFFECTS, ...look, ...timing },
});

const timing = (ignition: string, ignitionMs: number, retraction: string, retractionMs: number): Timing =>
  ({ ignition, ignitionMs, retraction, retractionMs });

// ─── Calm ───

const CAVE = rgb(3, 5, 20);

const waterClock = original('water-clock', 'Water Clock',
  'A drop falls from the tip into a pool halfway down, and a ring spreads out. It happens eight times a minute. A hit makes a ring of its own.',
  {
    ...still(rgb(0, 30, 130), rgb(0, 190, 220)),
    layers: [
      band('cave', CAVE, 50, 100, 1),
      // Both cross the middle halfway through a turn of 8 a minute, when `often` goes off.
      mover('drop', 'down', rgb(140, 220, 255), 7, 8),
      { ...band('pool', rgb(0, 30, 130), 0, 50, 1), kind: 'style', style: 'gradient' },
      band('surface', rgb(0, 210, 230), 48, 50, 2, 70),
    ],
    reactions: [
      on('ring', 'often', 'wave', { amount: 8, color: rgb(150, 235, 255), at: 50, size: 30, hold: 2600, fade: 1500 }),
      on('splash', 'often', 'color', { amount: 8, color: WHITE, at: 50, size: 14, hold: 60, fade: 450 }),
      on('hit', 'clash', 'wave', { color: rgb(150, 235, 255), at: 'new', size: 30, hold: 1300, fade: 900 }),
    ],
    clashColor: rgb(90, 190, 255),
    blastColor: rgb(120, 230, 255),
    lockupColor: rgb(120, 220, 255),
  },
  timing('standard', 900, 'drain', 900));

const FIREFLY = rgb(190, 255, 30);
/** Each one has its own pace, `perMinute`. */
const firefly = (id: string, perMinute: number, at: number | 'new', patience = 1) =>
  on(id, 'often', 'color', { amount: perMinute, while: 'still', whileAmount: patience, color: FIREFLY, at, size: 9, hold: 250, fade: 1500 });

const fireflies = original('fireflies', 'Fireflies',
  'A meadow at night. Hold still and fireflies come out. After eight seconds there are more of them. Move, and they are gone.',
  {
    ...still(rgb(2, 52, 22), rgb(6, 22, 66)),
    reactions: [
      firefly('one', 13, 'new'), firefly('two', 17, 27), firefly('three', 11, 81),
      firefly('four', 19, 'new', 8), firefly('five', 14, 46, 8), firefly('six', 16, 66, 8), firefly('seven', 12, 12, 8),
    ],
    clashColor: rgb(120, 170, 60),
    blastColor: FIREFLY,
    lockupColor: rgb(160, 220, 40),
  },
  timing('standard', 1200, 'fadeout', 1200));

/** Where, and how bright. */
const STARS = [[24, 60], [39, 100], [52, 45], [67, 85], [79, 55], [93, 100]] as const;

const sundial = original('sundial', 'Sundial',
  'Raise the blade and the sun climbs to the tip in a blue sky. Hold it level for sunset. Point it down for night and stars.',
  {
    // The hilt is the horizon. Sunset at rest; day and night are what the angle adds to it.
    ...still(rgb(255, 60, 10), rgb(28, 8, 110)),
    modulation: { version: 1, bindings: skyRoutes(rgb(-1, 0.45, 0.95), rgb(-0.98, -0.22, 0.06)) },
    layers: [
      mover('glow', 'tilt', rgb(255, 130, 0), 46, 12, 85),
      mover('sun', 'tilt', rgb(255, 235, 150), 20),
    ],
    reactions: [
      on('dusk', 'down', 'color', { gradual: true, color: rgb(5, 4, 40), strength: 92, fade: 600 }),
      ...STARS.map(([at, strength], i) =>
        on(`star-${i + 1}`, 'down', 'color', { color: rgb(225, 235, 255), at, size: 5, strength, fade: 700 + 250 * i })),
    ],
    lockupColor: rgb(255, 220, 140),
  },
  timing('standard', 700, 'fadeout', 900));

const splitLight = original('split-light', 'Split Light',
  'Plain warm white. Roll your wrist a quarter turn and the white splits into every color, side by side. Roll back and it is white again.',
  {
    ...still(rgb(255, 232, 200)),
    blendSecondaryStyle: 'prism',
    facets: 6,
    rotationSpeed: 0,
    modulation: {
      version: 1,
      bindings: [{ id: 'split', source: 'twist', expression: null, target: 'blendSecondaryAmount', combinator: 'add', amount: 1, label: 'Twist splits the light', bypassed: false }],
    },
    clashColor: rgb(255, 120, 200),
    blastColor: rgb(80, 160, 255),
    lockupColor: rgb(255, 120, 40),
  },
  timing('center', 450, 'center', 500));

const WAX = rgb(70, 34, 10);

const candleWalk = original('candle-walk', 'Candle Walk',
  'A candle with its flame at the tip. Move gently and it stays lit. Swing and it blows out, then lights again when you slow down.',
  {
    ...still(WAX, rgb(190, 110, 40)),
    colorFlickerRate: 35,
    colorFlickerDepth: 35,
    layers: [
      band('wick', rgb(40, 8, 0), 78, 100, 2),
      band('flame', rgb(255, 90, 0), 81, 100, 6),
      band('core', rgb(255, 215, 110), 85, 95, 7),
    ],
    reactions: [
      on('flutter', 'swing', 'flicker', { amount: 240, gradual: true, color: rgb(60, 10, 0), at: 95, size: 45, strength: 80, fade: 300 }),
      on('out', 'swing', 'dark', { amount: 240, strength: 93, hold: 1200, fade: 900 }),
      on('smoke', 'swing', 'color', { amount: 240, color: rgb(70, 75, 90), at: 100, size: 32, strength: 70, hold: 500, fade: 1300 }),
      on('ember', 'swing', 'color', { amount: 240, color: rgb(255, 30, 0), at: 80, size: 6, hold: 1500, fade: 700 }),
    ],
    clashColor: rgb(255, 170, 70),
    lockupColor: rgb(255, 150, 30),
  },
  timing('standard', 800, 'fadeout', 700));

// ─── Violent ───

const DYNAMITE = rgb(190, 0, 0);

const shortFuse = original('short-fuse', 'Short Fuse',
  'Use the Force effect to light it. A spark burns down the blade from the tip, and five seconds later it blows up.',
  {
    ...still(DYNAMITE),
    // The explosion starts at once but waits under a cover that lasts five seconds.
    reactions: [
      on('fireball', 'force', 'color', { color: rgb(255, 80, 0), hold: 5500, fade: 2600 }),
      on('debris', 'force', 'crackle', { color: rgb(255, 190, 40), hold: 5600, fade: 1800 }),
      on('flash', 'force', 'color', { color: WHITE, hold: 5120, fade: 350 }),
      on('burnt', 'force', 'color', { color: rgb(16, 12, 12), hold: 5000, fade: 10 }),
      on('spark', 'force', 'fill', { color: rgb(255, 220, 110), hold: 330, fade: 5000 }),
      on('fuse', 'force', 'fill', { color: DYNAMITE, hold: 0, fade: 5000 }),
    ],
    clashColor: rgb(255, 200, 120),
    lockupColor: rgb(255, 150, 40),
  },
  timing('spark', 500, 'standard', 500));

const aftershock = original('aftershock', 'Aftershock',
  'Hit something and the ground shakes three times: at once, a second later, and once more when you thought it was over.',
  {
    ...still(rgb(60, 80, 10), rgb(130, 45, 10)),
    // Covers that look like the blade at rest hide the second and third shock until it is their turn.
    reactions: [
      on('third', 'clash', 'crackle', { color: rgb(255, 110, 0), strength: 55, hold: 3400, fade: 500 }),
      on('calm-again', 'clash', 'style', { style: 'gradient', color: rgb(60, 80, 10), hold: 2900, fade: 10 }),
      on('second', 'clash', 'crackle', { color: rgb(255, 150, 20), strength: 80, hold: 1650, fade: 450 }),
      on('calm', 'clash', 'style', { style: 'gradient', color: rgb(60, 80, 10), hold: 1200, fade: 10 }),
      on('first', 'clash', 'crackle', { color: rgb(255, 225, 140), hold: 200, fade: 450 }),
    ],
    lockupColor: rgb(255, 130, 20),
    blastColor: rgb(255, 190, 90),
  },
  timing('crackle', 450, 'standard', 500));

const VOID = rgb(14, 4, 26);

const collider = original('collider', 'Collider',
  'Two sparks race in from both ends and smash together in the middle, fifteen times a minute.',
  {
    ...still(VOID),
    layers: [
      mover('from-hilt', 'up', rgb(0, 210, 255), 12, 15),
      mover('from-tip', 'down', rgb(255, 0, 130), 12, 15),
    ],
    // `often` goes off when both are in the middle.
    reactions: [
      on('gone', 'often', 'color', { amount: 15, color: VOID, hold: 1950, fade: 20 }),
      on('heat', 'often', 'color', { amount: 15, color: rgb(150, 40, 255), at: 50, size: 90, hold: 60, fade: 1500 }),
      on('shards', 'often', 'sparks', { amount: 15, color: rgb(255, 210, 160), hold: 150, fade: 1000 }),
      on('shock', 'often', 'wave', { amount: 15, color: WHITE, at: 50, size: 45, hold: 600, fade: 500 }),
      on('smash', 'often', 'color', { amount: 15, color: WHITE, at: 50, size: 55, hold: 50, fade: 350 }),
    ],
    clashColor: rgb(255, 180, 255),
    blastColor: rgb(0, 210, 255),
    lockupColor: rgb(255, 120, 255),
  },
  timing('center', 300, 'center', 240));

const siphon = original('siphon', 'Siphon',
  'Lock blades and red light streams down into your hilt. Let go and your blade keeps the stolen color, then takes eight seconds to turn back.',
  {
    ...still(rgb(70, 0, 210), rgb(110, 20, 255)),
    reactions: [
      on('stolen', 'lockup', 'color', { color: rgb(255, 0, 20), hold: 500, fade: 8000 }),
      on('stream', 'lockup', 'style', { style: 'cascade', color: rgb(255, 0, 20), hold: 0, fade: 500 }),
    ],
    lockupPosition: 0.7,
    lockupRadius: 0.2,
    lockupColor: rgb(255, 190, 170),
  },
  timing('standard', 300, 'standard', 500));

const stinger = original('stinger', 'Stinger',
  'Stab something. The venom shoots out of the tip and leaves the blade empty. It needs five seconds to run back in.',
  {
    ...still(rgb(60, 230, 0), rgb(170, 255, 0)),
    reactions: [
      on('empty', 'stab', 'fill', { color: rgb(8, 24, 10), hold: 700, fade: 5000 }),
      on('squirt', 'stab', 'wave', { color: rgb(230, 255, 120), at: 0, size: 60, hold: 260, fade: 500 }),
      on('drip', 'stab', 'sparks', { color: rgb(200, 255, 60), at: 100, size: 45, hold: 500, fade: 900 }),
    ],
    clashColor: rgb(220, 255, 140),
    lockupColor: rgb(230, 255, 60),
  },
  timing('stab', 250, 'drain', 600));

// ─── Playful ───

const LID = rgb(40, 0, 52);

const watcher = original('watcher', 'Watcher',
  'An eye that looks where you point it: up, down or straight ahead. It blinks, it shuts when you hit something, and it falls asleep when it hangs at your side.',
  {
    ...still(rgb(165, 150, 135)),
    layers: [
      mover('iris', 'tilt', rgb(0, 190, 60), 34),
      mover('iris-center', 'tilt', rgb(0, 190, 60), 26),
      mover('pupil', 'tilt', BLACK, 13),
      mover('pupil-center', 'tilt', BLACK, 9),
      band('lower-lid', LID, 0, 16, 6),
      band('upper-lid', LID, 84, 100, 6),
    ],
    reactions: [
      on('blink', 'random', 'color', { amount: 3, color: LID, hold: 90, fade: 110 }),
      on('asleep', 'still', 'color', { amount: 3, while: 'down', color: LID, hold: 0, fade: 500 }),
      on('shut', 'clash', 'color', { color: LID, hold: 900, fade: 300 }),
    ],
    clashColor: rgb(255, 60, 60),
    lockupColor: rgb(255, 40, 40),
  },
  timing('center', 500, 'center', 400));

const badReception = original('bad-reception', 'Bad Reception',
  'Nothing but static. Raise the blade like an antenna and a picture comes through. Straight up it is clear: bright bars in five colors.',
  {
    style: 'automata',
    baseColor: rgb(205, 215, 230),
    generationSpeed: 24,
    reactions: [
      on('tuning', 'up', 'style', { gradual: true, style: 'lightPainter', color: rgb(255, 0, 0), strength: 70, fade: 200 }),
      on('clear', 'up', 'style', { style: 'lightPainter', color: rgb(255, 0, 0), fade: 200 }),
    ],
    lockupColor: rgb(120, 160, 255),
  },
  timing('glitch', 500, 'flickerOut', 500));

const statues = original('statues', 'Statues',
  'Green means move, red means freeze. It changes when you least expect it. Move on red and the alarm goes off.',
  phases({ by: 'random', amount: 2, fadeMs: 120 }, [
    { name: 'Move', ...still(rgb(0, 190, 40), rgb(30, 255, 0)), motionSwingBrighten: 55 },
    {
      name: 'Freeze', ...still(rgb(200, 0, 0)),
      reactions: [
        on('alarm', 'swing', 'color', { amount: 130, color: rgb(255, 150, 0), hold: 900, fade: 300 }),
        on('strobe', 'swing', 'flicker', { amount: 130, color: WHITE, hold: 900, fade: 300 }),
      ],
    },
  ]),
  timing('standard', 300, 'standard', 400));

const oldBulb = original('old-bulb', 'Old Bulb',
  'It comes on dull red and takes ten seconds to warm up to yellow white. Knock it and the light cuts out, then warms up again.',
  {
    ...still(rgb(255, 165, 60), rgb(255, 200, 105)),
    reactions: [
      on('warming', 'ignite', 'color', { color: rgb(90, 5, 0), hold: 900, fade: 9000 }),
      on('cooled', 'clash', 'color', { color: rgb(90, 5, 0), hold: 700, fade: 4500 }),
      on('loose', 'clash', 'flicker', { color: rgb(255, 210, 130), hold: 450, fade: 250 }),
      on('cut', 'clash', 'dark', { hold: 160, fade: 60 }),
    ],
    clashColor: rgb(255, 230, 170),
    lockupColor: rgb(255, 240, 200),
  },
  timing('stutter', 500, 'fadeout', 1300));

const confetti = (id: string, color: Color, strength = 100) =>
  on(id, 'still', 'sparks', { amount: 1, while: 'down', color, strength, hold: 1500, fade: 2500 });

const encore = original('encore', 'Encore',
  'Take a bow. Point the blade at the floor and hold it still for a second. The curtain goes dark and confetti comes down.',
  {
    ...still(rgb(150, 0, 20), rgb(205, 0, 30)),
    layers: [
      band('hem', rgb(255, 160, 20), 0, 5, 2),
      band('rail', rgb(255, 160, 20), 95, 100, 2),
      mover('spotlight', 'drift', rgb(255, 130, 90), 34, 6, 45),
    ],
    reactions: [
      on('lights-out', 'still', 'color', { amount: 1, while: 'down', color: rgb(16, 6, 24), strength: 96, hold: 1700, fade: 2600 }),
      confetti('pink', rgb(255, 0, 130)), confetti('yellow', rgb(255, 200, 0)), confetti('blue', rgb(0, 130, 255)),
    ],
    lockupColor: rgb(255, 190, 80),
  },
  timing('center', 900, 'center', 900));

// ─── A story over a fight ───

const PORCELAIN = still(rgb(10, 40, 150), rgb(40, 90, 220));
const GOLD = rgb(255, 150, 10);
const SEAMS = [62, 27, 81, 44];
const seam = (at: number, i: number) => band(`seam-${i}`, GOLD, at - 1.6, at + 1.6, 1.5);

const mended = original('mended', 'Mended',
  'Every hit cracks the blue blade, and gold runs in to mend it. Four hits leave four gold seams. The fifth turns the whole blade to gold, and the next one starts it over.',
  phases({ by: 'clash', fadeMs: 80 }, [
    { name: 'Whole', ...PORCELAIN },
    ...SEAMS.map((at, i) => ({
      name: `${i + 1} mended`,
      ...PORCELAIN,
      layers: SEAMS.slice(0, i + 1).map(seam),
      reactions: [on('molten', 'clash', 'color', { color: rgb(255, 235, 170), at, size: 22, hold: 150, fade: 1300 })],
    })),
    {
      name: 'Gold',
      ...still(GOLD, rgb(255, 185, 50)),
      reactions: [on('pour', 'clash', 'wave', { color: rgb(255, 250, 220), at: 50, size: 60, hold: 700, fade: 700 })],
    },
  ]),
  timing('standard', 350, 'standard', 500));

const EMPTY = rgb(18, 12, 26);
const health = (name: string, left: number, color: Color, more: Look = {}): Look & { name: string } => ({
  name,
  ...still(color),
  layers: left < 100 ? [band('lost', EMPTY, left, 100, 2)] : [],
  reactions: [on('damage', 'clash', 'color', { color: rgb(255, 255, 255), at: left + 10, size: 26, hold: 120, fade: 500 })],
  ...more,
});

const hitPoints = original('hit-points', 'Hit Points',
  'The blade is your health. Each hit takes a fifth of it: green, yellow, orange, red. The fifth hit knocks you out, and one more brings you back.',
  phases({ by: 'clash', fadeMs: 60 }, [
    health('Full', 100, rgb(0, 230, 40), { reactions: [on('revive', 'clash', 'wave', { color: rgb(200, 255, 210), at: 0, size: 60, hold: 600, fade: 700 })] }),
    health('Four left', 80, rgb(90, 230, 0)),
    health('Three left', 60, rgb(255, 190, 0)),
    health('Two left', 40, rgb(255, 90, 0)),
    health('Last one', 20, rgb(255, 0, 0), { style: 'sithFlicker', flickerRate: 1.5, flickerMinBright: 0.25 }),
    {
      name: 'Out', ...still(EMPTY),
      reactions: [on('knockout', 'clash', 'crackle', { color: rgb(255, 0, 0), hold: 250, fade: 1200 })],
    },
  ]),
  timing('standard', 400, 'standard', 500));

const starDeath = original('star-death', 'Death of a Star',
  'Every third hit ages the star. Blue and steady, then red and swollen. Then it explodes, and all that is left is one spark racing up and down in the dark.',
  phases({ by: 'clashes', amount: 3, fadeMs: 700 }, [
    { name: 'Young', ...still(rgb(20, 70, 255), rgb(60, 130, 255)), colorBrightnessWave: 25 },
    { name: 'Swollen', style: 'sithFlicker', baseColor: rgb(255, 30, 0), flickerRate: 0.2, flickerMinBright: 0.45 },
    {
      name: 'Exploded', style: 'nebula', baseColor: rgb(255, 60, 160),
      reactions: [
        on('glow', 'clashes', 'color', { amount: 3, color: rgb(255, 150, 40), hold: 900, fade: 3500 }),
        on('front', 'clashes', 'wave', { amount: 3, color: rgb(120, 200, 255), at: 50, size: 60, hold: 1400, fade: 1600 }),
        on('blast', 'clashes', 'color', { amount: 3, color: WHITE, hold: 500, fade: 900 }),
      ],
    },
    { name: 'Remnant', style: 'neutron', baseColor: rgb(130, 160, 255), neutronSpeed: 2.4 },
  ]),
  timing('pulse-wave', 600, 'fadeout', 900));

const STEEL = still(rgb(16, 22, 40), rgb(24, 30, 52));
const ROUND = rgb(255, 130, 10);
const ROUNDS = [16, 33, 50, 67, 84];

const sixShots = original('six-shots', 'Six Shots',
  'Each blaster block loads a round, and you can count them on the blade. The sixth fires them all.',
  phases({ by: 'blast', fadeMs: 40 }, [
    {
      name: 'Empty', ...STEEL,
      reactions: [
        on('smoke', 'blast', 'color', { color: rgb(255, 60, 0), hold: 150, fade: 1600 }),
        on('fire', 'blast', 'crackle', { color: rgb(255, 210, 90), hold: 350, fade: 900 }),
        on('shot', 'blast', 'wave', { color: WHITE, at: 0, size: 90, hold: 180, fade: 400 }),
      ],
    },
    ...ROUNDS.map((at, i) => ({
      name: `${i + 1} loaded`,
      ...STEEL,
      layers: ROUNDS.slice(0, i + 1).map((x, k) => band(`round-${k}`, ROUND, x - 5, x + 5, 2)),
      reactions: [on('click', 'blast', 'color', { color: WHITE, at, size: 24, hold: 60, fade: 350 })],
    })),
  ]),
  timing('standard', 250, 'standard', 400));

const oath = original('oath', 'Oath',
  'Raise the blade straight up and hold it still for two seconds, like a salute. It turns to gold and stays gold for the next twenty seconds.',
  {
    ...still(rgb(50, 75, 130), rgb(110, 140, 200)),
    reactions: [
      on('gold', 'still', 'color', { amount: 2, while: 'up', color: rgb(255, 140, 0), hold: 20000, fade: 3000 }),
      on('glint', 'still', 'sparks', { amount: 2, while: 'up', color: rgb(255, 240, 170), strength: 45, hold: 20000, fade: 2000 }),
      on('sworn', 'still', 'wave', { amount: 2, while: 'up', color: WHITE, at: 0, size: 70, hold: 1200, fade: 1400 }),
    ],
    lockupColor: rgb(255, 240, 190),
  },
  timing('standard', 500, 'standard', 700));

// ─── Skill ───

const LEVEL_LIQUID = rgb(170, 200, 0);

const spiritLevel = original('spirit-level', 'Spirit Level',
  'A bubble floats to the higher end, as in a builder’s level. Keep it between the two marks and both ends turn green. Hold it there for three seconds and a white pulse runs out from the middle.',
  {
    ...still(LEVEL_LIQUID),
    layers: [
      mover('rim', 'tilt', rgb(70, 95, 0), 27),
      mover('bubble', 'tilt', rgb(245, 255, 200), 17),
      band('mark-1', BLACK, 37, 39, 0.5),
      band('mark-2', BLACK, 61, 63, 0.5),
    ],
    reactions: [
      on('good-1', 'level', 'color', { color: rgb(0, 255, 50), at: 0, size: 55, fade: 250 }),
      on('good-2', 'level', 'color', { color: rgb(0, 255, 50), at: 100, size: 55, fade: 250 }),
      on('steady', 'still', 'wave', { amount: 3, while: 'level', color: WHITE, at: 50, size: 45, hold: 900, fade: 900 }),
    ],
    lockupColor: rgb(255, 255, 160),
  },
  timing('center', 400, 'center', 400));

const LAMPS = [
  { at: 10, speed: 120, color: rgb(0, 220, 40) },
  { at: 30, speed: 230, color: rgb(120, 230, 0) },
  { at: 50, speed: 340, color: rgb(255, 190, 0) },
  { at: 70, speed: 460, color: rgb(255, 80, 0) },
  { at: 90, speed: 720, color: rgb(255, 0, 0) },
];

const speedTrap = original('speed-trap', 'Speed Trap',
  'Five lamps show how fast you swing. The first three are easy. The red one at the tip needs a hard, clean swing.',
  {
    ...still(rgb(5, 8, 20)),
    layers: LAMPS.map(({ at, color }, i) => band(`lamp-${i + 1}`, color, at - 6, at + 6, 2, 16)),
    reactions: [
      ...LAMPS.map(({ at, speed, color }, i) =>
        on(`speed-${i + 1}`, 'swing', 'color', { amount: speed, color, at, size: 25, hold: 1200, fade: 500 })),
      on('record', 'swing', 'wave', { amount: 720, color: WHITE, at: 100, size: 40, hold: 700, fade: 700 }),
    ],
    lockupColor: rgb(255, 255, 255),
  },
  timing('stutter', 500, 'standard', 400));

const thinIce = original('thin-ice', 'Thin Ice',
  'Keep moving or it freezes. When you stop, ice creeps from the tip down to the hilt in eight seconds. One good swing breaks it.',
  {
    ...still(rgb(150, 205, 255), rgb(225, 245, 255)),
    layers: [
      band('crack-1', rgb(90, 150, 230), 22, 24, 1.5, 70),
      band('crack-2', rgb(90, 150, 230), 47, 48, 1, 80),
      band('crack-3', rgb(90, 150, 230), 71, 74, 1.5, 60),
    ],
    reactions: [
      on('water', 'swing', 'fill', { amount: 330, gradual: true, color: rgb(0, 45, 150), fade: 8000 }),
      on('shards', 'swing', 'sparks', { amount: 330, color: rgb(230, 250, 255), hold: 60, fade: 700 }),
    ],
    clashColor: WHITE,
    lockupColor: rgb(190, 235, 255),
  },
  timing('crackle', 500, 'fadeout', 800));

const sling = original('sling', 'Sling',
  'A ball of light sits at the hilt. The faster you swing, the farther out it flies, and it rolls back when you slow down. Spin evenly to hold it halfway.',
  {
    ...still(rgb(26, 0, 44), rgb(40, 0, 20)),
    layers: [
      mover('trail', 'swing', rgb(255, 40, 0), 50, 12, 75),
      mover('ball', 'swing', rgb(255, 200, 70), 20),
      mover('core', 'swing', WHITE, 9),
    ],
    clashColor: rgb(255, 180, 90),
    lockupColor: rgb(255, 150, 40),
  },
  timing('standard', 300, 'standard', 400));

export const ORIGINAL_PRESETS: Preset[] = [
  waterClock, fireflies, sundial, splitLight, candleWalk,
  shortFuse, aftershock, collider, siphon, stinger,
  watcher, badReception, statues, oldBulb, encore,
  mended, hitPoints, starDeath, sixShots, oath,
  spiritLevel, speedTrap, thinIce, sling,
];
