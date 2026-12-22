// ─── Fett263 Edit Mode: RgbArg<ARG, …> placement ───
//
// The Edit Mode menu writes ProffieOS's own argument numbers
// (styles/edit_mode.h), so each color has to sit under its own constant.

import { describe, it, expect } from 'vitest';
import { evaluateTemplateString } from '@kyberstation/template-eval';
import { buildAST, EditArgManager, emitCode, parseStyleCode, validateAST } from '../src/index.js';
import type { BladeConfig, StyleNode } from '../src/index.js';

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
  } as BladeConfig;
}

function layersOf(config: BladeConfig): StyleNode[] {
  return buildAST(config, { editMode: true }).args[0]!.args;
}

const code = (node: StyleNode) => emitCode(node, { minified: true });

describe('Edit Mode arguments', () => {
  it('wraps every use of the base color', () => {
    const base = code(layersOf(makeConfig())[0]!);
    expect(base.match(/Rgb<0,0,255>/g)!.length).toBeGreaterThan(1);
    expect(base.match(/RgbArg<BASE_COLOR_ARG,Rgb<0,0,255>>/g)).toHaveLength(
      base.match(/Rgb<0,0,255>/g)!.length,
    );
  });

  it('goes by role, so equal colors keep separate arguments', () => {
    const red = { r: 255, g: 0, b: 0 };
    const all = code(
      buildAST(
        makeConfig({
          baseColor: red,
          clashColor: red,
          lockupColor: red,
          blastColor: red,
          dragColor: red,
          lightningColor: red,
          meltColor: red,
          preonEnabled: true,
          preonColor: red,
        }),
        { editMode: true },
      ),
    );
    for (const arg of ['BASE', 'BLAST', 'CLASH', 'LOCKUP', 'DRAG', 'LB', 'STAB', 'PREON']) {
      expect(all, arg).toContain(`RgbArg<${arg}_COLOR_ARG,Rgb<255,0,0>>`);
    }
    // No red left outside an RgbArg.
    expect(all.replace(/RgbArg<\w+,Rgb<255,0,0>>/g, '')).not.toContain('Rgb<255,0,0>');
  });

  it('keeps the argument when the layer has a position', () => {
    const all = code(
      buildAST(makeConfig({ blastPosition: 0.5, lockupPosition: 0.5 }), { editMode: true }),
    );
    expect(all).toContain('RgbArg<BLAST_COLOR_ARG,Rgb<255,0,0>>');
    expect(all).toContain('RgbArg<LOCKUP_COLOR_ARG,Rgb<255,255,0>>');
  });

  it('validates, parses, and evaluates in Hardware Preview', () => {
    const ast = buildAST(makeConfig(), { editMode: true });
    expect(validateAST(ast).errors).toEqual([]);
    const text = code(ast);
    expect(code(parseStyleCode(text).ast!)).toBe(text);
    expect(() => evaluateTemplateString(text)).not.toThrow();
  });
});

describe('EditArgManager', () => {
  it('assigns the numbers of ProffieOS enum ArgumentName', () => {
    const manager = new EditArgManager();
    const expected = {
      baseColor: 1,
      gradientEnd: 2,
      blastColor: 9,
      clashColor: 10,
      lockupColor: 11,
      dragColor: 13,
      lightningColor: 15,
      meltColor: 16,
      stabColor: 16,
      preonColor: 22,
    };
    for (const [key, index] of Object.entries(expected)) {
      expect(manager.getColorArgIndex(key), key).toBe(index);
    }
  });

  it('allocates its own arguments after the last ProffieOS one (38)', () => {
    expect(new EditArgManager().allocateIntArg('Speed').index).toBe(39);
  });
});
