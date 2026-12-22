// LockupL, Lockup and InOutTr, checked against ProffieOS `styles/lockup.h` and
// `styles/inout_helper.h`.

import { describe, it, expect } from 'vitest';
import { evaluateTemplateString } from '../src/evaluate.js';
import { EffectManager } from '../src/EffectSystem.js';
import type { BladeState, Color, LockupType } from '../src/types.js';

const STATE: BladeState = {
  isOn: true,
  numLeds: 144,
  timeMs: 1000,
  deltaMsF: 16,
  swingSpeed: 0,
  bladeAngle: 16384,
  twistAngle: 16384,
  soundLevel: 0,
  batteryLevel: 32768,
  variation: 0,
};

const RED: Color = { r: 255, g: 0, b: 0 };
const GREEN: Color = { r: 0, g: 255, b: 0 };
const BLUE: Color = { r: 0, g: 0, b: 255 };
const [HILT, TIP] = [5, 143];

function colorAt(code: string, lockup: LockupType, led: number): Color {
  const style = evaluateTemplateString(code);
  const effects = new EffectManager();
  effects.lockupType = lockup;
  style.run(STATE, effects);
  return style.getColor(led);
}

describe('LockupL', () => {
  it('is transparent until a lockup starts, with or without a drag color', () => {
    for (const layer of ['LockupL<Green>', 'LockupL<Green,Blue>']) {
      expect(colorAt(`Layers<Red,${layer}>`, 'LOCKUP_NONE', HILT)).toEqual(RED);
      expect(colorAt(`Layers<Red,${layer}>`, 'LOCKUP_NORMAL', HILT)).toEqual(GREEN);
    }
  });

  it('shows drag and melt at the tip only, in the drag color', () => {
    for (const type of ['LOCKUP_DRAG', 'LOCKUP_MELT'] as const) {
      expect(colorAt('Layers<Red,LockupL<Green,Blue>>', type, HILT)).toEqual(RED);
      expect(colorAt('Layers<Red,LockupL<Green,Blue>>', type, TIP)).toEqual(BLUE);
      expect(colorAt('Layers<Red,LockupL<Green>>', type, TIP)).toEqual(GREEN);
    }
  });

  it('uses the shapes it is given', () => {
    const code = 'Layers<Red,LockupL<Green,Blue,Int<0>,Int<32768>,Int<0>>>';
    expect(colorAt(code, 'LOCKUP_NORMAL', HILT)).toEqual(RED);
    expect(colorAt(code, 'LOCKUP_DRAG', HILT)).toEqual(BLUE);
    expect(colorAt(code, 'LOCKUP_LIGHTNING_BLOCK', HILT)).toEqual(RED);
  });
});

describe('Lockup', () => {
  it('is the base color with LockupL on top', () => {
    expect(colorAt('Lockup<Red,Green>', 'LOCKUP_NONE', HILT)).toEqual(RED);
    expect(colorAt('Lockup<Red,Green>', 'LOCKUP_NORMAL', HILT)).toEqual(GREEN);
    expect(colorAt('Lockup<Red,Green>', 'LOCKUP_DRAG', HILT)).toEqual(RED);
  });
});

describe('InOutTr', () => {
  // What the template tree's Expand button makes of StyleNormalPtr.
  const EXPANDED =
    'InOutTr<Layers<Red,SimpleClashL<Yellow>,LockupL<AudioFlickerL<Green>>,BlastL<White>>,TrWipe<300>,TrWipeIn<500>>';

  it('shows the style in its first argument, not a transition', () => {
    expect(colorAt(EXPANDED, 'LOCKUP_NONE', HILT)).toEqual(RED);
    expect(colorAt('InOutTr<Red,TrInstant,TrInstant,Blue>', 'LOCKUP_NONE', HILT)).toEqual(RED);
  });

  it('shows the lockup in the expanded style', () => {
    // The flicker varies per LED, so look for green anywhere on the blade.
    const greens = Array.from({ length: 144 }, (_, led) => colorAt(EXPANDED, 'LOCKUP_NORMAL', led).g);
    expect(Math.max(...greens)).toBeGreaterThan(0);
  });
});
