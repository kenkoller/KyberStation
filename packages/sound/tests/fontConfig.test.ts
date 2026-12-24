import { describe, expect, it } from 'vitest';
import { DEFAULT_FONT_SETTINGS, FONT_SETTINGS, mergeFontConfig, parseFontConfig, SWING_PRESETS, SwingModel, type FontSettings } from '../src/index.js';

describe('font settings files', () => {
  it('reads what ProffieOS reads', () => {
    const values = parseFontConfig('# SwingSensitivity=1\r\nswingsensitivity = 300\r\n  MaxSwingVolume=2.5 # loud\nVersion=2\nMaxSwingVolume=4\nend=1\nSwingSharpness=9\n');
    expect(Object.fromEntries(values)).toEqual({ swingsensitivity: 300, maxswingvolume: 4, version: 2 });
  });

  it('changes only the numbers it was given', () => {
    const own = '# Tuned by the maker\r\nVersion=2\r\n  swingSensitivity = 360   # low\r\nSomethingNew=7\r\n\r\n';
    expect(mergeFontConfig(own, { SwingSensitivity: 500, SwingSharpness: 1.25 })).toBe(
      '# Tuned by the maker\r\nVersion=2\r\n  swingSensitivity = 500   # low\r\nSomethingNew=7\r\nSwingSharpness=1.25\r\n\r\n',
    );
    expect(mergeFontConfig(own, {})).toBe(own);
  });

  it('puts new lines where ProffieOS still reads, and changes the line that counts', () => {
    expect(mergeFontConfig('endframe=2\nvolHum=3\nvolHum=4\nend=1\nvolHum=5\n', { volHum: 9, volEff: 8 })).toBe(
      'endframe=2\nvolHum=3\nvolHum=9\nvolEff=8\nend=1\nvolHum=5\n',
    );
  });

  it('starts a file and never writes exponents', () => {
    expect(mergeFontConfig(undefined, { ProffieOSSwingOverlap: 0.05, a: 0.0000001 })).toBe('ProffieOSSwingOverlap=0.05\na=0\n');
  });

  it('keeps every setting and preset inside its slider', () => {
    for (const s of Object.values(FONT_SETTINGS)) {
      expect(s.key).toMatch(/^[A-Za-z0-9_.]{1,32}$/);
      expect(s.defaultValue).toBeGreaterThanOrEqual(s.min);
      expect(s.defaultValue).toBeLessThanOrEqual(s.max);
    }
    for (const preset of SWING_PRESETS) {
      for (const [id, value] of Object.entries(preset.values)) {
        const { min, max } = FONT_SETTINGS[id as keyof FontSettings];
        expect(value).toBeGreaterThanOrEqual(min);
        expect(value).toBeLessThanOrEqual(max);
      }
    }
  });
});

describe('swing volumes', () => {
  // random() = 0: the first blend is 10 degrees away and the low sound is first.
  const model = (settings: Partial<FontSettings> = {}) => new SwingModel({ ...DEFAULT_FONT_SETTINGS, ...settings }, () => 0);
  const at = (speed: number, settings?: Partial<FontSettings>, ms = 1, steps = 3) => {
    const m = model(settings);
    let v = m.step(speed, 0);
    for (let i = 1; i < steps; i++) v = m.step(speed, ms / 1000);
    return v;
  };

  it('is silent below the threshold', () => {
    expect(at(19)).toMatchObject({ low: 0, high: 0, hum: 1 });
  });

  it('follows ProffieOS at half and at full sensitivity', () => {
    const half = at(225);
    const mix = 0.5 ** 1.75;
    expect(half.low + half.high).toBeCloseTo(3 * mix, 5);
    expect(half.hum).toBeCloseTo(1 - 0.75 * mix, 5);
    const full = at(900);
    expect(full.low + full.high).toBeCloseTo(3, 5);
    expect(full.hum).toBeCloseTo(0.25, 5);
  });

  it('blends from one sound to the other as the blade turns', () => {
    // The first blend spans -12.5 to 32.5 degrees, the next one 110 to 270.
    const m = model();
    const turn = (degrees: number) => m.step(450, degrees / 450);
    for (let i = 0; i < 3; i++) m.step(450, 0);
    expect(turn(0).low).toBeCloseTo((3 * 12.5) / 45, 5);
    expect(turn(20).low).toBeCloseTo((3 * 32.5) / 45, 5);
    expect(turn(20)).toMatchObject({ high: 0 });
    // Now 40 degrees in; the high sound leads and blends from 110 on.
    expect(turn(20).low).toBeCloseTo(3, 5);
    expect(turn(130).high).toBeCloseTo(3 * 0.5, 5);
  });

  it('ends a swing below nine tenths of the threshold and takes the next pair', () => {
    const m = model({ threshold: 100 });
    for (let i = 0; i < 3; i++) m.step(100, 0.01);
    expect(m.step(85, 0.01).nextPair).toBe(false);
    m.step(85, 0.01);
    expect(m.step(85, 0.01)).toMatchObject({ nextPair: true, hum: 1, low: 0, high: 0 });
  });

  it('plays an extra sound once per swing, and the swing steps back for it', () => {
    const m = model({ accentSpeed: 300 });
    m.hasAccents = true;
    for (let i = 0; i < 2; i++) m.step(450, 0);
    const started = m.step(450, 0);
    expect(started.accent).toBeCloseTo(2, 5);
    expect(started.low + started.high).toBeCloseTo(3 - 3 * 0.2 * 2, 5);
    expect(m.step(450, 0, 0.9).startAccent).toBe(false);
    for (let i = 0; i < 3; i++) m.step(150, 0);
    m.step(450, 0);
    expect(m.step(450, 0).startAccent).toBe(true);
  });

  it('a font with single swing sounds only plays them from its own speed on', () => {
    const m = model();
    m.hasPairs = false;
    m.hasAccents = true;
    for (let i = 0; i < 3; i++) expect(m.step(240, 0)).toMatchObject({ startAccent: false, hum: 1 });
    m.step(300, 0);
    m.step(300, 0);
    expect(m.step(300, 0, 0.1)).toMatchObject({ accent: 2, low: 0, high: 0, hum: 1 });
  });

  it('has no extra sound without the files or the setting', () => {
    expect(at(900, { accentSpeed: 300 }).startAccent).toBe(false);
  });
});
