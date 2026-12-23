// ─── Registry Gap Tests ───
// Verify the 6 newly-added templates are registered and produce sane output.

import { describe, it, expect } from 'vitest';
import { isRegistered, registrySize } from '../src/registry.js';
import { evaluateTemplate } from '../src/evaluate.js';
import { parseTemplateString } from '../src/parser.js';
import { EffectManager } from '../src/EffectSystem.js';
import type { Transition } from '../src/templates/core.js';
import type { BladeState } from '../src/types.js';
import { PROFFIE_MAX } from '../src/types.js';

// Helper: create a default blade state at a given time
function makeState(timeMs = 1000): BladeState {
  return {
    isOn: true,
    numLeds: 144,
    timeMs,
    deltaMsF: 16,
    swingSpeed: 0,
    bladeAngle: 16384,
    twistAngle: 16384,
    soundLevel: 0,
    batteryLevel: 24576,
    variation: 0,
  };
}

describe('registry gap templates', () => {
  // ─── Registration checks ───

  describe('all 6 new templates are registered', () => {
    const newNames = [
      'PulsingF',
      'VolumeLevel',
      'EffectPulseF',
      'ModF',
      'BendTimePowX',
      'TrCenterWipeInSpark',
    ];

    for (const name of newNames) {
      it(`registers ${name}`, () => {
        expect(isRegistered(name)).toBe(true);
      });
    }
  });

  // ─── PulsingF ───

  describe('PulsingF', () => {
    it('produces values in 0-32768 range', () => {
      const node = parseTemplateString('PulsingF<Int<1000>>');
      const template = evaluateTemplate(node);
      const state = makeState(250);
      const effects = new EffectManager();

      template.run(state, effects);
      const value = template.getInteger(0);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(PROFFIE_MAX);
    });

    it('oscillates over time', () => {
      const node = parseTemplateString('PulsingF<Int<1000>>');
      const template = evaluateTemplate(node);
      const effects = new EffectManager();

      // At t=0 (sin(0) = 0, mapped to 0.5 * MAX)
      template.run(makeState(0), effects);
      const v0 = template.getInteger(0);

      // At t=250 (sin(pi/2) = 1, mapped to 1.0 * MAX)
      template.run(makeState(250), effects);
      const v250 = template.getInteger(0);

      // At t=750 (sin(3pi/2) = -1, mapped to 0.0)
      template.run(makeState(750), effects);
      const v750 = template.getInteger(0);

      // v250 should be near peak (32768), v750 should be near 0
      expect(v250).toBeGreaterThan(v0);
      expect(v750).toBeLessThan(v0);
    });

    it('has getChildren returning the speed arg', () => {
      const node = parseTemplateString('PulsingF<Int<1000>>');
      const template = evaluateTemplate(node);
      expect(template.getChildren().length).toBe(1);
    });
  });

  // ─── VolumeLevel ───

  describe('VolumeLevel', () => {
    it('is full: the preview has no volume control', () => {
      const node = parseTemplateString('VolumeLevel<>');
      const template = evaluateTemplate(node);
      const effects = new EffectManager();

      template.run(makeState(), effects);
      const value = template.getInteger(0);
      expect(value).toBe(PROFFIE_MAX);
    });

    it('has no children', () => {
      const node = parseTemplateString('VolumeLevel<>');
      const template = evaluateTemplate(node);
      expect(template.getChildren().length).toBe(0);
    });
  });

  // ─── EffectPulseF ───

  describe('EffectPulseF', () => {
    it('returns 0 when no effect is active', () => {
      const node = parseTemplateString('EffectPulseF<EFFECT_CLASH>');
      const template = evaluateTemplate(node);
      const effects = new EffectManager();

      template.run(makeState(), effects);
      const value = template.getInteger(0);
      expect(value).toBe(0);
    });
  });

  // ─── ModF ───

  describe('ModF', () => {
    it('computes modulo correctly', () => {
      // 10000 % 3000 = 1000
      const node = parseTemplateString('ModF<Int<10000>,Int<3000>>');
      const template = evaluateTemplate(node);
      const effects = new EffectManager();

      template.run(makeState(), effects);
      const value = template.getInteger(0);
      expect(value).toBe(10000 % 3000);
    });

    it('returns 0 when divisor is 0', () => {
      const node = parseTemplateString('ModF<Int<10000>,Int<0>>');
      const template = evaluateTemplate(node);
      const effects = new EffectManager();

      template.run(makeState(), effects);
      const value = template.getInteger(0);
      expect(value).toBe(0);
    });

    it('has getChildren returning both args', () => {
      const node = parseTemplateString('ModF<Int<10000>,Int<3000>>');
      const template = evaluateTemplate(node);
      expect(template.getChildren().length).toBe(2);
    });
  });

  // ─── BendTimePowX ───

  describe('BendTimePowX', () => {
    it('is a duration that a transition runs through unevenly', () => {
      // A power of 2 (65536 / 32768) starts slowly: a quarter done halfway.
      const tr = evaluateTemplate(parseTemplateString('TrFadeX<BendTimePowX<Int<500>,Int<65536>>>')!) as Transition;
      const effects = new EffectManager();
      tr.begin();
      tr.run(makeState(1000), effects);
      tr.run(makeState(1250), effects);
      expect(tr.getInteger(0)).toBeCloseTo(PROFFIE_MAX / 4, -2);
      tr.run(makeState(1501), effects);
      expect(tr.done).toBe(true);
    });

    it('has getChildren returning both args', () => {
      const node = parseTemplateString('BendTimePowX<Int<16384>,Int<16384>>');
      const template = evaluateTemplate(node);
      expect(template.getChildren().length).toBe(2);
    });
  });

  // ─── TrCenterWipeInSpark ───

  describe('TrCenterWipeInSpark', () => {
    const at = (ms: number) => {
      const tr = evaluateTemplate(parseTemplateString('TrCenterWipeInSpark<Rgb<255,255,255>,500>')!) as Transition;
      const effects = new EffectManager();
      tr.begin();
      tr.run(makeState(0), effects);
      tr.run(makeState(ms), effects);
      return tr;
    };

    it('wipes from the ends to the center', () => {
      const half = at(250);
      expect([0, 72, 143].map((led) => half.getInteger(led))).toEqual([PROFFIE_MAX, 0, PROFFIE_MAX]);
      expect(at(501).getInteger(72)).toBe(PROFFIE_MAX);
    });

    it('has a spark at the front', () => {
      const half = at(250);
      expect(Math.max(...Array.from({ length: 144 }, (_, led) => half.getColor(led).r))).toBeGreaterThan(50);
    });
  });
});
