import type { LookSlider } from '@kyberstation/codegen';

// The hint next to a look's slider, by the slider's name. Every name in
// EFFECT_LOOKS (packages/codegen/src/effectLooks.ts) must be in one of these two
// lists; tests/controlHelp.test.tsx checks it.

const HELP: Readonly<Record<string, string>> = {
  Reach: 'How much of the blade it covers.',
  Length: 'How long it lasts, from start to end.',
  Weight: 'How far the drops run. A light drop stays close to the hit.',
  Pitch: 'How fast the bright and dark bands swap places. Slow is a big bell, fast a small one.',
  'Time between hits': 'The longest break you can take. Wait longer and the blade drains again.',
  'Lengths of the blade': 'How often the bolt crosses the whole blade before it dies.',
  Spread: 'How far apart the pieces fly.',
  Notches: 'How many shots fit on the blade before it is full.',
  Kick: 'How far the blade is pushed in at first.',
  Breaths: 'How often the blade dims and comes back.',
  Depth: 'How dark the blade gets between two breaths.',
  'Swing speed that lets it go': 'Swing faster than this and the light breaks free. Lower it if you have to swing too hard.',
  Speed: 'How fast it runs along the blade.',
  'Speed limit': 'Swing faster than this and the ring snaps off. Lower it if you have to swing too hard.',
  'Swing speed for the full effect': 'Lower and an easy swing already shows all of it. Higher and only a hard swing does.',
  'Swing speed it needs': 'How fast the swing must be before you stop it. A slower one does nothing.',
  Strength: 'How much of the other color comes in.',
  Pace: 'How often the light goes back and forth in a minute.',
  Segments: 'How many pieces the blade is cut into.',
};

/** Names that already say what the slider does. */
const CLEAR: ReadonlySet<string> = new Set([
  'How far it cracks', 'Healing time', 'Ringing time', 'How dark', 'Hits to fill it', 'How far they fly', 'How long it stays',
  'How many', 'Time between', 'Size', 'Closing time', 'How long it holds', 'Flight time', 'How long they stay',
  'Glow at the hilt', 'How deep', 'Cooling time', 'How dark it leaves the blade', 'Turns', 'Streaks', 'How dark the rest gets',
  'Time to full heat', 'How easily it moves', 'Size of the clash point', 'Time to overload', 'Fastest pulse', 'Deepest bite',
  'Time to get there', 'How far they run', 'How far up', 'Time to full glow', 'Time to go out', 'How much is worn off', 'Skips',
  'Size of the jolt', 'Size of the glow', 'How far it climbs', 'Bubbles', 'Time to break through', 'Glow after that',
  'How fast it crawls', 'How close it gets', 'Bolts', 'How restless', 'Thickness', 'Time to full charge', 'Bolt speed',
  'How fast it shrinks', 'How long it lingers', 'How dark the hilt gets', 'Length of the streaks', 'Burning time',
  'Time to settle', 'Flicker',
]);

export const lookHelp = ({ label }: Pick<LookSlider, 'label'>): string | undefined => HELP[label];

/** Whether the hint for a slider has been thought about at all. */
export const isLookExplained = ({ label }: Pick<LookSlider, 'label'>): boolean => label in HELP || CLEAR.has(label);
