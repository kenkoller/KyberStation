// Pictures for a 128 by 32 screen in the hilt, the size ENABLE_SSD1306 sets up.
// ProffieOS looks for them in the font folder (display/ssd1306.h).

import { decodeBMP, encodeBMP } from '@kyberstation/engine';

export const SCREEN_WIDTH = 128;
export const SCREEN_HEIGHT = 32;

export const SCREEN_IMAGES = {
  boot: { label: 'Saber wakes up', help: 'Shown when the saber gets power' },
  font: { label: 'Preset chosen', help: 'Shown when you switch to a preset with this font' },
  preon: { label: 'Before ignition', help: 'Shown during the preon sound' },
  out: { label: 'Ignition', help: 'Shown while the blade lights up' },
  on: { label: 'While on', help: 'Shown while the blade is on. Moving pictures repeat' },
  clsh: { label: 'Clash', help: 'Shown for a moment at a clash' },
  blst: { label: 'Blast', help: 'Shown for a moment at a blaster block' },
  force: { label: 'Force', help: 'Shown for a moment at the force effect' },
  lock: { label: 'Lockup', help: 'Shown while a lockup is held' },
  in: { label: 'Retraction', help: 'Shown while the blade goes out' },
  pstoff: { label: 'After retraction', help: 'Shown during the post-off sound' },
  idle: { label: 'While off', help: 'Shown while the blade is off. Moving pictures repeat' },
  lowbatt: { label: 'Battery low', help: 'Shown when the battery runs low' },
} as const;

export type ScreenImage = keyof typeof SCREEN_IMAGES;
export type Pixels = boolean[][];

export const emptyPixels = (): Pixels =>
  Array.from({ length: SCREEN_HEIGHT }, () => new Array<boolean>(SCREEN_WIDTH).fill(false));

/** One picture as text, eight dots to a byte, for saving. */
export function packPixels(pixels: Pixels): string {
  let bytes = '';
  for (let y = 0; y < SCREEN_HEIGHT; y++) {
    for (let x = 0; x < SCREEN_WIDTH; x += 8) {
      let byte = 0;
      for (let bit = 0; bit < 8; bit++) if (pixels[y]?.[x + bit]) byte |= 128 >> bit;
      bytes += String.fromCharCode(byte);
    }
  }
  return btoa(bytes);
}

export function unpackPixels(packed: string): Pixels {
  const bytes = atob(packed);
  return emptyPixels().map((row, y) =>
    row.map((_, x) => (bytes.charCodeAt((y * SCREEN_WIDTH + x) >> 3) & (128 >> (x % 8))) !== 0),
  );
}

/** The BMP for the card. ProffieOS plays pictures stacked in one file as a film. */
export function encodeScreenImage(frames: readonly string[]): Uint8Array {
  return encodeBMP(frames.flatMap(unpackPixels), SCREEN_WIDTH, SCREEN_HEIGHT * frames.length);
}

/** The pictures of a BMP made for this screen. */
export function decodeScreenImage(data: Uint8Array): Pixels[] {
  const { pixels, width, height } = decodeBMP(data);
  if (width !== SCREEN_WIDTH || height % SCREEN_HEIGHT !== 0) {
    throw new Error(`The picture has to be ${SCREEN_WIDTH} dots wide and ${SCREEN_HEIGHT} high, or a multiple of that height for a film. This one is ${width} by ${height}.`);
  }
  return Array.from({ length: height / SCREEN_HEIGHT }, (_, i) => pixels.slice(i * SCREEN_HEIGHT, (i + 1) * SCREEN_HEIGHT));
}
