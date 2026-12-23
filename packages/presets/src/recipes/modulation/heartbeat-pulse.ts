// Multiplies red, green and blue by one rectified wave, from 40% to 100%.

import type {
  ModulationRecipe,
  RecipeExpressionNode,
} from './types.js';

const HEARTBEAT_SOURCE = 'abs(sin(time * 0.003)) * 0.6 + 0.4';
const HEARTBEAT_AST: RecipeExpressionNode = {
  kind: 'binary',
  op: '+',
  lhs: {
    kind: 'binary',
    op: '*',
    lhs: { kind: 'call', fn: 'abs', args: [{
      kind: 'call',
      fn: 'sin',
      args: [
        { kind: 'binary', op: '*', lhs: { kind: 'var', id: 'time' }, rhs: { kind: 'literal', value: 0.003 } },
      ],
    }] },
    rhs: { kind: 'literal', value: 0.6 },
  },
  rhs: { kind: 'literal', value: 0.4 },
};

export const HEARTBEAT_PULSE_RECIPE: ModulationRecipe = {
  id: 'recipe-heartbeat-pulse',
  name: 'Heartbeat Pulse',
  description:
    'The blade beats like a heart, about once a second.',
  targetBoard: 'proffie-v3.9',
  version: 1,
  bindings: (['r', 'g', 'b'] as const).map((channel) => ({
    id: `recipe-heartbeat-binding-${channel}`,
    source: null,
    expression: { source: HEARTBEAT_SOURCE, ast: HEARTBEAT_AST },
    target: `baseColor.${channel}`,
    combinator: 'multiply' as const,
    amount: 1.0,
    label: 'Heartbeat',
    bypassed: false,
  })),
};
