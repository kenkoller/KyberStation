// An imported style the interpreter can't run must not stop the blade.

import { describe, it, expect } from 'vitest';
import { BladeEngine } from '../src/BladeEngine';
import type { BladeConfig } from '../src/types';

const CONFIG: BladeConfig = {
  baseColor: { r: 0, g: 0, b: 255 },
  clashColor: { r: 255, g: 255, b: 255 },
  lockupColor: { r: 255, g: 200, b: 80 },
  blastColor: { r: 255, g: 255, b: 255 },
  style: 'stable',
  ignition: 'standard',
  retraction: 'standard',
  ignitionMs: 100,
  retractionMs: 100,
  shimmer: 0,
  ledCount: 20,
};

function blueAfterIgnition(importedRawCode: string) {
  const engine = new BladeEngine();
  engine.setRenderMode('template-eval');
  const config = { ...CONFIG, importedRawCode };
  engine.ignite(config);
  for (let i = 0; i < 30; i++) engine.update(16, config);
  return { engine, blue: engine.getPixels()[2] };
}

describe('template-eval errors', () => {
  for (const [name, code] of [
    ['an unknown template', 'StylePtr<NoSuchStyle<Red>>()'],
    ['missing arguments', 'StylePtr<Layers<Red,Mix<Int<0>>>>()'],
    ['code that is not a style', 'hello {'],
  ]) {
    it(`falls back to the approximation for ${name}, and says why`, () => {
      const { engine, blue } = blueAfterIgnition(code);
      expect(blue).toBeGreaterThan(200);
      expect(engine.templateError).toBeTruthy();
      expect(engine.variantCount).toBe(0);
    });
  }

  it('clears once the style works again', () => {
    const { engine } = blueAfterIgnition('StylePtr<NoSuchStyle<Red>>()');
    const fixed = { ...CONFIG, importedRawCode: 'StylePtr<Red>()' };
    engine.update(16, fixed);
    expect(engine.templateError).toBeNull();
    expect(engine.getPixels()[0]).toBe(255);
  });
});
