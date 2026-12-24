import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { BladeConfig } from '@kyberstation/engine';
import {
  CODE_SNIPPETS,
  MAX_CODE_LENGTH,
  PACES,
  TRANSITION_MAPPINGS,
  checkCode,
  codeHelp,
  codeTemplates,
  finishedCode,
  formatCode,
  generateStyleCode,
  placeAt,
  placeSnippet,
  unreliableForms,
} from '../src/index.js';

/** The problems of some code as [the marked text, the message]. */
const wrong = (code: string) => checkCode(code).problems.map((p) => [code.slice(p.start, p.end), p.message]);
const bare = (code: string) => code.replace(/\s+/g, '');

const config = (extra: Partial<BladeConfig> = {}): BladeConfig => ({
  baseColor: { r: 0, g: 140, b: 255 }, clashColor: { r: 255, g: 255, b: 255 }, lockupColor: { r: 255, g: 200, b: 80 },
  blastColor: { r: 255, g: 255, b: 255 }, style: 'stable', ignition: 'standard', retraction: 'standard',
  ignitionMs: 300, retractionMs: 800, shimmer: 0.1, ledCount: 144, ...extra,
});

describe('checkCode', () => {
  it('counts values', () => {
    expect(wrong('AlphaL<Red,Mult<Int<1>,Int<2>,Int<3>>>')).toEqual([['Int<3>', 'Mult takes 2 values, this has 3.']]);
    expect(wrong('AlphaL<Red>')).toEqual([['AlphaL', 'AlphaL takes 2 values, this has 1. The next one is a function.']]);
  });

  it('suggests a name for a typo, and lets own templates pass as such', () => {
    const { problems } = checkCode('AudioFliker<Red,Blue>');
    expect(problems).toMatchObject([{ message: 'ProffieOS has no AudioFliker. Did you mean AudioFlicker?', fix: 'AudioFlicker', unknownName: true }]);
    expect(checkCode('Mix<Int<1>,Red,Blu>').problems[0]?.fix).toBe('Blue');
  });

  it('finds the bracket that is missing', () => {
    expect(wrong('StylePtr<Layers<Red,AlphaL<Blue,Int<3>,InOutTrL<TrWipe<300>,TrWipeIn<500>>>>()')[0]).toEqual([
      'AlphaL<Blue,Int<3>', expect.stringContaining('AlphaL should end here: a > is missing after this.'),
    ]);
    expect(wrong('Mix<Int<1>,Red,Blue')).toEqual([['Mix<', 'The < after Mix is never closed.']]);
    expect(wrong('Red>')).toEqual([['>', 'This > closes nothing. Take it out.']]);
  });

  it('knows what kind of value a place takes', () => {
    expect(checkCode('Mix<4,Red,Blue>').problems[0]).toMatchObject({ fix: 'Int<4>' });
    expect(wrong('AlphaL<Red,SwingSpeed<Int<400>>>')).toEqual([['Int', 'This place needs a plain number: write 400, without Int<>.']]);
    expect(wrong('AlphaL<Red,TrFade<300>>')[0]?.[1]).toContain('TrFade is a transition');
    expect(wrong('LockupTrL<Red,TrInstant,TrInstant,LOCKUP_DRAG>')[0]?.[1]).toContain('SaberBase::LOCKUP_DRAG');
    expect(wrong('SwingSpeed<400>')[0]?.[1]).toContain('A style has to be a color');
    expect(checkCode('AlphaL<Red,BladeAngle>').problems[0]?.fix).toBe('BladeAngle<>');
  });

  it('reports a wrong character once, not everything around it', () => {
    expect(wrong('AlphaL<Red,Int<20+30>>')).toEqual([['+', expect.stringContaining('can’t do sums')]]);
    expect(wrong('Layers<Red Blue>')).toEqual([['d', 'A comma is missing before Blue.']]);
  });

  it('points a whole config file to the importer', () => {
    expect(wrong('#define NUM_BLADES 1\nPreset presets[] = {')[0]?.[1]).toContain('whole config file');
  });

  it('survives anything', () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const bits = ['<', '>', ',', '(', ')', 'Mix', 'Int', '5', '-', '::', '//', '/*', '\n', '"', 'Red', ' ', 'é', '.', '0x', '${', '`'];
    for (let i = 0; i < 3000; i++) {
      let code = '';
      for (let j = random() * 40; j > 0; j--) code += bits[Math.floor(random() * bits.length)];
      for (const p of checkCode(code).problems) {
        expect(p.start).toBeLessThanOrEqual(p.end);
        expect(p.end).toBeLessThanOrEqual(code.length);
      }
      formatCode(code);
      placeAt(code, code.length);
    }
    expect(checkCode('Mix<'.repeat(10_000)).problems).toHaveLength(1);
    expect(checkCode('a'.repeat(MAX_CODE_LENGTH + 1)).problems).toHaveLength(1);
    expect(formatCode('Mix<'.repeat(10_000)).length).toBeLessThan(50_000);
  });
});

describe('real styles', () => {
  const folder = join(__dirname, 'fixtures');
  const golden = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.cpp'));

  it('has nothing to say about the golden styles, and formatting keeps them', () => {
    let read = 0;
    for (const file of golden) {
      const code = readFileSync(join(folder, file), 'utf8');
      if (!/^\s*(\/\/[^\n]*\n\s*)*Style\w*Ptr</.test(code)) continue;
      read++;
      expect(wrong(code), file).toEqual([]);
      const tidy = formatCode(code);
      expect(bare(tidy), file).toBe(bare(code));
      expect(formatCode(tidy), file).toBe(tidy);
    }
    expect(read).toBeGreaterThan(10);
  });

  it('has nothing to say about any ignition or retraction at any pace', () => {
    const ids = (kind: string) => TRANSITION_MAPPINGS.filter((m) => m.kind === kind || m.kind === 'both').map((m) => m.id);
    const easings = PACES.map(({ id }) => ({ type: 'preset' as const, name: id }));
    for (const [i, ignition] of ids('ignition').entries()) {
      for (const ignitionEasing of easings) {
        const retraction = ids('retraction')[i % ids('retraction').length]!;
        const code = generateStyleCode(config({ ignition, retraction, ignitionEasing, retractionEasing: ignitionEasing }), { comments: false });
        expect(wrong(code), `${ignition}, ${retraction}, ${ignitionEasing.name}`).toEqual([]);
      }
    }
  });
});

describe('unreliableForms', () => {
  const forms = (code: string) => unreliableForms(checkCode(code).root);

  it('names what can miss its effect, and nothing else', () => {
    expect(forms('StylePtr<Layers<Blue,AlphaL<White,Bump<EffectPosition<EFFECT_BLAST>,Scale<TimeSinceEffect<EFFECT_BLAST>,Int<0>,Int<9>>>>>>()'))
      .toEqual(['EffectPosition<EFFECT_BLAST>', 'TimeSinceEffect<EFFECT_BLAST>']);
    expect(forms('StylePtr<Layers<Blue,TransitionEffectL<TrConcat<TrInstant,AlphaL<White,Bump<EffectPosition<>>>,TrFade<300>>,EFFECT_BLAST>>>()')).toEqual([]);
    expect(forms('StylePtr<Layers<Blue,InOutTrL<TrWipeX<WavLen<EFFECT_IGNITION>>,TrWipeInX<WavLen<EFFECT_RETRACTION>>>>>()')).toEqual([]);
  });

  it('has nothing to say about our own snippets', () => {
    for (const snippet of CODE_SNIPPETS) expect(forms(snippet.code), snippet.id).toEqual([]);
  });
});

describe('finishedCode', () => {
  const finish = (code: string) => finishedCode(code, checkCode(code).root!);
  it('adds what config.h needs and drops what it was copied with', () => {
    expect(finish('Red')).toBe('StylePtr<Red>()');
    expect(finish('StylePtr<Red>')).toBe('StylePtr<Red>()');
    expect(finish('// mine\nStylePtr<Red>(),\n')).toBe('// mine\nStylePtr<Red>()');
  });
});

describe('snippets and help', () => {
  const base = CODE_SNIPPETS.find((s) => s.id === 'steady')!.code;
  it('are all right, on their own and in place', () => {
    for (const s of CODE_SNIPPETS) {
      const cursor = s.kind === 'color' ? base.indexOf('Rgb<') : s.kind === 'transition' ? base.indexOf('TrWipe<') : 0;
      const code = s.kind === 'function' ? 'AlphaL<Red,Int<5>>' : base;
      const place = placeSnippet(code, s.kind === 'function' ? code.indexOf('5') : cursor, s);
      expect(place, s.id).not.toBeNull();
      expect(wrong(code.slice(0, place!.start) + place!.text + code.slice(place!.end)), s.id).toEqual([]);
    }
  });

  it('puts a layer under the one that lights up, and wraps a style without layers', () => {
    const layer = CODE_SNIPPETS.find((s) => s.kind === 'layer')!;
    expect(base.slice(placeSnippet(base, 0, layer)!.start)).toMatch(/^InOutTrL/);
    expect(placeSnippet('StylePtr<Red>()', 0, layer)?.text).toMatch(/^Layers<Red, /);
  });

  it('explains most templates', () => {
    const names = codeTemplates().map((t) => t.name);
    expect(names.length).toBeGreaterThan(200);
    expect(names.filter(codeHelp).length / names.length).toBeGreaterThan(0.75);
  });
});

describe('code written in Live code', () => {
  it('is exported as it is, and says where it comes from', () => {
    const importedRawCode = 'StylePtr<Red>()';
    const out = generateStyleCode(config({ importedRawCode, importedSource: 'Live code', importedAt: 0 }));
    expect(out).toContain('// Written in Live code');
    expect(out.endsWith(importedRawCode)).toBe(true);
    expect(out).not.toContain('Imported from');
    expect(generateStyleCode(config({ importedRawCode, importedSource: 'a.h, edited in Live code' }))).toContain('// Imported from a.h, edited in Live code');
  });
});
