import { describe, it, expect } from 'vitest';
import { BladeEngine } from '../src/BladeEngine.js';
import { BladeState } from '../src/types.js';
import type { BladeConfig, UserAbility } from '../src/types.js';

const config = (style: string): BladeConfig => ({
  baseColor: { r: 0, g: 100, b: 255 },
  clashColor: { r: 255, g: 255, b: 255 },
  lockupColor: { r: 255, g: 200, b: 80 },
  blastColor: { r: 255, g: 255, b: 255 },
  style,
  ignition: 'standard',
  retraction: 'standard',
  ignitionMs: 100,
  retractionMs: 100,
  shimmer: 0,
  ledCount: 144,
});

function run(engine: BladeEngine, style: string, ms: number): void {
  for (let t = 0; t < ms; t += 20) engine.update(20, config(style));
}

function lit(style: string): BladeEngine {
  const engine = new BladeEngine();
  engine.ignite(config(style));
  run(engine, style, 1000);
  expect(engine.state).toBe(BladeState.ON);
  return engine;
}

/** Mean color of the lower half of the blade. */
function mean(engine: BladeEngine): number[] {
  const pixels = engine.getPixels();
  return [0, 1, 2].map((c) => {
    let sum = 0;
    for (let led = 5; led < 72; led++) sum += pixels[led * 3 + c]!;
    return sum / 67;
  });
}

describe('special abilities and battery in the engine', () => {
  const cast = (id: UserAbility) => {
    const engine = lit('twoSpells');
    engine.triggerUserEffect(id);
    run(engine, 'twoSpells', 1000);
    return mean(engine);
  };

  it('Two Spells answers to abilities 3 and 4 only', () => {
    expect(cast(3)[1]).toBeGreaterThan(130);
    expect(cast(4)[2]).toBeLessThan(40);
    expect(cast(1)[2]).toBeGreaterThan(150);
    expect(cast(1)[1]).toBeLessThan(110);
  });

  it('does nothing while the blade is off', () => {
    const engine = new BladeEngine();
    engine.triggerUserEffect(4);
    engine.ignite(config('twoSpells'));
    run(engine, 'twoSpells', 1000);
    expect(mean(engine)[2]).toBeGreaterThan(150);
  });

  it('Fuel Gauge shows the battery level it is given', () => {
    const engine = lit('fuelGauge');
    engine.motion.targetAngle = -1;
    run(engine, 'fuelGauge', 3000);
    expect(mean(engine)[1]).toBeGreaterThan(200); // full: green
    engine.batteryLevel = 0.6;
    run(engine, 'fuelGauge', 100);
    expect(mean(engine)[0]).toBeGreaterThan(150); // amber
    engine.batteryLevel = 0;
    run(engine, 'fuelGauge', 100);
    expect(Math.max(...mean(engine))).toBeLessThan(20); // empty: nearly dark
  });
});
