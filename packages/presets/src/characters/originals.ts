import type { Preset } from '../types.js';
import type { RecipeExpressionNode, SerializedBinding } from '../recipes/modulation/types.js';

/**
 * Blades with one idea each, made from layers, reactions, phases, live routes,
 * effect looks and signature ignitions. None of them comes from a film, a game
 * or another blade here.
 *
 * Checked against ProffieOS's own code. Not tried on a saber yet.
 */

export type Color = Preset['config']['baseColor'];
export type Look = Partial<Preset['config']>;

export const rgb = (r: number, g: number, b: number): Color => ({ r, g, b });
export const WHITE = rgb(255, 255, 255);
export const BLACK = rgb(0, 0, 0);

// ─── Parts ───
// The shapes are StyleLayer, Reaction and Phase in packages/engine/src/types.ts.
// This package doesn't import the engine, so tests/originals.test.ts checks
// that each part changes the exported code.

/** A band of color between two places, 0 (hilt) to 100 (tip). */
export const band = (id: string, color: Color, from: number, to: number, softness = 3, strength = 100) =>
  ({ id, kind: 'color', color, from, to, softness, strength });

/** A spot of light, `width` % of the blade wide, that moves by itself or with the hand. */
export const mover = (id: string, moves: string, color: Color, width: number, speed = 12, strength = 100) =>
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
export const on = (id: string, when: string, action: string, { at, hold = 0, fade = 400, color = WHITE, size = 40, strength = 100, ...rest }: Then = {}) => ({
  id, when, do: action, color, size, strength, holdMs: hold, fadeMs: fade, ...rest,
  place: at === undefined ? 'all' : at === 'new' ? 'new' : 'spot',
  at: typeof at === 'number' ? at : 50,
});

/** A style that stands still and has no flicker of its own, from one color to another. */
export const still = (color: Color, tip: Color = color): Look => ({ style: 'gradient', baseColor: color, gradientEnd: tip });

export const EFFECTS = {
  clashColor: WHITE,
  lockupColor: rgb(255, 200, 80),
  blastColor: WHITE,
  shimmer: 0,
};

/** What effects and swings do; ids and sliders are in packages/codegen/src/effectLooks.ts. */
export const looks = (effectLooks: Record<string, string>, effectLookSettings: Record<string, Record<string, number>> = {}): Look =>
  ({ effectLooks, effectLookSettings });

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

export type Timing = Pick<Preset['config'], 'ignition' | 'retraction' | 'ignitionMs' | 'retractionMs'>;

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

export const timing = (ignition: string, ignitionMs: number, retraction: string, retractionMs: number): Timing =>
  ({ ignition, ignitionMs, retraction, retractionMs });

// ─── Calm ───

const CAVE = rgb(18, 8, 84);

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
      on('ring', 'often', 'rings', { amount: 8, color: rgb(170, 240, 255), at: 50, size: 90, fade: 3200 }),
      on('splash', 'often', 'color', { amount: 8, color: WHITE, at: 50, size: 14, hold: 60, fade: 450 }),
      on('hit', 'clash', 'rings', { color: rgb(170, 240, 255), at: 'new', size: 70, fade: 1800 }),
    ],
    ...looks({ blast: 'ripples' }),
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
  'A meadow at night. Hold still and fireflies come out. After eight seconds there are more of them. Move, and they are gone. Use the Force and they fly together.',
  {
    ...still(rgb(2, 52, 22), rgb(6, 22, 66)),
    reactions: [
      firefly('one', 13, 'new'), firefly('two', 17, 27), firefly('three', 11, 81),
      firefly('four', 19, 'new', 8), firefly('five', 14, 46, 8), firefly('six', 16, 66, 8), firefly('seven', 12, 12, 8),
    ],
    ...looks({ force: 'gather' }, { force: { length: 2600 } }),
    forceColor: FIREFLY,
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
    // A match flares, the wick takes, and the light sinks into the wax.
    ignitionSteps: [
      { id: 'match', kind: 'glow', start: 0, length: 30, from: 'tip', color: rgb(255, 190, 90) },
      { id: 'light', kind: 'wipe', start: 28, length: 72, from: 'tip', pace: 'slower' },
    ],
    clashColor: rgb(255, 170, 70),
    lockupColor: rgb(255, 150, 30),
  },
  timing('built', 1500, 'smoulder', 1200));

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
  timing('fuse', 1300, 'smoulder', 1000));

const aftershock = original('aftershock', 'Aftershock',
  'Hit something and the ground shakes three times: at once, a second later, and once more when you thought it was over.',
  {
    ...still(rgb(0, 130, 80), rgb(0, 70, 150)),
    // Covers that look like the blade at rest hide the second and third shock until it is their turn.
    reactions: [
      on('third', 'clash', 'crackle', { color: rgb(255, 90, 0), strength: 75, hold: 3500, fade: 700 }),
      on('calm-again', 'clash', 'style', { style: 'gradient', color: rgb(0, 130, 80), hold: 2900, fade: 10 }),
      on('second', 'clash', 'crackle', { color: rgb(255, 130, 0), hold: 1750, fade: 600 }),
      on('calm', 'clash', 'style', { style: 'gradient', color: rgb(0, 130, 80), hold: 1200, fade: 10 }),
      on('first', 'clash', 'crackle', { color: rgb(255, 190, 40), hold: 250, fade: 500 }),
    ],
    ...looks({ clash: 'shockwave' }, { clash: { reach: 95, length: 700 } }),
    clashColor: rgb(255, 200, 60),
    lockupColor: rgb(255, 130, 20),
    blastColor: rgb(255, 190, 90),
  },
  timing('crackle', 450, 'brownout', 900));

const VOID = rgb(30, 4, 80);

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
  timing('collision', 700, 'center', 240));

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
      on('empty', 'stab', 'fill', { color: rgb(0, 40, 30), hold: 700, fade: 5000 }),
      on('drip', 'stab', 'sparks', { color: rgb(200, 255, 60), at: 100, size: 45, hold: 700, fade: 1100 }),
    ],
    ...looks({ stab: 'lance' }, { stab: { length: 1400 } }),
    clashColor: rgb(220, 255, 140),
    lockupColor: rgb(230, 255, 60),
  },
  timing('stab', 250, 'drain', 600));

// ─── Playful ───

const LID = rgb(40, 0, 52);

const watcher = original('watcher', 'Watcher',
  'An eye that looks up, down or straight ahead, wherever you point it. Straight up, only the white shows. It blinks, it shuts when you hit something, and it falls asleep when it hangs at your side.',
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
      on('blink', 'often', 'color', { amount: 9, color: LID, hold: 50, fade: 90 }),
      on('blink-again', 'often', 'color', { amount: 5, color: LID, hold: 50, fade: 90 }),
      on('asleep', 'still', 'color', { amount: 3, while: 'down', color: LID, hold: 0, fade: 500 }),
      on('shut', 'clash', 'color', { color: LID, hold: 900, fade: 300 }),
    ],
    clashColor: rgb(255, 60, 60),
    lockupColor: rgb(255, 40, 40),
  },
  timing('center', 500, 'center', 400));

const TEST_CARD = [
  rgb(0, 0, 255), rgb(255, 0, 0), rgb(255, 0, 200), rgb(0, 230, 0), rgb(0, 200, 255), rgb(255, 190, 0),
  rgb(0, 0, 255), rgb(255, 0, 0), rgb(255, 0, 200),
];

const badReception = original('bad-reception', 'Bad Reception',
  'Nothing but static. Raise the blade like an antenna and a picture comes through. Straight up it is clear: a test card in full color.',
  {
    style: 'automata',
    baseColor: rgb(150, 190, 255),
    generationSpeed: 24,
    // Static is half black cells. On a blade those are holes, so they glow a little.
    layers: [band('glow', rgb(50, 0, 255), 0, 100, 1, 28)],
    // The test card, for the reactions below. The static has no use for it.
    gradientStops: TEST_CARD.map((color, i) => ({ position: i / (TEST_CARD.length - 1), color })),
    reactions: [
      on('tuning', 'up', 'style', { gradual: true, style: 'gradient', strength: 80, fade: 200 }),
      on('clear', 'up', 'style', { style: 'gradient', fade: 200 }),
    ],
    lockupColor: rgb(120, 160, 255),
  },
  timing('glitch', 500, 'tube-tv', 1100));

const statues = original('statues', 'Statues',
  'Green means move, red means freeze. It changes when you least expect it. Move while the searchlight is on and the alarm goes off.',
  phases({ by: 'random', amount: 8, fadeMs: 120 }, [
    {
      name: 'Move', ...still(rgb(0, 170, 30), rgb(20, 230, 0)), motionSwingBrighten: 55,
      layers: [mover('go', 'up', rgb(190, 255, 60), 30, 45)],
    },
    {
      name: 'Freeze', ...still(rgb(190, 0, 0)),
      layers: [mover('searchlight', 'drift', rgb(255, 120, 60), 34, 30)],
      reactions: [
        on('alarm', 'swing', 'color', { amount: 130, color: rgb(255, 150, 0), hold: 900, fade: 300 }),
        on('strobe', 'swing', 'flicker', { amount: 130, color: WHITE, hold: 900, fade: 300 }),
      ],
    },
  ]),
  timing('standard', 300, 'standard', 400));

const bulb = (glow: Color, filament: Color) => [band('glow', glow, 28, 72, 40), band('filament', filament, 45, 55, 14)];

const oldBulb = original('old-bulb', 'Old Bulb',
  'Something in it is loose. Hit it and the light goes bad: dim, buzzing, cutting out. Hit it again and it works.',
  phases({ by: 'clash', fadeMs: 60 }, [
    {
      name: 'Works', ...still(rgb(255, 80, 0)),
      layers: bulb(rgb(255, 160, 30), rgb(255, 235, 170)),
      reactions: [
        on('warming', 'clash', 'color', { color: rgb(120, 12, 0), strength: 90, hold: 100, fade: 1600 }),
        on('first-warmth', 'ignite', 'color', { color: rgb(120, 12, 0), strength: 90, hold: 1500, fade: 2500 }),
      ],
    },
    {
      name: 'Loose', ...still(rgb(110, 14, 0)),
      layers: bulb(rgb(150, 26, 0), rgb(255, 70, 0)),
      reactions: [
        on('spark', 'random', 'color', { amount: 34, color: rgb(255, 150, 40), strength: 85, hold: 70, fade: 160 }),
        on('cut', 'random', 'dark', { amount: 24, strength: 88, hold: 110, fade: 60 }),
        on('knocked-out', 'clash', 'dark', { strength: 95, hold: 350, fade: 120 }),
      ],
    },
  ]),
  timing('misfire', 1500, 'smoulder', 1300));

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
      reactions: [on('crack', 'clash', 'crack', { color: rgb(255, 170, 30), at, size: 45, fade: 1700 })],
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
  timing('overpressure', 1100, 'tube-tv', 1400));

// The same in every phase, so the code holds it once.
const LOADING = looks({ blast: 'grounded' }, { blast: { length: 500, size: 20 } });
const STEEL = still(rgb(10, 24, 70), rgb(20, 36, 90));
const ROUND = rgb(255, 130, 10);
const ROUNDS = [16, 33, 50, 67, 84];

const sixShots = original('six-shots', 'Six Shots',
  'Each blaster block loads a round, and you can count them on the blade. The sixth fires them all.',
  phases({ by: 'blast', fadeMs: 40 }, [
    {
      name: 'Empty', ...STEEL,
      ...LOADING,
      reactions: [
        on('smoke', 'blast', 'color', { color: rgb(255, 60, 0), hold: 150, fade: 1600 }),
        on('fire', 'blast', 'crackle', { color: rgb(255, 210, 90), hold: 350, fade: 900 }),
        on('shot', 'blast', 'wave', { color: WHITE, at: 0, size: 90, hold: 180, fade: 400 }),
      ],
    },
    ...ROUNDS.map((at, i) => ({
      name: `${i + 1} loaded`,
      ...STEEL,
      ...LOADING,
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
    ...still(rgb(6, 6, 56)),
    layers: LAMPS.map(({ at, color }, i) => band(`lamp-${i + 1}`, color, at - 6, at + 6, 2, 30)),
    reactions: [
      ...LAMPS.map(({ at, speed, color }, i) =>
        on(`speed-${i + 1}`, 'swing', 'color', { amount: speed, color, at, size: 25, hold: 1200, fade: 500 })),
      on('record', 'swing', 'wave', { amount: 720, color: WHITE, at: 100, size: 40, hold: 700, fade: 700 }),
    ],
    lockupColor: rgb(255, 255, 255),
  },
  timing('stutter', 500, 'standard', 400));

const thinIce = original('thin-ice', 'Thin Ice',
  'Keep moving or it freezes. When you stop, ice creeps from the tip down to the hilt in eight seconds. A hit cracks it, and one good swing breaks it.',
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
    ...looks({ clash: 'fracture' }, { clash: { reach: 90, heal: 2600 } }),
    clashColor: rgb(0, 90, 255),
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
  timing('slingshot', 900, 'flick-off', 600));

// ─── Built around an ignition ───

const liftOff = original('lift-off', 'Lift-Off',
  'It counts down when you switch it on: a third, two thirds, all of it. Then fire fills the blade and settles into an engine at the hilt. Swing and stars streak past.',
  {
    ...still(rgb(16, 0, 120), rgb(0, 40, 170)),
    layers: [
      { ...band('engine', rgb(255, 80, 0), 0, 22, 16), kind: 'style', style: 'fire' },
    ],
    reactions: [
      on('exhaust', 'ignite', 'fill', { color: rgb(255, 70, 0), strength: 92, hold: 2900, fade: 3200 }),
      on('roar', 'ignite', 'crackle', { color: rgb(255, 220, 90), hold: 2600, fade: 2400 }),
    ],
    ...looks({ swing: 'slipstream' }, { swing: { speed: 350, size: 14 } }),
    swingLookColor: rgb(190, 225, 255),
    lockupColor: rgb(255, 150, 40),
  },
  timing('count-in', 2400, 'last-gasp', 1100));

const pogo = original('pogo', 'Pogo',
  'The blade is a spring. It shoots out, bounces back and wobbles until it settles. Stab something and it gives, then bounces again.',
  {
    ...still(rgb(255, 0, 110), rgb(255, 70, 0)),
    layers: [8, 20, 32, 44, 56, 68, 80, 92].map((at, i) => band(`coil-${i + 1}`, rgb(255, 210, 60), at - 2, at + 2, 3)),
    ...looks({ stab: 'recoil' }, { stab: { kick: 65, length: 1900 } }),
    clashColor: rgb(255, 230, 150),
    lockupColor: rgb(255, 210, 60),
  },
  timing('spring', 1300, 'tape-measure', 600));

const blueprint = original('blueprint', 'Blueprint',
  'A drawing made of light. It is drawn in three passes, up, down and up. Hit something and it is wiped clean and drawn again.',
  {
    ...still(rgb(0, 40, 210)),
    layers: [
      ...[12.5, 37.5, 62.5, 87.5].map((at, i) => band(`line-${i + 1}`, rgb(120, 200, 255), at - 0.6, at + 0.6, 0.8, 70)),
      ...[25, 50, 75].map((at, i) => band(`mark-${i + 1}`, rgb(225, 245, 255), at - 1.2, at + 1.2, 0.8)),
    ],
    reactions: [on('wiped', 'clash', 'fill', { color: rgb(0, 24, 130), hold: 500, fade: 2400 })],
    retractionSteps: [
      { id: 'rub', kind: 'wave', start: 0, length: 60, from: 'tip', color: WHITE },
      { id: 'out', kind: 'wipe', start: 20, length: 80, from: 'tip', pace: 'slower' },
    ],
    clashColor: rgb(180, 225, 255),
    lockupColor: rgb(200, 235, 255),
  },
  timing('light-printer', 2100, 'built', 900));

const cutHere = original('cut-here', 'Cut Here',
  'A glowing mark follows your wrist up and down the blade. Switch it off and the blade is cut right there. It opens from the same place.',
  {
    ...still(rgb(0, 170, 200), rgb(0, 110, 230)),
    layers: [mover('heat', 'twist', rgb(255, 60, 0), 24, 12, 90), mover('mark', 'twist', rgb(255, 220, 110), 9)],
    clashColor: rgb(255, 200, 120),
    lockupColor: rgb(255, 150, 40),
  },
  timing('fulcrum', 700, 'sever', 1300));

// ─── Built around a look ───

const bellTower = original('bell-tower', 'Bell Tower',
  'Hit it and it rings like a bell. Bright and dark bands swap places until it is quiet. It tolls once when you switch it on.',
  {
    ...still(rgb(0, 120, 90), rgb(0, 90, 120)),
    reactions: [on('toll', 'ignite', 'bell', { color: rgb(255, 170, 30), hold: 500, fade: 2800 })],
    ...looks({ clash: 'bell' }, { clash: { length: 3600, pitch: 260 } }),
    clashColor: rgb(255, 170, 30),
    lockupColor: rgb(255, 200, 90),
  },
  timing('center', 500, 'center', 700));

const pinball = original('pinball', 'Pinball',
  'Every shot you block turns into a ball that bounces between hilt and tip until it runs out of speed. Hits launch one too.',
  {
    ...still(rgb(50, 0, 160), rgb(130, 0, 150)),
    layers: [
      band('bumper-1', rgb(255, 210, 0), 0, 5, 1), band('bumper-2', rgb(0, 220, 255), 29, 34, 1),
      band('bumper-3', rgb(255, 0, 90), 62, 67, 1), band('bumper-4', rgb(255, 210, 0), 95, 100, 1),
    ],
    reactions: [on('launch', 'clash', 'bounce', { color: rgb(255, 235, 170), at: 0, hold: 800, fade: 1700 })],
    ...looks({ blast: 'ricochet' }, { blast: { trips: 8, length: 3000 } }),
    clashColor: rgb(255, 210, 0),
    blastColor: rgb(255, 235, 170),
    lockupColor: rgb(255, 210, 0),
  },
  timing('slingshot', 1200, 'standard', 400));

const tugOfWar = original('tug-of-war', 'Tug of War',
  'Lock blades and the other color pushes down yours. Raise your blade to push it back out. Lower it and you lose ground.',
  {
    ...still(rgb(0, 60, 255), rgb(0, 110, 255)),
    ...looks({ lockup: 'struggle' }, { lockup: { ease: 55, seam: 16 } }),
    clashColor: rgb(255, 60, 20),
    lockupColor: rgb(255, 20, 0),
  },
  timing('collision', 700, 'standard', 500));

const bullwhip = original('bullwhip', 'Bullwhip',
  'Swing hard and stop short, and a crack runs up the blade and bursts at the tip. Swing as you switch it on and it cracks open.',
  {
    ...still(rgb(130, 0, 60), rgb(230, 30, 0)),
    ...looks({ swing: 'whip' }, { swing: { speed: 320, length: 900 } }),
    swingLookColor: rgb(255, 170, 30),
    clashColor: rgb(255, 200, 90),
    lockupColor: rgb(255, 170, 60),
  },
  timing('whip-crack', 600, 'tape-measure', 700));

const redShift = original('red-shift', 'Red Shift',
  'Like a train going past. The blade turns blue while your swing speeds up and orange while it slows down.',
  {
    ...still(rgb(110, 0, 130), rgb(150, 0, 110)),
    ...looks({ swing: 'doppler' }, { swing: { speed: 420, strength: 100 } }),
    swingLookColor: rgb(0, 150, 255),
    clashColor: rgb(255, 190, 220),
    lockupColor: rgb(255, 120, 60),
  },
  timing('standard', 300, 'standard', 450));

const returnToSender = original('return-to-sender', 'Return to Sender',
  'Block a shot and the blade catches it, squeezes it and fires it off the tip. With the Force it holds one in the air until you swing.',
  {
    ...still(rgb(0, 150, 60), rgb(0, 190, 110)),
    ...looks({ blast: 'returnFire', force: 'stasis' }, { blast: { hold: 650 }, force: { depth: 55 } }),
    blastColor: rgb(255, 20, 0),
    forceColor: rgb(255, 20, 0),
    clashColor: rgb(200, 255, 210),
    lockupColor: rgb(255, 230, 120),
  },
  timing('standard', 280, 'standard', 450));

const struckMatch = original('struck-match', 'Struck Match',
  'A match with a red head. Drag the tip along the floor and sparks fly. The whole blade catches fire and burns for eight seconds.',
  {
    ...still(rgb(150, 70, 14), rgb(190, 90, 20)),
    layers: [band('head', rgb(255, 0, 20), 86, 100, 4)],
    reactions: [on('burning', 'drag', 'style', { style: 'fire', color: rgb(255, 70, 0), hold: 5000, fade: 3000 })],
    ...looks({ drag: 'flyingSparks' }, { drag: { reach: 90, speed: 90 } }),
    dragColor: rgb(255, 200, 80),
    lockupColor: rgb(255, 170, 50),
  },
  timing('standard', 400, 'smoulder', 1200));

const crayon = original('crayon', 'Crayon',
  'Drag the tip on the floor and it wears down, just like a crayon. Lift it and it is whole again.',
  {
    ...still(rgb(255, 170, 0), rgb(255, 190, 0)),
    layers: [
      band('paper', rgb(255, 90, 0), 0, 58, 1),
      ...[6, 10, 48, 52].map((at, i) => band(`print-${i + 1}`, rgb(60, 8, 0), at - 1, at + 1, 0.8)),
    ],
    ...looks({ drag: 'wornDown' }, { drag: { size: 70, build: 6 } }),
    dragColor: rgb(255, 230, 90),
    clashColor: rgb(255, 235, 170),
    lockupColor: rgb(255, 240, 150),
  },
  timing('standard', 350, 'standard', 450));

const sinkhole = original('sinkhole', 'Sinkhole',
  'Hit something and all the light is sucked into that spot, then bursts back out. The Force pulls streaks down into your hand.',
  {
    ...still(rgb(255, 40, 0), rgb(200, 0, 20)),
    ...looks({ clash: 'implosion', force: 'pull' }, { clash: { length: 1500 }, force: { length: 2000 } }),
    clashColor: rgb(255, 190, 60),
    forceColor: rgb(255, 220, 120),
    lockupColor: rgb(255, 200, 90),
  },
  timing('center', 400, 'tube-tv', 1200));

const fishbowl = original('fishbowl', 'Fishbowl',
  'A goldfish swims up and down in its bowl. Swing, and the water sloshes back and forth until it settles.',
  {
    ...still(rgb(0, 70, 130), rgb(0, 140, 150)),
    layers: [mover('fish', 'drift', rgb(255, 70, 0), 16, 7), mover('fish-back', 'drift', rgb(255, 190, 40), 6, 7)],
    ...looks({ swing: 'slosh', blast: 'ripples' }, { swing: { length: 4500, pace: 50 } }),
    swingLookColor: rgb(140, 255, 240),
    blastColor: rgb(190, 255, 255),
    clashColor: rgb(160, 240, 255),
    lockupColor: rgb(180, 250, 255),
  },
  timing('gravity', 900, 'drain', 900));

export const ORIGINAL_PRESETS: Preset[] = [
  waterClock, fireflies, sundial, splitLight, candleWalk,
  shortFuse, aftershock, collider, siphon, stinger,
  watcher, badReception, statues, oldBulb, encore,
  mended, hitPoints, starDeath, sixShots, oath,
  spiritLevel, speedTrap, thinIce, sling,
  liftOff, pogo, blueprint, cutHere,
  bellTower, pinball, tugOfWar, bullwhip, redShift, returnToSender,
  struckMatch, crayon, sinkhole, fishbowl,
];
