// Tilting the blade turns the emitter flare up. Angle counts from straight
// down (nothing) to straight up (full).

import type { ModulationRecipe } from './types.js';

export const ANGLE_REACTIVE_TIP_RECIPE: ModulationRecipe = {
  id: 'recipe-angle-reactive-tip',
  name: 'Angle-Reactive Tip',
  description:
    'Raise the blade and the glow at the hilt grows. Point it down and the glow goes away.',
  targetBoard: 'proffie-v3.9',
  version: 1,
  bindings: [
    {
      id: 'recipe-angle-binding-1',
      source: 'angle',
      expression: null,
      target: 'emitterFlare',
      combinator: 'add',
      amount: 0.5,
      label: 'Angle drives emitter flare',
      bypassed: false,
    },
  ],
};
