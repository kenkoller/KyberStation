// Words and pictures in the air, for air-check and compile-check.
import { packPicture } from '../packages/codegen/dist/index.js';

const red = { r: 255, g: 20, b: 0 };
const blue = { r: 0, g: 40, b: 255 };

/** Bands of color that lean, with holes: every row and column looks different. */
export const testPicture = (columns, rows, colors) => packPicture(
  Array.from({ length: columns * rows }, (_, i) => {
    const [c, r] = [Math.floor(i / rows), i % rows];
    if ((c * 7 + r * 3) % 11 === 0) return 0;
    return colors.length === 0 ? (c + 2 * r) % 5 < 3 ? 1 : 0 : ((c >> 1) + (r >> 2)) % (colors.length + 1);
  }), columns, rows, colors);

const wheel = (n) => Array.from({ length: n }, (_, i) => {
  const at = (shift) => Math.round(255 * Math.max(0, Math.cos(2 * Math.PI * (i / n - shift))));
  return { r: at(0), g: at(1 / 3), b: at(2 / 3) };
});

const words = (text, more) => ({ style: 'inTheAir', air: { show: 'words', text, ...more } });
const layer = { id: 'a', kind: 'air', color: { r: 255, g: 255, b: 255 }, strength: 100, from: 0, to: 100, softness: 0 };

export const AIR_CASES = {
  'air word': words('KYBER'),
  'air long thin word': words('MAY THE FORCE BE WITH', { letters: 'thin', degrees: 150 }),
  'air rainbow, other side': words('HELLO THERE', { fill: 'rainbow', mirror: true }),
  'air word on every swing': words('KYBER', { starts: 'swing' }),
  'air two colors': { ...words('YODA', { fill: 'two', from: 20, to: 70, degrees: 45 }), gradientEnd: red },
  'air one-color picture': { style: 'inTheAir', air: { show: 'picture', picture: testPicture(50, 33, []) } },
  'air picture in 3 colors': { style: 'inTheAir', air: { show: 'picture', picture: testPicture(40, 30, wheel(3)), degrees: 60, starts: 'swing' } },
  'air picture in 15 colors': { style: 'inTheAir', air: { show: 'picture', picture: testPicture(96, 48, wheel(15)), from: 0, to: 100 } },
  'air over another style': { style: 'gradient', gradientEnd: blue, layers: [{ ...layer, air: { show: 'words', text: 'JEDI' }, strength: 60 }] },
  'air made of fire': words('SITH', { fill: 'style', fillStyle: 'fire' }),
};
