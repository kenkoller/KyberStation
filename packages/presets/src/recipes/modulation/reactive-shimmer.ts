// Swing adds shimmer. The simplest route there is.

import type { ModulationRecipe } from './types.js';

export const REACTIVE_SHIMMER_RECIPE: ModulationRecipe = {
  id: 'recipe-reactive-shimmer',
  name: 'Reactive Shimmer',
  description:
    'The faster you swing, the more the blade shimmers. A good first one to try.',
  targetBoard: 'proffie-v3.9',
  version: 1,
  bindings: [
    {
      id: 'recipe-shimmer-binding-1',
      source: 'swing',
      expression: null,
      target: 'shimmer',
      combinator: 'add',
      amount: 0.6,
      label: 'Swing adds shimmer',
      bypassed: false,
    },
  ],
};
