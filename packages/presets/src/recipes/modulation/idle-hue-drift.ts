// The time source rises and falls every ten seconds, and the color drifts with it.

import type { ModulationRecipe } from './types.js';

export const IDLE_HUE_DRIFT_RECIPE: ModulationRecipe = {
  id: 'recipe-idle-hue-drift',
  name: 'Idle Hue Drift',
  description:
    'The color drifts slowly by itself, faster and slower in turns.',
  targetBoard: 'proffie-v3.9',
  version: 1,
  bindings: [
    {
      id: 'recipe-idle-hue-drift-binding-1',
      source: 'time',
      expression: null,
      target: 'colorHueShiftSpeed',
      combinator: 'add',
      amount: 0.3,
      label: 'Time drifts hue',
      bypassed: false,
    },
  ],
};
