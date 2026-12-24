import type { Preset } from '../types.js';
import { BLACK, EFFECTS, band, looks, mover, on, rgb, still, timing, type Look, type Timing } from './originals.js';

/**
 * Staffs and crossguards whose blades don't look alike. On a saber with one
 * blade they show the main one.
 *
 * Checked against ProffieOS's own code. Not tried on a saber yet.
 */

/** The look of one blade. */
const blade = (look: Look, time: Timing): Look => ({ style: 'gradient', ...EFFECTS, ...look, ...time });

interface Others {
  /** The second blade, or the side blades. One look goes on both sides. */
  looks: Look[];
  /** They wait until the main blade is out. */
  afterMain?: boolean;
}

const NOTES = {
  staff: 'For a staff. Each blade has a look of its own. A saber with one blade shows the first.',
  crossguard: 'For a crossguard. The side blades have looks of their own. A saber with one blade shows the main one.',
};

const several = (shape: 'staff' | 'crossguard', id: string, name: string, description: string, main: Look, { looks: others, afterMain }: Others): Preset => ({
  id: `several-${id}`,
  name,
  character: shape === 'staff' ? 'Made for a staff' : 'Made for a crossguard',
  era: 'expanded-universe',
  affiliation: 'other',
  tier: 'detailed',
  continuity: 'creative',
  screenAccurate: false,
  author: 'KyberStation',
  description,
  shape,
  topologyNotes: NOTES[shape],
  config: {
    name,
    ledCount: 144,
    ...main,
    otherBlades: { ...(afterMain && { afterMain }), own: others.map((look) => ({ look })) },
  } as Preset['config'],
});

// ─── Staffs ───

const frostfire = several('staff', 'frostfire', 'Frostfire',
  'Fire burns at one end and ice sits at the other. Hit something and the fire throws sparks while the ice freezes over.',
  blade({
    style: 'fire',
    baseColor: rgb(255, 80, 0),
    reactions: [on('sparks', 'clash', 'sparks', { color: rgb(255, 210, 90), hold: 200, fade: 1100 })],
    clashColor: rgb(255, 220, 140),
    lockupColor: rgb(255, 170, 40),
    blastColor: rgb(255, 230, 160),
  }, timing('red-hot', 900, 'smoulder', 1100)),
  {
    looks: [blade({
      style: 'crystalShatter',
      baseColor: rgb(40, 150, 255),
      reactions: [on('frost', 'clash', 'freeze', { color: rgb(220, 245, 255), at: 'new', size: 100, hold: 500, fade: 2200 })],
      clashColor: rgb(200, 240, 255),
      lockupColor: rgb(150, 230, 255),
      blastColor: rgb(220, 250, 255),
    }, timing('seeds', 1100, 'dust', 1100))],
  });

const counterweight = several('staff', 'counterweight', 'Counterweight',
  'A blue blade lights up first. Once it is out, its opposite color grows from the other end. A hit sends a ring along both.',
  blade({
    ...still(rgb(0, 60, 255)),
    ...looks({ clash: 'shockwave' }, { clash: { reach: 90, length: 700 } }),
    clashColor: rgb(255, 195, 0),
    lockupColor: rgb(255, 195, 0),
    blastColor: rgb(160, 200, 255),
  }, timing('standard', 700, 'standard', 700)),
  {
    afterMain: true,
    looks: [blade({
      ...still(rgb(255, 195, 0)),
      ...looks({ clash: 'shockwave' }, { clash: { reach: 90, length: 700 } }),
      clashColor: rgb(0, 60, 255),
      lockupColor: rgb(0, 60, 255),
      blastColor: rgb(255, 230, 150),
    }, timing('standard', 700, 'standard', 700))],
  });

const WAX = rgb(70, 34, 10);
/** A candle with its flame at `top`, and nothing above that. */
const candle = (top: number): Look => ({
  ...still(WAX, rgb(190, 110, 40)),
  colorFlickerRate: 35,
  colorFlickerDepth: 35,
  layers: [
    ...(top < 100 ? [band('burned', BLACK, top, 100, 1)] : []),
    band('flame', rgb(255, 90, 0), top - 19, top, 6),
    band('core', rgb(255, 215, 110), top - 15, top - 5, 6),
  ],
  reactions: [on('flutter', 'swing', 'flicker', { amount: 240, gradual: true, color: rgb(60, 10, 0), at: top - 8, size: 40, strength: 85, fade: 300 })],
  clashColor: rgb(255, 170, 70),
  lockupColor: rgb(255, 150, 30),
  blastColor: rgb(255, 220, 150),
});

const bothEnds = several('staff', 'both-ends', 'Candle at Both Ends',
  'One candle, lit at both ends. One side is still tall. The other has burned down to half. Swing it and both flames flutter.',
  blade(candle(100), timing('standard', 1300, 'smoulder', 1200)),
  { looks: [blade(candle(50), timing('standard', 1300, 'smoulder', 1200))] });

const stormFront = several('staff', 'storm-front', 'Storm Front',
  'Thunder at one end, rain at the other. Swing hard and lightning runs through the dark cloud. The rain never stops falling.',
  blade({
    style: 'storm',
    baseColor: rgb(100, 120, 255),
    clashColor: rgb(230, 235, 255),
    lockupColor: rgb(190, 200, 255),
    blastColor: rgb(200, 215, 255),
  }, timing('thunderclap', 900, 'fadeout', 900)),
  {
    looks: [blade({
      ...still(rgb(0, 30, 70), rgb(20, 50, 100)),
      layers: [
        mover('drop-1', 'down', rgb(120, 190, 255), 8, 37),
        mover('drop-2', 'down', rgb(90, 160, 240), 6, 53),
        mover('drop-3', 'down', rgb(160, 215, 255), 5, 71),
      ],
      ...looks({ clash: 'ripples', blast: 'ripples' }),
      clashColor: rgb(170, 220, 255),
      lockupColor: rgb(120, 190, 255),
      blastColor: rgb(170, 220, 255),
    }, timing('standard', 700, 'drain', 900))],
  });

// ─── Crossguards ───

const temper = several('crossguard', 'temper', 'Temper',
  'The main blade stays calm. The side blades have lost their temper: red and crackling, and only out once the main blade is.',
  blade({
    ...still(rgb(0, 50, 230), rgb(0, 100, 255)),
    clashColor: rgb(200, 220, 255),
    lockupColor: rgb(160, 200, 255),
  }, timing('standard', 600, 'standard', 700)),
  {
    afterMain: true,
    looks: [blade({
      style: 'unstable',
      baseColor: rgb(255, 10, 0),
      clashColor: rgb(255, 200, 80),
      lockupColor: rgb(255, 150, 30),
    }, timing('standard', 180, 'standard', 250))],
  });

const reliefValve = several('crossguard', 'relief-valve', 'Relief Valve',
  'The side blades only glow. Hit something and they let off steam: fire for a second, then quiet again.',
  blade({
    ...still(rgb(120, 170, 255), rgb(200, 220, 255)),
    clashColor: rgb(255, 180, 80),
    lockupColor: rgb(255, 160, 60),
  }, timing('overpressure', 900, 'standard', 700)),
  {
    looks: [blade({
      ...still(rgb(70, 14, 0)),
      reactions: [on('steam', 'clash', 'style', { style: 'fire', color: rgb(255, 110, 0), hold: 700, fade: 900 })],
      clashColor: rgb(255, 200, 100),
      lockupColor: rgb(255, 120, 0),
      blastColor: rgb(255, 150, 60),
    }, timing('standard', 300, 'fadeout', 900))],
  });

/** A ship's light that goes out for a moment when something hits. */
const shipLight = (color: Look['baseColor']): Look => blade({
  ...still(color!),
  reactions: [on('blink', 'clash', 'dark', { strength: 100, hold: 250, fade: 250 })],
  lockupColor: rgb(255, 255, 255),
}, timing('standard', 200, 'standard', 200));

const portAndStarboard = several('crossguard', 'port-and-starboard', 'Port and Starboard',
  'White in the middle, red on one side and green on the other, like the lights of a ship. Hit something and the side lights blink.',
  blade({
    ...still(rgb(235, 240, 255)),
    clashColor: rgb(255, 190, 60),
    lockupColor: rgb(255, 190, 60),
    blastColor: rgb(120, 190, 255),
  }, timing('standard', 700, 'standard', 700)),
  { looks: [shipLight(rgb(255, 0, 0)), shipLight(rgb(0, 255, 40))] });

const GOLD = rgb(255, 170, 40);

const twoVoices = several('crossguard', 'two-voices', 'Two Voices',
  'One side blade is gentle and one is restless. Raise the main blade and it takes the gold of the first. Lower it and it turns red.',
  blade({
    ...still(rgb(200, 200, 220)),
    reactions: [
      on('gentle', 'up', 'color', { gradual: true, color: GOLD, fade: 500 }),
      on('restless', 'down', 'color', { gradual: true, color: rgb(255, 0, 10), fade: 500 }),
    ],
    lockupColor: rgb(255, 200, 80),
  }, timing('center', 700, 'center', 700)),
  {
    looks: [
      blade({ style: 'pulse', baseColor: GOLD, lockupColor: rgb(255, 230, 170) }, timing('standard', 900, 'fadeout', 900)),
      blade({ style: 'sithFlicker', baseColor: rgb(255, 0, 10), lockupColor: rgb(255, 120, 40) }, timing('standard', 180, 'standard', 250)),
    ],
  });

export const SEVERAL_BLADES_PRESETS: Preset[] = [
  frostfire, counterweight, bothEnds, stormFront,
  temper, reliefValve, portAndStarboard, twoVoices,
];
