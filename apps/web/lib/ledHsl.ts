// Hue, saturation and lightness of a design's colors, and colors that go with
// them. A color wheel only makes sense for colors as they look, so all of this
// works on screen colors and turns the result into LED numbers.

import { useCallback, useState } from 'react';
import { getHarmonyColors, type HarmonyType, type RGB } from '@kyberstation/engine';
import { hslToRgb, rgbToHsl, type HSL } from './colorHsl';
import { forLeds, onScreen } from './ledColor';

/** Hue, saturation and lightness of an LED color, as seen. */
export function hslOf(led: RGB): HSL {
  const { r, g, b } = onScreen(led);
  return rgbToHsl(r, g, b);
}

/** The other way: LED numbers for a color as seen. */
export const ledFromHsl = ({ h, s, l }: HSL): RGB => forLeds(hslToRgb(h, s, l));

const same = (a: RGB, b: RGB) => a.r === b.r && a.g === b.g && a.b === b.b;

/**
 * Hue, saturation and lightness of an LED color, and a way to change one of
 * them. Dark LED numbers are coarse, so what was set is kept for as long as the
 * color is the one it led to; otherwise a slider would jump back.
 */
export function useLedHsl(led: RGB, onChange: (led: RGB) => void): [HSL, (field: keyof HSL, value: number) => void] {
  const [set, setSet] = useState<{ hsl: HSL; led: RGB } | null>(null);
  const hsl = set && same(set.led, led) ? set.hsl : hslOf(led);
  const change = useCallback((field: keyof HSL, value: number) => {
    const next = { ...hsl, [field]: value };
    const color = ledFromHsl(next);
    setSet({ hsl: next, led: color });
    onChange(color);
  }, [hsl, onChange]);
  return [hsl, change];
}

/** Where a color sits on the wheel, in degrees. */
export const hueOf = (led: RGB): number => hslOf(led).h;

/** Colors that go with this one, all as LED numbers. */
export const harmonyOf = (led: RGB, type: HarmonyType): RGB[] => getHarmonyColors(onScreen(led), type).map(forLeds);

const WHITE = { r: 255, g: 255, b: 255 };

/** A clash that stands out against this blade: white on red and dark ones, orange on blue, yellow on green. */
export function suggestClashColor(led: RGB): RGB {
  const { r, g, b } = onScreen(led);
  if (Math.max(r, g, b) < 100 || (r > g * 2 && r > b * 2)) return WHITE;
  if (b > r && b > g) return forLeds({ r: 255, g: 180, b: 60 });
  if (g > r && g > b) return forLeds({ r: 255, g: 255, b: 100 });
  return WHITE;
}

/** Lockups are usually a warm yellow. */
export const suggestLockupColor = (): RGB => forLeds({ r: 255, g: 200, b: 80 });
