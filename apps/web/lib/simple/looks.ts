// What the simple editor offers. Everything here is an ordinary design
// setting, so it exports like one made in the advanced editor.

import type { BladeConfig, RGB } from '@kyberstation/engine';
import { ALL_PRESETS } from '@kyberstation/presets';
import { forLeds } from '@/lib/ledColor';
import { DEFAULT_CONFIG } from '@/stores/bladeStore';

const rgb = (r: number, g: number, b: number): RGB => ({ r, g, b });

export interface Look {
  name: string;
  /** A few words on what it does. */
  about: string;
  config: BladeConfig;
}

const PLAIN: BladeConfig = {
  ...DEFAULT_CONFIG,
  clashColor: rgb(255, 255, 255),
  lockupColor: rgb(255, 200, 80),
  blastColor: rgb(255, 255, 255),
  ignition: 'standard',
  retraction: 'standard',
  ignitionMs: 300,
  retractionMs: 500,
  shimmer: 0.08,
};

const own = (name: string, about: string, style: string, baseColor: RGB): Look => ({
  name,
  about,
  config: { ...PLAIN, name, style, baseColor },
});

function gallery(id: string, name: string, about: string): Look {
  const preset = ALL_PRESETS.find((p) => p.id === id);
  if (!preset) throw new Error(`Simple editor: no preset called ${id}`);
  return { name, about, config: { ...PLAIN, ...(preset.config as BladeConfig), name } };
}

export const SHELVES: ReadonlyArray<{ title: string; looks: readonly Look[] }> = [
  {
    title: 'Film classics',
    looks: [
      gallery('prequel-yoda', 'Yoda', 'Bright green, quick'),
      gallery('ot-vader', 'Vader', 'Deep red'),
      gallery('prequel-mace-windu', 'Mace Windu', 'Purple'),
      own('Rey', 'Warm yellow', 'stable', rgb(255, 200, 0)),
      gallery('st-kylo-ren', 'Kylo Ren', 'Crackling red'),
      gallery('prequel-anakin', 'Anakin', 'Clear blue'),
    ],
  },
  {
    title: 'Reacts to you',
    looks: [
      gallery('interactive-duality', 'Duality', 'Tilt it: up is blue, down is red'),
      gallery('interactive-hourglass', 'Hourglass', 'Point it down: the sand falls'),
      gallery('interactive-kinetic-battery', 'Kinetic Battery', 'Swing to charge it, then clash'),
      gallery('interactive-battle-scars', 'Battle Scars', 'Clash it: burns glow, then cool'),
      gallery('interactive-meltdown', 'Meltdown', 'Hold a lockup: the blade melts'),
      gallery('interactive-zen', 'Zen', 'Hold still: it breathes'),
    ],
  },
  {
    title: 'Unusual',
    looks: [
      gallery('original-pinball', 'Pinball', 'Block a shot: a ball bounces'),
      gallery('original-thin-ice', 'Thin Ice', 'Keep moving or it freezes'),
      gallery('original-mended', 'Mended', 'Hits crack it, gold mends it'),
      gallery('original-fishbowl', 'Fishbowl', 'Swing it: the water sloshes'),
      gallery('coded-waterfall', 'Waterfall', 'Turn it over: the water turns'),
      gallery('coded-fireworks', 'Fireworks', 'Each clash launches a rocket'),
    ],
  },
  {
    title: 'Light painting, for photos in the dark',
    looks: [
      gallery('air-hello-there', 'Hello There', 'Your own word, written in the air'),
      gallery('air-rainbow-name', 'Your Name', 'In all the rainbow’s colors'),
      gallery('air-burning-word', 'Burning Word', 'Letters made of fire'),
      gallery('air-heart', 'Heart', 'One swing draws it'),
      gallery('air-ringed-planet', 'Planet', 'A picture in seven colors'),
    ],
  },
  {
    title: 'Elements',
    looks: [
      own('Fire', 'Flames from the hilt', 'fire', rgb(255, 80, 0)),
      own('Aurora', 'Slow northern lights', 'aurora', rgb(30, 255, 120)),
      own('Ember', 'Glowing coals', 'ember', rgb(255, 60, 10)),
      own('Storm', 'Rolling clouds', 'storm', rgb(60, 90, 255)),
    ],
  },
];

/** As they look on a screen. */
const AS_SEEN: ReadonlyArray<{ name: string; color: RGB }> = [
  { name: 'Blue', color: rgb(0, 110, 255) },
  { name: 'Sky', color: rgb(0, 190, 255) },
  { name: 'Teal', color: rgb(0, 230, 170) },
  { name: 'Green', color: rgb(20, 255, 20) },
  { name: 'Yellow', color: rgb(255, 190, 0) },
  { name: 'Orange', color: rgb(255, 90, 0) },
  { name: 'Red', color: rgb(255, 8, 0) },
  { name: 'Pink', color: rgb(255, 30, 130) },
  { name: 'Purple', color: rgb(150, 20, 255) },
  { name: 'White', color: rgb(255, 255, 255) },
];

export const COLORS: ReadonlyArray<{ name: string; color: RGB }> = AS_SEEN.map(({ name, color }) => ({ name, color: forLeds(color) }));

/** Only ignitions with their own exported code; others become a plain wipe or fade. */
export const IGNITIONS: ReadonlyArray<{ id: string; name: string; about: string }> = [
  { id: 'standard', name: 'Classic', about: 'Rises from the hilt' },
  { id: 'center', name: 'From the middle', about: 'Spreads both ways' },
  { id: 'stutter', name: 'Stutter', about: 'Struggles to start' },
  { id: 'spark', name: 'Spark', about: 'A bright point leads' },
  { id: 'glitch', name: 'Glitch', about: 'Breaks up on the way' },
  { id: 'crackle', name: 'Crackle', about: 'Sputters, then holds' },
  { id: 'pulse-wave', name: 'Waves', about: 'Climbs in four pushes' },
  { id: 'hyperspace', name: 'Hyperspace', about: 'Streaks, then full' },
  { id: 'sparks-first', name: 'Sparks first', about: 'Three sparks race ahead' },
  { id: 'stone-drop', name: 'Ripples', about: 'Three rings, then the blade' },
  { id: 'red-hot', name: 'Red hot', about: 'Heats up like metal' },
  { id: 'first-beats', name: 'Heartbeat', about: 'Beats twice, then it is on' },
];

/** The retractions that show what they do in the exported code. Ones that need a swing or a twist are in Advanced. */
export const RETRACTIONS: ReadonlyArray<{ id: string; name: string; about: string }> = [
  { id: 'standard', name: 'Classic', about: 'Sinks into the hilt' },
  { id: 'fadeout', name: 'Fade', about: 'The whole blade dims' },
  { id: 'center', name: 'To the middle', about: 'Shrinks from both ends' },
  { id: 'flickerOut', name: 'Flicker', about: 'Like an old lamp' },
  { id: 'last-gasp', name: 'Last gasp', about: 'Sinks, fights back, goes' },
  { id: 'smoulder', name: 'Embers', about: 'Burns down to coals' },
  { id: 'tape-measure', name: 'Snap', about: 'Creeps, then snaps shut' },
  { id: 'tube-tv', name: 'Old TV', about: 'A flash, a line, a dot' },
  { id: 'last-embers', name: 'Last embers', about: 'Six embers go out in turn' },
  { id: 'dust', name: 'Dust', about: 'Falls apart light by light' },
  { id: 'afterglow', name: 'Afterglow', about: 'Off, with a dim glow left' },
  { id: 'burn-down', name: 'Burn down', about: 'A flame eats it from the tip' },
];

/** A few of the looks in packages/codegen/src/effectLooks.ts; Advanced has them all. null is the plain effect. */
export interface ReactionChoice { id: string | null; name: string; about: string }

export const CLASH_CHOICES: readonly ReactionChoice[] = [
  { id: null, name: 'Flash', about: 'The whole blade lights up' },
  { id: 'fracture', name: 'Fracture', about: 'It cracks, then heals' },
  { id: 'shockwave', name: 'Shockwave', about: 'Two rings race away' },
  { id: 'frost', name: 'Frost', about: 'Ice creeps out' },
];

export const SWING_CHOICES: readonly ReactionChoice[] = [
  { id: null, name: 'Nothing extra', about: 'Only the sound' },
  { id: 'afterimage', name: 'Afterimage', about: 'Light trails behind' },
  { id: 'sonicBoom', name: 'Sonic boom', about: 'A ring snaps off the tip' },
  { id: 'centrifuge', name: 'Centrifuge', about: 'Light flies to the tip' },
];

export const SPEEDS: ReadonlyArray<{ name: string; ms: number }> = [
  { name: 'Slow', ms: 900 },
  { name: 'Normal', ms: 300 },
  { name: 'Fast', ms: 150 },
];

export const RETRACTION_SPEEDS: ReadonlyArray<{ name: string; ms: number }> = [
  { name: 'Slow', ms: 1500 },
  { name: 'Normal', ms: 800 },
  { name: 'Fast', ms: 300 },
];

export const SHIMMERS: ReadonlyArray<{ name: string; amount: number }> = [
  { name: 'Still', amount: 0 },
  { name: 'Gentle', amount: 0.08 },
  { name: 'Lively', amount: 0.25 },
];
