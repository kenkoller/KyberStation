// Multiplies red, green and blue by the same slow wave, so the blade dims and
// brightens without changing color. The wave runs from 30% to 100%.

import type {
  ModulationRecipe,
  RecipeExpressionNode,
} from './types.js';

// Expression AST is hand-built here instead of calling parseExpression
// from @kyberstation/engine: the monorepo's .npmrc (node-linker=hoisted +
// symlink=false) prevents packages/presets from importing the engine at
// build time. A web test (`routingLive.test.ts`) checks that each tree is
// what its text gives.
const BREATHING_SOURCE = 'sin(time * 0.001) * 0.35 + 0.65';
const BREATHING_AST: RecipeExpressionNode = {
  kind: 'binary',
  op: '+',
  lhs: {
    kind: 'binary',
    op: '*',
    lhs: {
      kind: 'call',
      fn: 'sin',
      args: [
        { kind: 'binary', op: '*', lhs: { kind: 'var', id: 'time' }, rhs: { kind: 'literal', value: 0.001 } },
      ],
    },
    rhs: { kind: 'literal', value: 0.35 },
  },
  rhs: { kind: 'literal', value: 0.65 },
};

export const BREATHING_BLADE_RECIPE: ModulationRecipe = {
  id: 'recipe-breathing-blade',
  name: 'Breathing Blade',
  description:
    'The blade slowly dims and brightens, about six seconds each breath.',
  targetBoard: 'proffie-v3.9',
  version: 1,
  bindings: (['r', 'g', 'b'] as const).map((channel) => ({
    id: `recipe-breathing-binding-${channel}`,
    source: null,
    expression: { source: BREATHING_SOURCE, ast: BREATHING_AST },
    target: `baseColor.${channel}`,
    combinator: 'multiply' as const,
    amount: 1.0,
    label: 'Breathing',
    bypassed: false,
  })),
};
