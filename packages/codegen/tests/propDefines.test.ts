import { describe, it, expect } from 'vitest';
import { buildConfigFile, requiredPropDefines, splicePresetsIntoConfig } from '../src/index.js';
import type { BladeConfig, ConfigOptions, PresetEntry } from '../src/index.js';

const preset = (style: string): PresetEntry => ({
  fontName: 'font',
  presetName: style,
  styleCodes: ['StyleNormalPtr<Blue,White,300,500>()'],
  propDefines: requiredPropDefines({ style } as BladeConfig),
});

const build = (styles: string[], options: Partial<ConfigOptions> = {}) =>
  buildConfigFile({
    boardType: 'proffieboard_v3',
    propFile: 'saber_fett263_buttons.h',
    numBlades: 1,
    numButtons: 2,
    volume: 1500,
    clashThresholdG: 3,
    maxClashStrength: 200,
    fett263Defines: ['FETT263_TWIST_ON', 'FETT263_MULTI_PHASE', 'FETT263_SAVE_CHOREOGRAPHY'],
    presets: styles.map(preset),
    bladeConfig: [{ type: 'ws281x', ledCount: 144, pin: 'bladePin', colorOrder: 'Color8::GRB', powerPins: ['bladePowerPin2'] }],
    ...options,
  });

const defines = (config: string) => [...config.matchAll(/^#define (FETT263_\S+)/gm)].map((m) => m[1]);

describe('special abilities in config.h', () => {
  it('leaves other designs alone', () => {
    expect(defines(build(['stable', 'combo']))).toEqual(['FETT263_TWIST_ON', 'FETT263_MULTI_PHASE', 'FETT263_SAVE_CHOREOGRAPHY']);
    expect(build(['stable'])).not.toContain('SPECIAL_ABILITIES');
    // Switched on by hand, it still replaces the defaults it can't be built with.
    const byHand = build(['stable'], { fett263Defines: ['FETT263_MULTI_PHASE', 'FETT263_TWIST_ON', 'FETT263_SPECIAL_ABILITIES'] });
    expect(defines(byHand)).toEqual(['FETT263_TWIST_ON', 'FETT263_SPECIAL_ABILITIES']);
    expect(byHand).toContain("MULTI_PHASE is left out: it can't be combined with FETT263_SPECIAL_ABILITIES.");
  });

  it('Two Spells brings the define once, in place of the two it conflicts with, and says so', () => {
    const config = build(['stable', 'twoSpells', 'twoSpells']);
    expect(defines(config)).toEqual(['FETT263_TWIST_ON', 'FETT263_SPECIAL_ABILITIES']);
    expect(config).toMatch(/\/\/ FETT263_MULTI_PHASE is left out/);
    expect(config).toMatch(/\/\/ FETT263_SAVE_CHOREOGRAPHY is left out/);
  });

  it('is not repeated when the config already has it, and appears when it has no defines at all', () => {
    expect(defines(build(['twoSpells'], { fett263Defines: ['FETT263_SPECIAL_ABILITIES'] }))).toEqual(['FETT263_SPECIAL_ABILITIES']);
    expect(defines(build(['twoSpells'], { fett263Defines: undefined }))).toEqual(['FETT263_SPECIAL_ABILITIES']);
  });

  it('is not defined for another prop, and the file says what that means', () => {
    const config = build(['twoSpells'], { propFile: 's3button_config.h', fett263Defines: undefined });
    expect(config).not.toContain('#define FETT263_SPECIAL_ABILITIES');
    expect(config).toContain('With this prop its special abilities do nothing.');
  });

  it('is not added for imported code, which the app exports as it is', () => {
    expect(requiredPropDefines({ style: 'twoSpells', importedRawCode: 'x' } as unknown as BladeConfig)).toBeUndefined();
  });
});

describe('special abilities in a pasted config.h', () => {
  const pasted = (extra: string) => build(['stable'], { fett263Defines: [extra] });
  const splice = (config: string, style: string) => splicePresetsIntoConfig(config, [preset(style)]);

  it('adds the define under CONFIG_TOP', () => {
    const out = splice(pasted('FETT263_TWIST_ON'), 'twoSpells');
    expect(out).toContain('#ifdef CONFIG_TOP\n#define FETT263_SPECIAL_ABILITIES\n');
    expect(defines(out)).toEqual(['FETT263_SPECIAL_ABILITIES', 'FETT263_TWIST_ON']);
  });

  it("keeps the user's own conflicting define and explains", () => {
    const out = splice(pasted('FETT263_MULTI_PHASE'), 'twoSpells');
    expect(defines(out)).toEqual(['FETT263_MULTI_PHASE']);
    expect(out).toContain('// A preset here needs FETT263_SPECIAL_ABILITIES. To use it, replace FETT263_MULTI_PHASE with it.');
  });

  it('is not fooled by a define that is commented out', () => {
    expect(defines(splice(pasted('FETT263_TWIST_ON').replace('#ifdef CONFIG_TOP', '// #define FETT263_MULTI_PHASE\n#ifdef CONFIG_TOP'), 'twoSpells'))).toContain('FETT263_SPECIAL_ABILITIES');
  });

  it('changes nothing else for other styles', () => {
    expect(splice(pasted('FETT263_MULTI_PHASE'), 'combo')).not.toContain('SPECIAL_ABILITIES');
  });
});
