// The blades with a second color of their own, kept in `gradientEnd`. (A
// Gradient has it too, and its own editor.) `usual` is what the exported code
// uses while none is picked; tests/secondColor.test.tsx compares the two.

import type { BladeConfig, RGB } from '@kyberstation/engine';

interface SecondColor {
  /** Where or when it shows. */
  when: string;
  usual: RGB | ((base: RGB) => RGB);
}

const lighter = (base: RGB, amount: number): RGB => {
  const up = (v: number) => Math.round(v + (255 - v) * amount);
  return { r: up(base.r), g: up(base.g), b: up(base.b) };
};

export const SECOND_COLORS: Readonly<Record<string, SecondColor>> = {
  fury: { when: 'The color a hard swing heats the blade to', usual: { r: 255, g: 60, b: 0 } },
  duality: { when: 'The color when the blade points down', usual: { r: 255, g: 10, b: 0 } },
  kineticBattery: { when: 'The color of the charge your swings build up', usual: { r: 0, g: 255, b: 210 } },
  zen: { when: 'The color when you move the blade', usual: { r: 0, g: 70, b: 255 } },
  frequency: { when: 'The color of every second band', usual: { r: 0, g: 90, b: 255 } },
  dragonsBreath: { when: 'The color of the fire when you swing', usual: { r: 210, g: 255, b: 0 } },
  echo: { when: 'The color of the shimmer after a clash', usual: (base) => lighter(base, 0.35) },
};

/** The blade's second color and when it shows, or null for a blade without one. */
export function secondColor(config: BladeConfig): { color: RGB; when: string } | null {
  const found = config.importedRawCode ? undefined : SECOND_COLORS[config.style];
  if (!found) return null;
  const { usual, when } = found;
  return { color: config.gradientEnd ?? (typeof usual === 'function' ? usual(config.baseColor) : usual), when };
}
