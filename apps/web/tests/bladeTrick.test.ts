import { describe, expect, it } from 'vitest';
import { BladeEngine } from '@kyberstation/engine';
import type { BladeConfig } from '@kyberstation/engine';
import { ALL_PRESETS, INTERACTIVE_PRESETS } from '@kyberstation/presets';
import { applyDesign, lightUp } from '@/lib/blade/litEngine';
import { playTrick, strikePose, trickFor } from '@/lib/blade/trick';
import { deliveryLabel } from '@/lib/deliveryLabel';

/** How far apart the blade is, on average, with and without its trick. */
function difference(config: BladeConfig, play: boolean): number {
  const trick = trickFor(config)!;
  const [moved, still] = [0, 1].map(() => {
    const engine = new BladeEngine();
    applyDesign(engine, config);
    lightUp(engine, config);
    return engine;
  });
  let total = 0;
  let count = 0;
  for (let ms = 33; ms < 5000; ms += 33) {
    if (play) playTrick(moved, trick, ms, 33);
    moved.update(33, config);
    still.update(33, config);
    for (let i = 0; i < moved.leds.buffer.length; i += 7) {
      total += Math.abs(moved.leds.buffer[i] - still.leds.buffer[i]);
      count++;
    }
  }
  return total / count;
}

describe('card tricks', () => {
  it.each(INTERACTIVE_PRESETS.filter((p) => p.config.style !== 'lightPainter').map((p) => [p.name, p.config as BladeConfig] as const))('%s shows what it does', (_, config) => {
    expect(trickFor(config)).not.toBeNull();
    // Flicker is random, so two still blades differ a little too.
    expect(difference(config, true)).toBeGreaterThan(difference(config, false) * 1.3 + 1);
  });

  it('leaves blades that react to nothing alone', () => {
    expect(trickFor(ALL_PRESETS.find((p) => p.id === 'ot-vader')!.config as BladeConfig)).toBeNull();
  });
});

describe('still pictures', () => {
  it.each(['interactive-kinetic-battery', 'interactive-battle-scars'])('%s shows more than a blade at rest', (id) => {
    const config = ALL_PRESETS.find((p) => p.id === id)!.config as BladeConfig;
    const brighter = (posed: boolean) => {
      const engine = new BladeEngine();
      applyDesign(engine, config);
      lightUp(engine, config);
      const before = [...engine.leds.buffer];
      if (posed) strikePose(engine, config);
      else engine.update(16, config);
      return engine.leds.buffer.reduce((sum, v, i) => sum + Math.max(0, v - before[i]), 0);
    };
    expect(brighter(true)).toBeGreaterThan(brighter(false) + 1500);
  });
});

describe('deliveryLabel', () => {
  const label = (id: string) => deliveryLabel(ALL_PRESETS.find((p) => p.id === id)!.config as BladeConfig).label;

  it('every interactive blade needs firmware', () => {
    for (const p of INTERACTIVE_PRESETS) expect(label(p.id), p.id).toBe('Needs firmware');
  });

  it('plain film blades fit on an SD card', () => {
    expect(label('prequel-obi-wan-ep1')).toBe('SD card');
    expect(label('st-kylo-ren')).toBe('SD card');
  });

  it('a swing reaction needs firmware', () => {
    const plain = ALL_PRESETS[0].config as BladeConfig;
    expect(deliveryLabel({ ...plain, motionSwingBrighten: 50 }).label).toBe('Needs firmware');
  });
});
