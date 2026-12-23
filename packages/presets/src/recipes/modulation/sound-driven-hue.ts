// Loudness sets how fast the color changes.

import type { ModulationRecipe } from './types.js';

export const SOUND_DRIVEN_HUE_RECIPE: ModulationRecipe = {
  id: 'recipe-sound-driven-hue',
  name: 'Sound-Driven Hue',
  description:
    'The louder the saber gets, the faster the color changes.',
  targetBoard: 'proffie-v3.9',
  version: 1,
  bindings: [
    {
      id: 'recipe-sound-driven-hue-binding-1',
      source: 'sound',
      expression: null,
      target: 'colorHueShiftSpeed',
      combinator: 'add',
      amount: 0.8,
      label: 'Sound cycles hue',
      bypassed: false,
    },
  ],
};
