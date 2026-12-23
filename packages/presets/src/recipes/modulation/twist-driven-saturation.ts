// Twist turns up the Saturation Pulse. It adds, because the slider rests at 0
// and multiplying by a source would keep it there.

import type { ModulationRecipe } from './types.js';

export const TWIST_DRIVEN_SATURATION_RECIPE: ModulationRecipe = {
  id: 'recipe-twist-driven-saturation',
  name: 'Twist-Driven Saturation',
  description:
    'Turn the hilt and the color starts to wash out and come back. Hold it straight and it stays full.',
  targetBoard: 'proffie-v3.9',
  version: 1,
  bindings: [
    {
      id: 'recipe-twist-driven-saturation-binding-1',
      source: 'twist',
      expression: null,
      target: 'colorSaturationPulse',
      combinator: 'add',
      amount: 1.0,
      label: 'Twist adds saturation pulse',
      bypassed: false,
    },
  ],
};
