// Each clash lifts red, green and blue together, so the blade turns white.

import type { ModulationRecipe } from './types.js';

export const CLASH_FLASH_WHITE_RECIPE: ModulationRecipe = {
  id: 'recipe-clash-flash-white',
  name: 'Clash-Flash White',
  description:
    'Each clash makes the whole blade paler for half a second. The harder the hit, the closer to white.',
  targetBoard: 'proffie-v3.9',
  version: 1,
  bindings: [
    {
      id: 'recipe-clash-binding-r',
      source: 'clash',
      expression: null,
      target: 'baseColor.r',
      combinator: 'add',
      amount: 1.0,
      label: 'Clash flashes red channel',
      bypassed: false,
    },
    {
      id: 'recipe-clash-binding-g',
      source: 'clash',
      expression: null,
      target: 'baseColor.g',
      combinator: 'add',
      amount: 1.0,
      label: 'Clash flashes green channel',
      bypassed: false,
    },
    {
      id: 'recipe-clash-binding-b',
      source: 'clash',
      expression: null,
      target: 'baseColor.b',
      combinator: 'add',
      amount: 1.0,
      label: 'Clash flashes blue channel',
      bypassed: false,
    },
  ],
};
