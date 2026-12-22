// ─── Round-Trip Tests ───
// Asserts that Config → AST → Code → AST → Config preserves the fields
// we commit to supporting. Scope widens phase-by-phase as the sprint lands.

import { describe, it, expect } from 'vitest';
import {
  roundTrip,
  assertFieldsRoundTrip,
  RT_PHASE0_FIELDS,
  RT_PHASE2_FIELDS,
  RT_PHASE3_FIELDS,
} from './helpers/roundTrip.js';
import { parseStyleCode, reconstructConfig } from '../src/index.js';
import type { BladeConfig } from '../src/index.js';

function makeConfig(overrides: Partial<BladeConfig> = {}): BladeConfig {
  return {
    baseColor: { r: 0, g: 0, b: 255 },
    clashColor: { r: 255, g: 255, b: 255 },
    lockupColor: { r: 255, g: 255, b: 0 },
    blastColor: { r: 255, g: 0, b: 0 },
    style: 'stable',
    ignition: 'standard',
    retraction: 'standard',
    ignitionMs: 300,
    retractionMs: 400,
    shimmer: 0,
    ledCount: 144,
    ...overrides,
  };
}

describe('round-trip: Config → AST → Code → AST → Config', () => {
  describe('Phase 0 field set (must pass today)', () => {
    it('preserves core fields for a stable blue blade', () => {
      const config = makeConfig();
      const result = roundTrip(config);
      expect(result.parseErrors).toEqual([]);
      assertFieldsRoundTrip(result, RT_PHASE0_FIELDS);
    });

    it('preserves core fields for a fire style', () => {
      const config = makeConfig({ style: 'fire' });
      const result = roundTrip(config);
      expect(result.parseErrors).toEqual([]);
      assertFieldsRoundTrip(result, RT_PHASE0_FIELDS);
      // `style: 'fire'` currently reconstructs from AudioFlicker detection —
      // asserting style separately so the diagnostic is clear if detection
      // regresses.
      expect(result.reconstructedConfig?.style).toBeDefined();
    });

    it('emits parseable code for every style the ASTBuilder supports', () => {
      // Non-exhaustive — checks that the forward→parse loop at least tokenizes.
      // Full style-by-style reconstruction is deferred to Phase 2.
      for (const style of ['stable', 'unstable', 'fire', 'pulse', 'gradient']) {
        const result = roundTrip(makeConfig({ style }));
        expect(
          result.parseErrors,
          `style=${style} produced parse errors: ${JSON.stringify(result.parseErrors)}`,
        ).toEqual([]);
      }
    });
  });

  describe('Phase 2 field set', () => {
    it('preserves ignition ID through round-trip', () => {
      for (const id of ['standard', 'spark', 'center', 'stutter', 'glitch']) {
        const config = makeConfig({ ignition: id });
        const result = roundTrip(config);
        expect(result.parseErrors).toEqual([]);
        expect(
          result.reconstructedConfig?.ignition,
          `ignition=${id} round-tripped as ${result.reconstructedConfig?.ignition}`,
        ).toBe(id);
      }
    });

    it('preserves retraction ID through round-trip', () => {
      for (const id of ['standard', 'fadeout', 'center']) {
        const config = makeConfig({ retraction: id });
        const result = roundTrip(config);
        expect(result.parseErrors).toEqual([]);
        expect(
          result.reconstructedConfig?.retraction,
          `retraction=${id} round-tripped as ${result.reconstructedConfig?.retraction}`,
        ).toBe(id);
      }
    });

    it('scroll comes back as standard — same ProffieOS output in both slots', () => {
      // ScrollIgnition draws exactly like StandardIgnition, so both emit
      // TrWipe (ignition) / TrWipeIn (retraction) and import as 'standard'.
      const result = roundTrip(makeConfig({ ignition: 'scroll', retraction: 'scroll' }));
      expect(result.parseErrors).toEqual([]);
      expect(result.reconstructedConfig?.ignition).toBe('standard');
      expect(result.reconstructedConfig?.retraction).toBe('standard');
    });

    it('preserves ignitionMs and retractionMs through a sweep', () => {
      for (const ms of [50, 100, 1000, 5000]) {
        const config = makeConfig({ ignitionMs: ms, retractionMs: ms });
        const result = roundTrip(config);
        expect(result.parseErrors).toEqual([]);
        expect(result.reconstructedConfig?.ignitionMs).toBe(ms);
        expect(result.reconstructedConfig?.retractionMs).toBe(ms);
      }
    });

    it('recovers clash / lockup / drag / lightning / melt colors by container', () => {
      const config = makeConfig({
        clashColor: { r: 10, g: 20, b: 30 },
        lockupColor: { r: 40, g: 50, b: 60 },
        dragColor: { r: 70, g: 80, b: 90 },
        lightningColor: { r: 100, g: 110, b: 120 },
        meltColor: { r: 130, g: 140, b: 150 },
        blastColor: { r: 200, g: 210, b: 220 },
      });
      const result = roundTrip(config);
      expect(result.parseErrors).toEqual([]);
      expect(result.reconstructedConfig?.clashColor).toEqual(config.clashColor);
      expect(result.reconstructedConfig?.lockupColor).toEqual(config.lockupColor);
      expect(result.reconstructedConfig?.dragColor).toEqual(config.dragColor);
      expect(result.reconstructedConfig?.lightningColor).toEqual(
        config.lightningColor,
      );
      expect(result.reconstructedConfig?.meltColor).toEqual(config.meltColor);
      expect(result.reconstructedConfig?.blastColor).toEqual(config.blastColor);
    });

    it('preserves all Phase 2 fields together for a representative config', () => {
      const config = makeConfig({
        style: 'fire',
        ignition: 'spark',
        retraction: 'fadeout',
        ignitionMs: 450,
        retractionMs: 650,
        clashColor: { r: 255, g: 200, b: 100 },
      });
      const result = roundTrip(config);
      expect(result.parseErrors).toEqual([]);
      assertFieldsRoundTrip(result, [
        ...RT_PHASE0_FIELDS,
        'ignition',
        'retraction',
        'ignitionMs',
        'retractionMs',
        'clashColor',
        'blastColor',
        'lockupColor',
      ]);
    });
  });

  describe('Phase 3 field set (ResponsiveLockupL emission)', () => {
    const TOLERANCE = 2 / 32768; // rounding noise from position→proffie→position

    it('preserves lockupPosition through round-trip', () => {
      for (const pos of [0, 0.25, 0.33, 0.5, 0.8, 1]) {
        const config = makeConfig({ lockupPosition: pos });
        const result = roundTrip(config);
        expect(result.parseErrors).toEqual([]);
        const recovered = result.reconstructedConfig?.lockupPosition;
        expect(
          recovered,
          `lockupPosition=${pos} did not recover: ${recovered}`,
        ).toBeDefined();
        expect(Math.abs((recovered ?? 0) - pos)).toBeLessThanOrEqual(TOLERANCE);
      }
    });

    it('preserves lockupRadius through round-trip', () => {
      for (const r of [0.05, 0.12, 0.3]) {
        const config = makeConfig({ lockupPosition: 0.5, lockupRadius: r });
        const result = roundTrip(config);
        expect(result.parseErrors).toEqual([]);
        const recovered = result.reconstructedConfig?.lockupRadius;
        expect(
          recovered,
          `lockupRadius=${r} did not recover: ${recovered}`,
        ).toBeDefined();
        expect(Math.abs((recovered ?? 0) - r)).toBeLessThanOrEqual(TOLERANCE);
      }
    });

    it('emits ResponsiveLockupL only when lockupPosition is set', () => {
      const without = roundTrip(makeConfig());
      expect(without.emittedCode).not.toContain('ResponsiveLockupL');
      expect(without.emittedCode).toContain('LockupTrL');

      const withSpatial = roundTrip(makeConfig({ lockupPosition: 0.5 }));
      expect(withSpatial.emittedCode).toContain('ResponsiveLockupL');
    });

    it('does not set lockupPosition when absent from emitted code', () => {
      const result = roundTrip(makeConfig());
      expect(result.reconstructedConfig?.lockupPosition).toBeUndefined();
      expect(result.reconstructedConfig?.lockupRadius).toBeUndefined();
    });
  });

  describe('Preon (v0.3.0)', () => {
    it('emits TransitionEffectL with EFFECT_PREON when preonEnabled is true', () => {
      const result = roundTrip(
        makeConfig({
          preonEnabled: true,
          preonColor: { r: 200, g: 100, b: 255 },
          preonMs: 400,
        }),
      );
      expect(result.parseErrors).toEqual([]);
      expect(result.emittedCode).toContain('TransitionEffectL');
      expect(result.emittedCode).toContain('EFFECT_PREON');
    });

    it('omits preon layer when preonEnabled is false/undefined', () => {
      const withoutPreon = roundTrip(makeConfig());
      expect(withoutPreon.emittedCode).not.toContain('EFFECT_PREON');
    });

    it('round-trips preon color and duration', () => {
      const config = makeConfig({
        preonEnabled: true,
        preonColor: { r: 123, g: 45, b: 67 },
        preonMs: 250,
      });
      const result = roundTrip(config);
      expect(result.reconstructedConfig?.preonEnabled).toBe(true);
      expect(result.reconstructedConfig?.preonColor).toEqual(config.preonColor);
      expect(result.reconstructedConfig?.preonMs).toBe(250);
    });
  });

  describe('Spatial blast (v0.3.0)', () => {
    const TOLERANCE = 2 / 32768;

    it('emits AlphaL<BlastL, Bump> when blastPosition is set', () => {
      const result = roundTrip(makeConfig({ blastPosition: 0.5 }));
      expect(result.parseErrors).toEqual([]);
      expect(result.emittedCode).toContain('AlphaL<');
      expect(result.emittedCode).toContain('BlastL<');
      expect(result.emittedCode).toContain('Bump<');
    });

    it('emits bare BlastL without Bump when blastPosition is absent', () => {
      const result = roundTrip(makeConfig());
      expect(result.emittedCode).toContain('BlastL<');
      expect(result.emittedCode).not.toContain('Bump<');
    });

    it('round-trips blastPosition across a sweep', () => {
      for (const pos of [0, 0.25, 0.5, 0.75, 1]) {
        const result = roundTrip(makeConfig({ blastPosition: pos }));
        expect(result.parseErrors).toEqual([]);
        const recovered = result.reconstructedConfig?.blastPosition;
        expect(recovered).toBeDefined();
        expect(Math.abs((recovered ?? 0) - pos)).toBeLessThanOrEqual(TOLERANCE);
      }
    });
  });

  describe('Spatial drag / melt / stab (v0.10.0)', () => {
    const TOLERANCE = 2 / 32768;

    it('emits AlphaL<LockupTrL<LOCKUP_DRAG>, Bump> when dragPosition is set', () => {
      const result = roundTrip(makeConfig({ dragPosition: 0.4, dragRadius: 0.2 }));
      expect(result.parseErrors).toEqual([]);
      expect(result.emittedCode).toContain('LOCKUP_DRAG');
      expect(result.emittedCode).toContain('AlphaL<');
      expect(result.emittedCode).toContain('Bump<');
    });

    it('round-trips dragPosition and dragRadius', () => {
      const config = makeConfig({ dragPosition: 0.33, dragRadius: 0.18 });
      const result = roundTrip(config);
      expect(result.reconstructedConfig?.dragPosition).toBeDefined();
      expect(
        Math.abs((result.reconstructedConfig?.dragPosition ?? 0) - 0.33),
      ).toBeLessThanOrEqual(TOLERANCE);
      expect(
        Math.abs((result.reconstructedConfig?.dragRadius ?? 0) - 0.18),
      ).toBeLessThanOrEqual(TOLERANCE);
    });

    it('emits AlphaL around melt lockup when meltPosition is set', () => {
      const result = roundTrip(makeConfig({ meltPosition: 0.6, meltRadius: 0.25 }));
      expect(result.parseErrors).toEqual([]);
      expect(result.emittedCode).toContain('LOCKUP_MELT');
      const idx = result.emittedCode.indexOf('AlphaL');
      expect(idx).toBeGreaterThanOrEqual(0);
    });

    it('round-trips meltPosition and meltRadius', () => {
      const result = roundTrip(
        makeConfig({ meltPosition: 0.7, meltRadius: 0.22 }),
      );
      expect(
        Math.abs((result.reconstructedConfig?.meltPosition ?? 0) - 0.7),
      ).toBeLessThanOrEqual(TOLERANCE);
      expect(
        Math.abs((result.reconstructedConfig?.meltRadius ?? 0) - 0.22),
      ).toBeLessThanOrEqual(TOLERANCE);
    });

    it('emits TransitionEffectL<..., EFFECT_STAB> when stabPosition is set', () => {
      const result = roundTrip(makeConfig({ stabPosition: 0.5, stabRadius: 0.25 }));
      expect(result.parseErrors).toEqual([]);
      expect(result.emittedCode).toContain('EFFECT_STAB');
    });

    it('round-trips stabPosition and stabRadius', () => {
      const result = roundTrip(
        makeConfig({ stabPosition: 0.5, stabRadius: 0.25 }),
      );
      expect(
        Math.abs((result.reconstructedConfig?.stabPosition ?? 0) - 0.5),
      ).toBeLessThanOrEqual(TOLERANCE);
      expect(
        Math.abs((result.reconstructedConfig?.stabRadius ?? 0) - 0.25),
      ).toBeLessThanOrEqual(TOLERANCE);
    });

    it('omits spatial drag/melt/stab when their position fields are unset', () => {
      const result = roundTrip(makeConfig());
      expect(result.reconstructedConfig?.dragPosition).toBeUndefined();
      expect(result.reconstructedConfig?.meltPosition).toBeUndefined();
      expect(result.reconstructedConfig?.stabPosition).toBeUndefined();
      expect(result.emittedCode).not.toContain('EFFECT_STAB');
    });
  });
});

describe('import confidence and recovery', () => {
  const base = (style: string, extra: Partial<BladeConfig> = {}) =>
    roundTrip(makeConfig({ style, ...extra })).reconstructedConfig!;

  it('is lower where another style prints the same shape', () => {
    expect(base('ember').confidence).toBeLessThan(base('fire').confidence);
    expect(base('torrent').confidence).toBeLessThan(base('rotoscope').confidence);
    expect(base('candle').confidence).toBeLessThan(base('stable').confidence);
  });

  it('recovers shimmer', () => {
    expect(base('stable', { shimmer: 0.35 }).shimmer).toBeCloseTo(0.35, 2);
    expect(base('stable', { shimmer: 0 }).shimmer).toBeUndefined();
  });

  it('still reads transitions exported before 2026-12', () => {
    const ids = (ignition: string, retraction: string) => {
      const { ast } = parseStyleCode(
        `StylePtr<Layers<Rgb<0,0,255>,InOutTrL<${ignition},${retraction}>>>()`,
      );
      const c = reconstructConfig(ast!);
      return [c.ignition, c.retraction];
    };
    const wipeIn = 'TrWipeIn<400>';
    expect(ids('TrConcat<TrWipe<100>,TrDelay<50>,TrWipe<100>>', wipeIn)[0]).toBe('stutter');
    expect(ids('TrConcat<TrFade<75>,TrDelay<37>,TrWipe<150>>', wipeIn)[0]).toBe('glitch');
    expect(ids('TrConcat<TrInstant,TrWipe<300>>', wipeIn)[0]).toBe('flash-fill');
    expect(ids('TrConcat<TrFade<60>,TrWipe<240>>', wipeIn)[0]).toBe('swing');
    expect(ids('TrWipe<300>', 'TrConcat<TrFade<60>,TrFade<340>>')[1]).toBe('flickerOut');
  });
});
