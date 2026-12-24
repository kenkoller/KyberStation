import { afterEach, describe, expect, it, vi } from 'vitest';
import { BladeEngine } from '@kyberstation/engine';
import type { BladeConfig } from '@kyberstation/engine';
import { ALL_PRESETS, INTERACTIVE_PRESETS } from '@kyberstation/presets';
import { applyDesign, lightUp } from '@/lib/blade/litEngine';
import { playTrick, strikePose, trickFor } from '@/lib/blade/trick';
import { deliveryLabel } from '@/lib/deliveryLabel';

afterEach(() => vi.restoreAllMocks());

/** Every LED shown over five seconds, with the same flicker each time. */
function frames(config: BladeConfig, play: boolean): number[] {
  let seed = 1;
  vi.spyOn(Math, 'random').mockImplementation(() => (seed = (seed * 48271) % 2147483647) / 2147483647);
  const engine = new BladeEngine();
  applyDesign(engine, config);
  lightUp(engine, config);
  const seen: number[] = [];
  for (let ms = 33; ms < 5000; ms += 33) {
    if (play) playTrick(engine, trickFor(config)!, ms, 33);
    engine.update(33, config);
    for (let i = 0; i < engine.leds.buffer.length; i += 7) seen.push(engine.leds.buffer[i]);
  }
  return seen;
}

/** How far apart the blade is, on average, with and without its trick. */
function difference(config: BladeConfig): number {
  const still = frames(config, false);
  return frames(config, true).reduce((sum, v, i) => sum + Math.abs(v - still[i]), 0) / still.length;
}

describe('card tricks', () => {
  it.each(INTERACTIVE_PRESETS.filter((p) => p.config.style !== 'lightPainter').map((p) => [p.name, p.config as BladeConfig] as const))('%s shows what it does', (_, config) => {
    expect(trickFor(config)).not.toBeNull();
    expect(difference(config)).toBeGreaterThan(1.5);
  });

  // Collider and Water Clock move by themselves.
  const originals = ALL_PRESETS.filter((p) => p.id.startsWith('original-') && !['original-collider', 'original-water-clock'].includes(p.id));
  it.each(originals.map((p) => [p.name, p.config as BladeConfig] as const))('%s shows its idea', (_, config) => {
    expect(trickFor(config)).not.toBeNull();
    expect(difference(config)).toBeGreaterThan(1.5);
  });

  it('leaves blades that react to nothing alone', () => {
    expect(trickFor(ALL_PRESETS.find((p) => p.id === 'ot-vader')!.config as BladeConfig)).toBeNull();
  });
});

describe('still pictures', () => {
  it.each(['interactive-kinetic-battery', 'interactive-battle-scars', 'interactive-comet', 'interactive-ghost'])('%s shows more than a blade at rest', (id) => {
    const config = ALL_PRESETS.find((p) => p.id === id)!.config as BladeConfig;
    // Flicker is random and would hide the difference.
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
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

  it('so does every blade made of layers, reactions or phases', () => {
    const made = ALL_PRESETS.filter((p) => p.config.layers || p.config.reactions || p.config.phases);
    expect(made.length).toBeGreaterThan(20);
    for (const p of made) expect(label(p.id), p.id).toBe('Needs firmware');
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
