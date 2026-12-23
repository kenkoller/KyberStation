// Multiplies red, green and blue by the battery level plus 30%, so the blade
// stays full until the battery is at 70%.

import type {
  ModulationRecipe,
  RecipeExpressionNode,
} from './types.js';

const BATTERY_SAVER_SOURCE = 'clamp(battery + 0.3, 0, 1)';
const BATTERY_SAVER_AST: RecipeExpressionNode = {
  kind: 'call',
  fn: 'clamp',
  args: [
    { kind: 'binary', op: '+', lhs: { kind: 'var', id: 'battery' }, rhs: { kind: 'literal', value: 0.3 } },
    { kind: 'literal', value: 0 },
    { kind: 'literal', value: 1 },
  ],
};

export const BATTERY_SAVER_RECIPE: ModulationRecipe = {
  id: 'recipe-battery-saver',
  name: 'Battery Saver',
  description:
    'The blade dims as the battery runs down, to about a third of its brightness. It starts at 70%.',
  targetBoard: 'proffie-v3.9',
  version: 1,
  bindings: (['r', 'g', 'b'] as const).map((channel) => ({
    id: `recipe-battery-saver-binding-${channel}`,
    source: null,
    expression: { source: BATTERY_SAVER_SOURCE, ast: BATTERY_SAVER_AST },
    target: `baseColor.${channel}`,
    combinator: 'multiply' as const,
    amount: 1.0,
    label: 'Battery',
    bypassed: false,
  })),
};
