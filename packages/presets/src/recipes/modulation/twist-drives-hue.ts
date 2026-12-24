// Twist sets how fast the color changes. At rest the color stays where it is.

import type { ModulationRecipe } from './types.js';

export const TWIST_DRIVES_HUE_RECIPE: ModulationRecipe = {
  id: 'recipe-twist-drives-hue',
  name: 'Twist-Drives-Hue',
  description:
    'Turn the hilt to run through the colors. The closer to a quarter turn, the faster they change.',
  targetBoard: 'proffie-v3.9',
  version: 1,
  bindings: [
    {
      id: 'recipe-twist-binding-1',
      source: 'twist',
      expression: null,
      target: 'colorHueShiftSpeed',
      combinator: 'add',
      amount: 1.0,
      label: 'Twist drives hue shift',
      bypassed: false,
    },
  ],
};
