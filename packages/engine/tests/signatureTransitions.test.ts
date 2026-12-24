// Ignitions and retractions that exist only as ProffieOS code. Hardware
// Preview runs that code; the engine only waits for it to finish.
import { describe, expect, it } from 'vitest';
import { BladeEngine } from '../src/BladeEngine';
import { IGNITION_REGISTRY, RETRACTION_REGISTRY, runsAsCode } from '../src/ignition/index';
import { IGNITION_CODE, RETRACTION_CODE } from '../src/ignition/transitionCode';
import type { BladeConfig } from '../src/types';

const LEDS = 132;
const STEP = 10;
const config = (extra: Partial<BladeConfig> = {}): BladeConfig => ({
  baseColor: { r: 0, g: 0, b: 255 }, clashColor: { r: 255, g: 255, b: 255 },
  lockupColor: { r: 255, g: 200, b: 80 }, blastColor: { r: 255, g: 255, b: 255 },
  style: 'stable', ignition: 'standard', retraction: 'standard',
  ignitionMs: 1000, retractionMs: 1000, shimmer: 0, ledCount: LEDS, ...extra,
});
const template = (out = 'TrWipe<1000>', back = 'TrWipeIn<1000>') =>
  `StylePtr<Layers<Rgb<0,0,255>,InOutTrL<${out},${back}>>>()`;

interface Held { angle?: number; twist?: number; swing?: number }
interface Film { lit: number[][]; engine: BladeEngine; config: BladeConfig }

/** Brightness (0-1) per frame and LED, until the blade is on or off. */
function film(id: string, retracts: boolean, held: Held = {}): Film {
  const engine = new BladeEngine();
  const c = config(retracts ? { retraction: id } : { ignition: id });
  const code = (retracts ? RETRACTION_CODE : IGNITION_CODE)[id];
  engine.setPreviewTemplate(retracts ? template('TrInstant', code) : template(code));
  const step = () => {
    Object.assign(engine.motion, {
      swingSpeed: held.swing ?? 0, targetSwing: held.swing ?? 0,
      bladeAngle: held.angle ?? 0, targetAngle: held.angle ?? 0,
      twistAngle: held.twist ?? 0, targetTwist: held.twist ?? 0,
    });
    engine.update(STEP, c);
  };
  engine.ignite(c);
  if (retracts) {
    while (engine.state !== 'on') step();
    engine.retract();
  }
  const lit: number[][] = [];
  while (engine.state !== (retracts ? 'off' : 'on') && lit.length < 400) {
    step();
    const px = engine.getPixels();
    lit.push(Array.from({ length: LEDS }, (_, i) => Math.max(px[i * 3]!, px[i * 3 + 1]!, px[i * 3 + 2]!) / 255));
  }
  return { lit, engine, config: c };
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
/** How much two films differ, each stretched over the same 60 frames. */
const difference = (a: number[][], b: number[][]) => mean(Array.from({ length: 60 }, (_, k) => {
  const [x, y] = [a, b].map((f) => f[Math.min(f.length - 1, Math.floor((k / 60) * f.length))]!);
  return mean(x!.map((v, i) => Math.abs(v - y![i]!)));
}));

describe.each([['ignition', IGNITION_CODE, false], ['retraction', RETRACTION_CODE, true]] as const)('%s code', (_, all, retracts) => {
  it.each(Object.keys(all))('%s runs from one end to the other in about its set time', (id) => {
    const { lit, engine } = film(id, retracts);
    expect(engine.state).toBe(retracts ? 'off' : 'on');
    // Gravity is quicker unless it points up.
    expect(lit.length * STEP).toBeGreaterThan(id === 'gravity' ? 400 : 800);
    expect(lit.length * STEP).toBeLessThan(1100);
    expect(mean(lit[0]!)).toBeLessThan(retracts ? 1.01 : 0.5);
    expect(mean(lit[0]!)).toBeGreaterThan(retracts ? 0.5 : -1);
    expect(mean(lit.at(-1)!)).toBeCloseTo(retracts ? 0 : 1, 1);
  });

  it.each(Object.keys(all))('%s has a mask for places without the code', (id) => {
    const mask = (retracts ? RETRACTION_REGISTRY : IGNITION_REGISTRY)[id]!();
    // Progress runs back from 1 to 0 while retracting.
    expect(mask.getMask(0.5, 1)).toBeCloseTo(1, 1);
    expect(mask.getMask(0.5, 0)).toBeCloseTo(0, 1);
  });

  it('no two look alike', () => {
    const films = Object.keys(all).map((id) => [id, film(id, retracts).lit] as const);
    const alike: string[] = [];
    films.forEach(([a, x], i) => films.slice(i + 1).forEach(([b, y]) => {
      const d = difference(x, y);
      if (d < 0.08) alike.push(`${a} / ${b}: ${d.toFixed(3)}`);
    }));
    expect(alike).toEqual([]);
  });
});

it.each([
  ['gravity', false, { angle: -1 }, { angle: 1 }],
  ['fulcrum', false, {}, { twist: 0.8 }],
  ['whip-crack', false, {}, { swing: 0.8 }],
  ['hourglass', true, { angle: -1 }, { angle: 1 }],
  ['flick-off', true, {}, { swing: 0.8 }],
  ['sever', true, {}, { twist: 0.8 }],
] as const)('%s depends on how the saber moves', (id, retracts, one, other) => {
  expect(difference(film(id, retracts, one).lit, film(id, retracts, other).lit)).toBeGreaterThan(0.1);
});

describe('switching while it runs', () => {
  const brightness = (engine: BladeEngine) => mean(Array.from(engine.getPixels())) * 3 / 255;

  it('retracting in the middle goes on from there', () => {
    const engine = new BladeEngine();
    const c = config({ ignition: 'built', retraction: 'built' });
    engine.setPreviewTemplate(template());
    engine.ignite(c);
    for (let i = 0; i < 50; i++) engine.update(STEP, c);
    const half = brightness(engine);
    expect(half).toBeGreaterThan(0.4);
    expect(half).toBeLessThan(0.6);
    engine.retract();
    engine.update(STEP, c);
    expect(engine.state).toBe('retracting');
    expect(brightness(engine)).toBeLessThan(half + 0.05);
    for (let i = 0; i < 110; i++) engine.update(STEP, c);
    expect(engine.state).toBe('off');
  });

  it('replay starts from a dark blade', () => {
    const { engine, config: c } = film('built', false);
    engine.setPreviewTemplate(template());
    engine.replayIgnition(c);
    engine.update(STEP, c);
    expect(engine.state).toBe('igniting');
    expect(brightness(engine)).toBeLessThan(0.05);
  });

  it('a retraction can be played from a dark blade', () => {
    const { engine, config: c } = film('last-gasp', true);
    expect(engine.state).toBe('off');
    engine.replayRetraction();
    engine.update(STEP, c);
    engine.update(STEP, c);
    const px = engine.getPixels();
    expect(px[2]).toBeGreaterThan(200);
    let frames = 0;
    while (engine.state !== 'off' && frames < 400) { engine.update(STEP, c); frames++; }
    expect(frames).toBeGreaterThan(50);
    expect(frames).toBeLessThan(150);
  });

  it('a changed design does not light up again', () => {
    const { engine, config: c } = film('collision', false);
    engine.setPreviewTemplate(template('TrWipe<900>'));
    engine.update(STEP, c);
    expect(engine.state).toBe('on');
    expect(brightness(engine)).toBeCloseTo(1, 1);
  });
});

describe('as long as the sound', () => {
  const SOUND = 'Scale<IsLessThan<WavLen<EFFECT_IGNITION>,Int<100>>,WavLen<EFFECT_IGNITION>,Int<1000>>';
  const lasts = (ignition: string, soundLengths: BladeEngine['soundLengths'], matchSound: BladeConfig['matchSound']) => {
    const engine = new BladeEngine();
    const c = config({ ignition, matchSound });
    engine.soundLengths = soundLengths;
    engine.setPreviewTemplate(template(matchSound ? `TrWipeX<${SOUND}>` : 'TrWipe<1000>'));
    engine.ignite(c);
    let ms = 0;
    for (; engine.state !== 'on' && ms < 5000; ms += STEP) engine.update(STEP, c);
    return ms;
  };

  it.each(['built', 'standard'])('%s follows a known sound and falls back to its set time', (id) => {
    expect(runsAsCode(id, false)).toBe(id === 'built');
    const near = (ms: number, want: number) => expect(Math.abs(ms - want)).toBeLessThanOrEqual(40);
    near(lasts(id, { ignition: 2300 }, { ignition: true }), 2300);
    near(lasts(id, { ignition: 0 }, { ignition: true }), 1000);
    near(lasts(id, {}, { ignition: true }), 1000);
    near(lasts(id, { ignition: 2300 }, undefined), 1000);
  });
});
