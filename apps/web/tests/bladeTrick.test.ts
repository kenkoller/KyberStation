import { afterEach, describe, expect, it, vi } from 'vitest';
import { BladeEngine } from '@kyberstation/engine';
import type { BladeConfig } from '@kyberstation/engine';
import { ALL_PRESETS, CODED_PRESETS, INTERACTIVE_PRESETS } from '@kyberstation/presets';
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

  // These move by themselves.
  const alone = ['Lava Blobs', 'S O S', 'Hologram', 'Northern Lights', "Jacob's Ladder", 'Silver Screen', 'Code Rain'];
  it.each(CODED_PRESETS.filter((p) => !alone.includes(p.name)).map((p) => [p.name, p.config as unknown as BladeConfig] as const))('%s, written in code, shows its idea', (_, config) => {
    expect(trickFor(config)).not.toBeNull();
    expect(difference(config)).toBeGreaterThan(1.5);
  });

  it('leaves blades in code that react to nothing alone', () => {
    expect(CODED_PRESETS.filter((p) => trickFor(p.config as unknown as BladeConfig) === null).map((p) => p.name).sort()).toEqual([...alone].sort());
  });

  it('shows an effect look when a blade does nothing else', () => {
    const plain = { ...(ALL_PRESETS.find((p) => p.id === 'ot-vader')!.config as BladeConfig) };
    expect(trickFor({ ...plain, effectLooks: { drag: 'embers' } })).toBe('drag');
    expect(trickFor({ ...plain, effectLooks: { lockup: 'heat' } })).toBe('lockup');
    // These two need more than their effect.
    expect(trickFor({ ...plain, effectLooks: { lockup: 'struggle' } })).toBe('struggle');
    expect(trickFor({ ...plain, effectLooks: { swing: 'whip' } })).toBe('stopShort');
    expect(trickFor({ ...plain, effectLooks: { clash: 'bell' }, motionSwingBrighten: 50 })).toBe('swing');
  });

  it('leaves blades that react to nothing alone', () => {
    expect(trickFor(ALL_PRESETS.find((p) => p.id === 'ot-vader')!.config as BladeConfig)).toBeNull();
  });
});

describe('still pictures', () => {
  it.each([
    'interactive-kinetic-battery', 'interactive-battle-scars', 'interactive-comet', 'interactive-ghost',
    'original-bullwhip', 'original-return-to-sender',
  ])('%s shows more than a blade at rest', (id) => {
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

describe('still pictures of the originals', () => {
  const pictureOf = (id: string, seed: number) => {
    const config = ALL_PRESETS.find((p) => p.id === id)!.config as BladeConfig;
    let n = seed;
    vi.spyOn(Math, 'random').mockImplementation(() => (n = (n * 48271) % 2147483647) / 2147483647);
    const engine = new BladeEngine();
    applyDesign(engine, config);
    lightUp(engine, config);
    strikePose(engine, config);
    return Array.from({ length: engine.leds.count }, (_, i) => [0, 1, 2].map((c) => engine.leds.buffer[i * 3 + c]!));
  };

  it('Watcher has its eye open, whatever the dice say', () => {
    for (let seed = 1; seed <= 20; seed++) {
      // The white of the eye is the only part with this much green in it.
      expect(pictureOf('original-watcher', seed).filter(([r, g, b]) => g! > 60 && r! > 60 && b! > 60).length, `seed ${seed}`).toBeGreaterThan(40);
    }
  });

  it('no original is mostly dark in its picture', () => {
    for (const { id } of ALL_PRESETS.filter((p) => p.id.startsWith('original-'))) {
      const leds = pictureOf(id, 7);
      expect(leds.filter((led) => Math.max(...led) > 30).length / leds.length, id).toBeGreaterThan(0.6);
    }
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

  it('so do blades with looks of their own, but not a color for the others', () => {
    for (const p of ALL_PRESETS.filter((p) => p.shape)) expect(label(p.id), p.id).toBe('Needs firmware');
    const plain = ALL_PRESETS.find((p) => p.id === 'prequel-obi-wan-ep1')!.config as BladeConfig;
    expect(deliveryLabel({ ...plain, otherBlades: { own: [{ look: { ...plain, style: 'fire' } }] } }).detail).toContain('one blade');
    expect(deliveryLabel({ ...plain, otherBlades: { color: { r: 255, g: 0, b: 0 } } }).label).toBe('SD card');
  });
});
