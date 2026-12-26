// ─── A design from pasted code ───────────────────────────────────────
//
// Our exports carry their design along, so this is for code that was changed or
// lost its comment. A text comes back as the picture of it.

import type { RGB } from '../ASTBuilder.js';
import type { StyleNode } from '../types.js';
import { pictureProblem } from './signatures.js';
import { MAX_COLUMNS, MAX_ROWS, pictureFromNumbers } from './picture.js';
import type { AirDesign } from './index.js';

const whole = (node: StyleNode | undefined, usual: number) => {
  const value = Number(node?.name);
  return node && Number.isInteger(value) ? value : usual;
};

function placed(node: StyleNode): Pick<AirDesign, 'show' | 'picture' | 'degrees' | 'from' | 'to' | 'mirror' | 'starts'> | null {
  const [picture, degrees, from, to, mirror, afterBlast] = node.args;
  if (picture?.name !== 'AirPicture') return null;
  const numbers = picture.args.map((a) => Number(a.name));
  if (numbers.some((n) => !Number.isInteger(n)) || pictureProblem(numbers) || numbers[0]! > MAX_COLUMNS || numbers[1]! > MAX_ROWS) return null;
  return {
    show: 'picture', picture: pictureFromNumbers(numbers), degrees: whole(degrees, 90), from: whole(from, 40), to: whole(to, 98),
    mirror: whole(mirror, 0) !== 0, starts: whole(afterBlast, 0) !== 0 ? 'blast' : 'swing',
  };
}

/** What a style writes in the air, when that is what the whole blade is for: `Layers<Black, …>`. */
export function airFromCode(blade: StyleNode, colorOf: (node: StyleNode) => RGB | null): { air: AirDesign; first?: RGB; second?: RGB } | null {
  if (blade.name !== 'Layers' || blade.args[0]?.name !== 'Black' || !blade.args[1]) return null;
  // One `Layers` or two: the export has the words in one of their own.
  const layer = blade.args[1];
  if (layer.name === 'InTheAirL') {
    const air = placed(layer);
    return air && { air };
  }
  const [light, dots] = layer.args;
  if (layer.name !== 'AlphaL' || dots?.name !== 'InTheAirF' || !light) return null;
  const air = placed(dots);
  if (!air) return null;
  if (light.name === 'RotateColorsX') return { air: { ...air, fill: 'rainbow' } };
  if (light.name === 'Mix' && light.args[0]?.name === 'AcrossTheAirF') {
    const [first, second] = [light.args[1], light.args[2]].map((n) => (n ? colorOf(n) : null));
    return { air: { ...air, fill: 'two' }, ...(first && { first }), ...(second && { second }) };
  }
  const first = colorOf(light);
  return { air: { ...air, fill: 'color' }, ...(first && { first }) };
}
