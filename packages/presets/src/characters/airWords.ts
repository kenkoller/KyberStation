import type { Preset } from '../types.js';
import { HEART, PICTURE_DEGREES, PLANET } from './airPictures.js';
import { EFFECTS, rgb, timing, WHITE, type Look } from './originals.js';

/**
 * Light painting: blades that write in the air, for photos with a long exposure. Held still
 * they are dark, and the blast button starts the painting. `air` is AirDesign in packages/codegen/src/air/index.ts.
 *
 * Checked against ProffieOS's own code. Hello There was swung on our 89sabers V3.9-BT on 2026-12-26.
 */

const inTheAir = (id: string, name: string, description: string, air: object, look: Look): Preset => ({
  id: `air-${id}`,
  name,
  character: 'Light Painting',
  era: 'expanded-universe',
  affiliation: 'other',
  tier: 'detailed',
  continuity: 'creative',
  screenAccurate: false,
  author: 'KyberStation',
  description: `${description} For photos with a long exposure in a dark place. The blade stays dark until you press the blast button, and then the next swing paints.`,
  config: { name, ledCount: 144, style: 'inTheAir', baseColor: WHITE, ...EFFECTS, ...look, ...timing('standard', 300, 'standard', 500), air },
});

export const AIR_PRESETS: Preset[] = [
  inTheAir('hello-there', 'Hello There', 'One swing writes HELLO THERE in blue. Type a word of your own in its place.',
    { show: 'words', text: 'HELLO THERE' }, { baseColor: rgb(0, 60, 255) }),
  inTheAir('no-try', 'There Is No Try', 'One swing writes DO OR DO NOT, from green to white.',
    { show: 'words', text: 'DO OR DO NOT', fill: 'two' }, { baseColor: rgb(0, 255, 20), gradientEnd: rgb(200, 255, 160) }),
  inTheAir('burning-word', 'Burning Word', 'One swing writes SITH, and the letters are on fire.',
    { show: 'words', text: 'SITH', fill: 'style', fillStyle: 'fire' }, { baseColor: rgb(255, 40, 0) }),
  inTheAir('rainbow-name', 'Your Name in Lights', 'One swing writes a name in all the colors of the rainbow. Put your own in.',
    { show: 'words', text: 'YOUR NAME', fill: 'rainbow' }, {}),
  inTheAir('heart', 'Heart in the Air', 'One swing draws a red heart.',
    { show: 'picture', picture: HEART, pictureDegrees: PICTURE_DEGREES }, { baseColor: rgb(255, 0, 20) }),
  inTheAir('ringed-planet', 'Ringed Planet', 'One swing draws a blue planet with a golden ring, in seven colors.',
    { show: 'picture', picture: PLANET, pictureDegrees: PICTURE_DEGREES }, { baseColor: rgb(20, 80, 255) }),
];
