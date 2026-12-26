// Layers to start from. Each uses only what the Layers page can set, and picks
// its color for the blade it goes on, so it shows on any.

import type { BladeConfig, StyleLayer } from '@kyberstation/engine';
import { newId } from '@/lib/composition';
import { contrastingColor } from '@/lib/simple/design';
import type { Example, Show } from './show';

export interface LayerExample extends Example {
  make: (design: BladeConfig) => StyleLayer;
}

const GREEN = { r: 0, g: 255, b: 90 };
const VIOLET = { r: 150, g: 0, b: 255 };
/** Green, as the real ones are, unless the blade is green already. */
const northern = ({ baseColor: { r, g, b } }: BladeConfig) => (g > r && g > b ? VIOLET : GREEN);

const byItself = (ms: number, still: number): Show => ({ ms, still, moves: [{ at: 0, say: 'By itself' }] });
const FULL: Omit<StyleLayer, 'id' | 'kind' | 'color'> = { strength: 100, from: 0, to: 100, softness: 20, moves: 'none', speed: 12 };

function layer(id: string, name: string, says: string, show: Show, what: (design: BladeConfig) => Partial<StyleLayer>): LayerExample {
  const make = (design: BladeConfig): StyleLayer => ({ ...FULL, kind: 'color', color: contrastingColor(design.baseColor), ...what(design), id: newId() });
  return { id, name, says, show, make, on: (design) => ({ ...design, layers: [make(design)] }) };
}

export const LAYER_EXAMPLES: readonly LayerExample[] = [
  layer('tip', 'Colored tip', 'The last fifth of the blade has another color.', { ms: 3000, still: 0, moves: [] },
    () => ({ from: 80, to: 100, softness: 12 })),
  layer('runner', 'Running light', 'A band of light runs from the hilt to the tip, every two seconds.', byItself(4000, 900),
    () => ({ from: 0, to: 22, moves: 'up', speed: 30 })),
  layer('flames', 'Flames at the hilt', 'Fire burns at the hilt and fades out into your blade.', byItself(4000, 400),
    () => ({ kind: 'style', style: 'fire', color: { r: 255, g: 60, b: 0 }, from: 0, to: 40, softness: 40 })),
  layer('gap', 'Dark gap', 'A dark gap glides from one end to the other and back, every six seconds.', byItself(6000, 0),
    () => ({ color: { r: 0, g: 0, b: 0 }, from: 0, to: 26, moves: 'drift', speed: 10 })),
  layer('level', 'Rising light', 'Raise the blade and a band of light climbs to the tip. Lower it, and the light sinks to the hilt.',
    { ms: 6400, still: 1500, moves: [{ at: 200, angle: 1, say: 'Point it up' }, { at: 2300, angle: -1, say: 'Point it down' }, { at: 4800, angle: 0, say: 'Level again' }] },
    () => ({ from: 0, to: 35, moves: 'tilt' })),
  layer('thrown', 'Thrown by a swing', 'A swing throws a band of light up the blade. The faster you swing, the further it goes.',
    { ms: 3600, still: 700, moves: [{ at: 200, swing: 1, say: 'Swing' }, { at: 1000, swing: 0, say: 'Hold still' }, { at: 2000, swing: 1, say: 'Swing' }, { at: 2800, swing: 0, say: 'Hold still' }] },
    () => ({ from: 0, to: 35, moves: 'swing' })),
  layer('aurora', 'Northern lights', 'Slow bands of changing color drift over the outer half of the blade.', byItself(6000, 600),
    (design) => ({ kind: 'style', style: 'aurora', color: northern(design), from: 45, to: 100, softness: 40 })),
  layer('loudness', 'Follows the sound', 'A band of light jumps toward the tip when the saber gets louder.',
    { ms: 3600, still: 800, moves: [{ at: 200, swing: 1, say: 'Loud' }, { at: 1200, swing: 0, say: 'Quiet' }, { at: 2100, swing: 1, say: 'Loud' }, { at: 2900, swing: 0, say: 'Quiet' }] },
    () => ({ from: 0, to: 30, moves: 'sound' })),
];
