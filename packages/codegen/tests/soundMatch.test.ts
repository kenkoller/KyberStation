import { describe, expect, it } from 'vitest';
import {
  generateStyleCode, readSoundMatch, SIGNATURE_IGNITIONS, SIGNATURE_RETRACTIONS, TRANSITION_MAPPINGS, validateStyleCode,
} from '../src/index.js';
import type { BladeConfig } from '../src/ASTBuilder.js';

const BASE = {
  baseColor: { r: 0, g: 0, b: 255 }, clashColor: { r: 255, g: 255, b: 255 },
  lockupColor: { r: 255, g: 200, b: 80 }, blastColor: { r: 255, g: 255, b: 255 },
  style: 'gradient', ignition: 'standard', retraction: 'standard',
  ignitionMs: 400, retractionMs: 800, shimmer: 0, ledCount: 132,
} as BladeConfig;
const code = (extra: object) =>
  generateStyleCode({ ...BASE, ...extra } as BladeConfig, { comments: false, minified: true }).replace(/\s/g, '');
const all = { ignition: true, retraction: true, blast: true, clash: true };

describe('matching the sound', () => {
  it('changes nothing unless asked', () => {
    for (const matchSound of [undefined, null, 'yes', {}, { ignition: 'true', blast: 1 }]) expect(code({ matchSound })).toBe(code({}));
    expect(readSoundMatch({ ...BASE, matchSound: { clash: true } })).toMatchObject({ clash: true, blast: false });
  });

  it('takes the sound, or the set time when the font has none', () => {
    const sound = 'WavLen<EFFECT_IGNITION>';
    expect(code({ matchSound: { ignition: true } }))
      .toContain(`InOutTrL<TrWipeX<Scale<IsLessThan<${sound},Int<100>>,${sound},Int<400>>>,TrWipeIn<800>`);
  });

  it('stretches every ignition and retraction without a fixed time left', () => {
    const ids = TRANSITION_MAPPINGS.map((m) => m as { ignitionIds?: string[] }).length;
    expect(ids).toBeGreaterThan(SIGNATURE_IGNITIONS.length);
    for (const [i, { id }] of SIGNATURE_IGNITIONS.entries()) {
      const retraction = SIGNATURE_RETRACTIONS[i % SIGNATURE_RETRACTIONS.length]!.id;
      const text = code({ ignition: id, retraction, matchSound: all });
      expect(validateStyleCode(text).errors, id).toEqual([]);
      const onOff = text.slice(text.indexOf('InOutTrL<'));
      expect(onOff, id).toContain('WavLen<EFFECT_IGNITION>');
      expect(onOff, id).toContain('WavLen<EFFECT_RETRACTION>');
      expect(onOff.match(/Tr(Fade|Wipe|WipeIn|Delay)<\d+>/), id).toBeNull();
    }
  });

  it('uses the sound of the blast that is showing, wherever it hit', () => {
    const text = code({ matchSound: { blast: true } });
    expect(text).not.toContain('BlastL<');
    expect(text).toMatch(/MultiTransitionEffectL<TrWaveX<Rgb<255,255,255>,Scale<IsLessThan<WavLen<>,.*EffectPosition<>>,EFFECT_BLAST>/);
    // EffectPosition<EFFECT_BLAST> would read memory nobody set.
    expect(text).not.toMatch(/EffectPosition<EFFECT/);
  });

  it('lets a clash fade with its sound under the flash', () => {
    expect(code({ matchSound: { clash: true } })).toMatch(/TransitionEffectL<TrConcat<TrInstant,.*?WavLen<>.*?,EFFECT_CLASH>,SimpleClashL</);
  });
});
