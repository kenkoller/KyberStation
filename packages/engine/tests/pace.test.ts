// How an ignition or retraction gets going. Hardware Preview runs the exported
// code once the pace isn't even; masks at the same pace are for the rest.
import { describe, expect, it } from 'vitest';
import { BladeEngine } from '../src/BladeEngine';
import { createEasingFunction, EASING_PRESETS } from '../src/easing';
import { createIgnition, createRetraction, IGNITION_REGISTRY, paceFor, RETRACTION_REGISTRY } from '../src/ignition/index';
import type { BladeConfig, EasingConfig } from '../src/types';

const LEDS = 132;
const config = (extra: Partial<BladeConfig> = {}): BladeConfig => ({
  baseColor: { r: 0, g: 0, b: 255 }, clashColor: { r: 255, g: 255, b: 255 },
  lockupColor: { r: 255, g: 200, b: 80 }, blastColor: { r: 255, g: 255, b: 255 },
  style: 'stable', ignition: 'standard', retraction: 'standard',
  ignitionMs: 1000, retractionMs: 1000, shimmer: 0, ledCount: LEDS, ...extra,
});
const preset = (name: string): EasingConfig => ({ type: 'preset', name });

/** Share of the blade that is lit, every 10 ms, while it turns on or off. */
function film(engine: BladeEngine, c: BladeConfig, retracts = false): number[] {
  engine.ignite(c);
  if (retracts) {
    while (engine.state !== 'on') engine.update(10, c);
    engine.retract();
  }
  const lit: number[] = [];
  while (engine.state !== (retracts ? 'off' : 'on') && lit.length < 300) {
    engine.update(10, c);
    const px = engine.getPixels();
    lit.push(Array.from({ length: LEDS }, (_, i) => px[i * 3 + 2]!).reduce((a, b) => a + b, 0) / 255 / LEDS);
  }
  return lit;
}
/** An engine whose exported code is something else than what a mask would draw. */
const running = (code: string) => {
  const engine = new BladeEngine();
  engine.setPreviewTemplate(`StylePtr<Layers<Rgb<0,0,255>,InOutTrL<${code},${code.replace('TrFade', 'TrSmoothFade')}>>>()`);
  return engine;
};
const masks = () => {
  const engine = new BladeEngine();
  engine.setRenderMode('proffie');
  return engine;
};

describe('which run the code', () => {
  // Halfway a fade has the whole blade at half, a wipe half the blade.
  const halfLit = (c: BladeConfig) => {
    const engine = running('TrFade<1000>');
    engine.ignite(c);
    for (let i = 0; i < 50; i++) engine.update(10, c);
    return engine.getPixels()[2]!;
  };

  it.each([
    ['an even one draws a mask', {}, false],
    ['an even one, said out loud', { ignitionEasing: preset('linear') }, false],
    ['a pace', { ignitionEasing: preset('ease-in-quad') }, true],
    ['a drawn curve', { ignition: 'custom-curve' }, true],
    ['the other way round has no say', { retractionEasing: preset('ease-in-quad') }, false],
    ['one with its own pace', { ignition: 'stutter', ignitionEasing: preset('ease-in-quad') }, false],
    ['a bounce that spark cannot do', { ignition: 'spark', ignitionEasing: preset('bounce') }, false],
  ] as const)('%s', (_, extra, code) => {
    expect(halfLit(config(extra as Partial<BladeConfig>)) < 200).toBe(code);
  });
});

describe('masks', () => {
  it.each(['ease-in-quad', 'ease-out-quart', 'bounce'])('%s fills the blade at that pace', (name) => {
    const lit = film(masks(), config({ ignitionEasing: preset(name) }));
    const out = film(masks(), config({ retractionEasing: preset(name) }), true);
    for (const at of [20, 40, 60, 80]) {
      const done = Math.max(0, EASING_PRESETS[name]!((at + 1) / 100));
      expect(lit[at], `on, ${at} %`).toBeCloseTo(done, 1);
      expect(out[at], `off, ${at} %`).toBeCloseTo(1 - done, 1);
    }
  });

  it('a drawn curve is a wipe at the pace of the curve', () => {
    const curve: [number, number, number, number] = [0.9, 0.1, 0.9, 0.3];
    const pace = createEasingFunction({ type: 'cubic-bezier', controlPoints: curve });
    const lit = film(masks(), config({ ignition: 'custom-curve', ignitionCurve: curve }));
    const out = film(masks(), config({ retraction: 'custom-curve', retractionCurve: curve }), true);
    for (const at of [20, 50, 80]) {
      expect(lit[at]).toBeCloseTo(pace((at + 1) / 100), 1);
      expect(out[at]).toBeCloseTo(1 - pace((at + 1) / 100), 1);
    }
  });

  it('ignores a pace the ignition does not take', () => {
    expect(film(masks(), config({ ignition: 'stutter', ignitionEasing: preset('ease-in-quart') })))
      .toEqual(film(masks(), config({ ignition: 'stutter' })));
  });
});

it('starts and ends in the right place, whatever the curve', () => {
  for (const make of [createIgnition, createRetraction]) {
    expect(make('custom-curve').getMask(0.5, 1)).toBe(1);
    expect(make('custom-curve').getMask(0.5, 0)).toBe(0);
  }
});

describe('designs from links and files', () => {
  it.each([null, 7, 'fast', {}, { type: 'preset' }, { type: 'preset', name: 'constructor' }, { type: 'cubic-bezier' },
    { type: 'cubic-bezier', controlPoints: [1, 2] }, { type: 'cubic-bezier', controlPoints: ['a', 0, NaN, 1] }])('%j is even', (easing) => {
    for (const id of [...Object.keys(IGNITION_REGISTRY), ...Object.keys(RETRACTION_REGISTRY)]) {
      expect(paceFor(id, easing as EasingConfig)).toBeNull();
    }
    const broken = config({ ignition: 'custom-curve', ignitionCurve: easing as never, ignitionEasing: easing as never });
    expect(film(masks(), broken).at(-1)).toBeCloseTo(1, 1);
  });
});
