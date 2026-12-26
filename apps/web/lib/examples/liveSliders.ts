import type { SerializedBinding } from '@kyberstation/engine';
import { MODULATION_RECIPES } from '@kyberstation/presets';
import type { Motion } from '@/lib/composition';
import { newBindingId } from '@/lib/routing';
import { HARD, SOFT, type Example, type Show } from './show';

const turning: Show = { ms: 7000, still: 800, until: 4800, whole: true, moves: [{ at: 200, twist: 0.5, say: 'A quarter turn' }, { at: 5000, twist: 0, say: 'Straight again' }] };
const loud: Show = { ms: 5200, still: 800, until: 2800, whole: true, moves: [{ at: 200, swing: 1, say: 'Loud' }, { at: 2900, swing: 0, say: 'Quiet' }] };

/** Per ready-made one of packages/presets: its name, what you do and what the blade does, and how to show it. */
const WORDS: Readonly<Record<string, { name: string; says: string; show: Show }>> = {
  'recipe-reactive-shimmer': {
    name: 'Shimmers when you swing', says: 'The faster you swing, the more the blade shimmers. At rest it is calm.',
    show: { ms: 4600, still: 1200, until: 2000, moves: [{ at: 200, swing: 1, say: 'Swing' }, { at: 2600, swing: 0, say: 'Hold still' }] },
  },
  'recipe-sound-reactive-music': {
    name: 'Bluer when loud', says: 'The louder the saber gets, the more blue flickers into its color. Red shows it best, blue not at all.',
    show: loud,
  },
  'recipe-angle-reactive-tip': {
    name: 'Raise to glow', says: 'Raise the blade, and the light next to the hilt gets stronger. Point it down, and it is gone.',
    show: { ms: 6400, still: 1900, moves: [{ at: 200, angle: 1, say: 'Point it up' }, { at: 2600, angle: -1, say: 'Point it down' }, { at: 5000, angle: 0, say: 'Level again' }] },
  },
  'recipe-clash-flash-white': {
    name: 'Paler when hit', says: 'Every hit makes the whole blade paler for half a second. The harder the hit, the closer to white.',
    show: { ms: 3600, still: 1700, moves: [{ at: 200, hit: SOFT, say: 'Soft hit' }, { at: 1500, hit: HARD, say: 'Hard hit' }] },
  },
  'recipe-twist-drives-hue': {
    name: 'Turn to change color', says: 'Turn the hilt, and the blade runs through the colors. They change fastest at a quarter turn.',
    show: turning,
  },
  'recipe-idle-hue-drift': {
    name: 'Wandering color', says: 'The color drifts slowly by itself, faster and slower in turns.',
    show: { ms: 10000, still: 5000, moves: [{ at: 0, say: 'By itself' }] },
  },
  'recipe-sound-driven-hue': {
    name: 'Louder, faster colors', says: 'The louder the saber gets, the faster the color changes.',
    show: loud,
  },
  'recipe-twist-driven-saturation': {
    name: 'Turn to wash out', says: 'Turn the hilt a quarter turn, and the color washes out and comes back, again and again. Held straight, it stays full.',
    show: turning,
  },
  'recipe-breathing-blade': {
    name: 'Breathing', says: 'The blade slowly dims and brightens, about six seconds for each breath.',
    show: { ms: 6300, still: 3600, moves: [{ at: 0, say: 'By itself' }] },
  },
  'recipe-heartbeat-pulse': {
    name: 'Heartbeat', says: 'The blade beats like a heart, about once a second.',
    show: { ms: 4200, still: 800, moves: [{ at: 0, say: 'By itself' }] },
  },
  'recipe-battery-saver': {
    name: 'Battery saver', says: 'Below 70% the blade gets dimmer as the battery runs down, to about a third of its light at the end.',
    show: { ms: 5000, still: 3600, moves: [{ at: 0, say: 'Battery full' }, { at: 1000, battery: 0.6, say: 'Battery at 60%' }, { at: 2200, battery: 0.3, say: 'Battery at 30%' }, { at: 3400, battery: 0.05, say: 'Battery at 5%' }] },
  },
};

/** How to see it on the big blade once it is added. */
export type Demo = { motion: Partial<Motion>; ms: number } | { note: string };

const TURN: Demo = { motion: { twist: 75 }, ms: 3000 };
const SWING: Demo = { motion: { swing: 100 }, ms: 1500 };
const DEMOS: Readonly<Record<string, Demo>> = {
  'recipe-reactive-shimmer': SWING,
  'recipe-sound-reactive-music': SWING,
  'recipe-sound-driven-hue': SWING,
  'recipe-angle-reactive-tip': { motion: { angle: 100 }, ms: 2500 },
  'recipe-twist-drives-hue': TURN,
  'recipe-twist-driven-saturation': TURN,
  'recipe-battery-saver': { motion: { battery: 10 }, ms: 2500 },
  'recipe-clash-flash-white': { note: 'Set off a clash to see it.' },
};

export interface LiveSliderExample extends Example {
  demo?: Demo;
  make: () => SerializedBinding[];
}

/** The ones you see best on any blade first. */
const ORDER = [
  'recipe-reactive-shimmer', 'recipe-twist-drives-hue', 'recipe-clash-flash-white', 'recipe-battery-saver',
  'recipe-breathing-blade', 'recipe-heartbeat-pulse', 'recipe-idle-hue-drift', 'recipe-twist-driven-saturation',
  'recipe-sound-driven-hue', 'recipe-angle-reactive-tip', 'recipe-sound-reactive-music',
];
const place = (id: string) => (ORDER.includes(id) ? ORDER.indexOf(id) : ORDER.length);

export const LIVE_SLIDER_EXAMPLES: readonly LiveSliderExample[] = [...MODULATION_RECIPES].sort((a, b) => place(a.id) - place(b.id)).map((recipe) => {
  // Fresh ids, so the same one can be added twice.
  const make = () => recipe.bindings.map((binding) => ({ ...binding, id: newBindingId() }) as SerializedBinding);
  return {
    id: recipe.id, ...WORDS[recipe.id]!, demo: DEMOS[recipe.id], make,
    on: (design) => ({ ...design, modulation: { version: 1, bindings: make() } }),
  };
});
