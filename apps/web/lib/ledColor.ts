// What a design's color numbers look like on a screen, and back.
//
// The numbers in a design go to the LEDs as they are, and an LED gives half
// the light for half the number. ProffieOS says so of its own colors
// (common/color.h: "in linear space"), and its named colors are web colors
// converted that way: OrangeRed is 255,14,0 there and 255,69,0 on the web.
// Screens need more: half the light is about 188 of 255. So a color shown with
// the LED's numbers looks darker and deeper than the blade does. Everything that
// shows a design's color goes through here, and every color a user picks on
// screen is turned into LED numbers here.

import { linearToSrgb, srgbToLinear } from './blade/colorSpace';

export interface RGB { r: number; g: number; b: number }

const SCREEN = Uint8Array.from({ length: 256 }, (_, i) => linearToSrgb(i / 255));
const screen = (led: number): number => SCREEN[led <= 0 ? 0 : led >= 255 ? 255 : Math.round(led)]!;

/** LED numbers → the screen color that looks the same. */
export const onScreen = ({ r, g, b }: RGB): RGB => ({ r: screen(r), g: screen(g), b: screen(b) });

/** A screen color → the LED numbers that look the same. */
export const forLeds = ({ r, g, b }: RGB): RGB => {
  const led = (c: number) => Math.round(srgbToLinear(Math.min(255, Math.max(0, c))) * 255);
  return { r: led(r), g: led(g), b: led(b) };
};

export const rgbToHex = ({ r, g, b }: RGB): string =>
  '#' + [r, g, b].map((v) => Math.min(255, Math.max(0, Math.round(v))).toString(16).padStart(2, '0')).join('');

/** `#rrggbb`, with or without the `#`. Anything else is black. */
export function hexToRgb(hex: string): RGB {
  const n = /^#?[0-9a-f]{6}$/i.test(hex) ? parseInt(hex.replace('#', ''), 16) : 0;
  return { r: n >> 16, g: (n >> 8) & 255, b: n & 255 };
}

/** LED numbers as a web color, for a swatch or a color input. */
export const toHex = (led: RGB): string => rgbToHex(onScreen(led));

/** What a color input gives, as LED numbers. */
export const fromHex = (hex: string): RGB => forLeds(hexToRgb(hex));

/** LED numbers as CSS. */
export function toCss(led: RGB, alpha = 1): string {
  const { r, g, b } = onScreen(led);
  return alpha >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** An LED behind glass: its color at full strength, and how bright it looks (0-1). */
export function crystalGlow({ r, g, b }: RGB): { color: string; level: number } {
  const most = Math.max(r, g, b);
  const k = 255 / (most || 1);
  return { color: toCss({ r: r * k, g: g * k, b: b * k }), level: screen(most) / 255 };
}

/**
 * The colors of a gradient for CSS. The LEDs fade evenly in light, which is not
 * how CSS fades, so there are extra stops between the given ones.
 */
export function cssStops(stops: ReadonlyArray<{ position: number; color: RGB }>): string {
  return stops.flatMap((from, i) => {
    const to = stops[i + 1];
    const steps = to ? 6 : 1;
    return Array.from({ length: steps }, (_, k) => {
      const t = k / steps;
      const mix = (a: number, b = a) => a + (b - a) * t;
      const color = { r: mix(from.color.r, to?.color.r), g: mix(from.color.g, to?.color.g), b: mix(from.color.b, to?.color.b) };
      return `${toHex(color)} ${(mix(from.position, to?.position) * 100).toFixed(1)}%`;
    });
  }).join(', ');
}
