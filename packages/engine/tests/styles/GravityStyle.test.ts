import { describe, it, expect } from 'vitest';
import { createStyle } from '../../src/styles/index';
import type { StyleContext } from '../../src/types';

function brightness(bladeAngle: number): { hilt: number; tip: number } {
  const style = createStyle('gravity');
  const context = {
    time: 0,
    swingSpeed: 0,
    bladeAngle,
    twistAngle: 0,
    soundLevel: 0,
    batteryLevel: 1,
    config: { baseColor: { r: 0, g: 100, b: 255 }, shimmer: 0 },
  } as unknown as StyleContext;
  const at = (position: number) => {
    const c = style.getColor(position, 0, context);
    return c.r + c.g + c.b;
  };
  for (let i = 0; i < 2000; i++) at(0.5); // let the smoothed center settle
  return { hilt: at(0.02), tip: at(0.98) };
}

describe('GravityStyle', () => {
  it('pools at the tip when the blade points down (-1)', () => {
    const { hilt, tip } = brightness(-1);
    expect(tip).toBeGreaterThan(hilt);
  });

  it('pools at the hilt when the blade points up (+1)', () => {
    const { hilt, tip } = brightness(1);
    expect(hilt).toBeGreaterThan(tip);
  });
});
