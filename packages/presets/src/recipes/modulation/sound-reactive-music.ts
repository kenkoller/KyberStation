// The saber's own sound adds blue to the base color.

import type { ModulationRecipe } from './types.js';

export const SOUND_REACTIVE_MUSIC_RECIPE: ModulationRecipe = {
  id: 'recipe-sound-reactive-music',
  name: 'Sound-Reactive Music Saber',
  description:
    'The louder the saber gets, the more blue goes into the color.',
  targetBoard: 'proffie-v3.9',
  version: 1,
  bindings: [
    {
      id: 'recipe-sound-binding-1',
      source: 'sound',
      expression: null,
      target: 'baseColor.b',
      combinator: 'add',
      amount: 0.8,
      label: 'Sound drives blue',
      bypassed: false,
    },
  ],
};
