// Own layers and reactions, for compile-check and preview-check.
import { REACTION_ACTIONS, REACTION_TRIGGERS } from '../packages/codegen/dist/index.js';

const red = { r: 255, g: 20, b: 0 };
const layer = { id: 'l', kind: 'color', color: red, strength: 90, from: 25, to: 60, softness: 15 };
const reaction = { id: 'r', when: 'clash', do: 'color', color: red, place: 'spot', at: 50, size: 50, strength: 90, holdMs: 200, fadeMs: 600 };
const L = (x) => ({ layers: [{ ...layer, ...x }] });
const R = (x) => ({ reactions: [{ ...reaction, ...x }] });

export const COMPOSITION_CASES = {
  'layer color': L({}),
  'layer style': L({ kind: 'style', style: 'aurora', from: 50, to: 100, softness: 40 }),
  'layer tilt from the hilt': L({ moves: 'tilt', from: 0, to: 35, softness: 20 }),
  ...Object.fromEntries(['drift', 'up', 'down', 'tilt', 'twist', 'swing', 'sound'].map((moves) => [`layer ${moves}`, L({ moves, speed: 20 })])),
  ...Object.fromEntries(REACTION_TRIGGERS.map((w) => [`when ${w.id}`, R({ when: w.id, place: 'new' })])),
  ...Object.fromEntries(REACTION_TRIGGERS.filter((w) => w.gradual).map((w) => [`when ${w.id} grows`, R({ when: w.id, gradual: true })])),
  ...Object.fromEntries(REACTION_ACTIONS.map((a) => [`do ${a.id}`, R({ do: a.id, style: 'fire' })])),
  'do wave on swing': R({ when: 'swing', do: 'wave', place: 'all', holdMs: 500 }),
  'clash while down': R({ while: 'down' }),
  'still while up fills': R({ when: 'still', while: 'up', do: 'fill', holdMs: 0 }),
};
