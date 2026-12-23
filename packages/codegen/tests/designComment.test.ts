import { describe, expect, it } from 'vitest';
import { buildConfigFile, designComment, generateStyleCode, parseStyleCode, readDesigns } from '../src/index.js';
import type { BladeConfig } from '../src/index.js';

const config = {
  name: 'Tricky */ "name" // \\ {}',
  baseColor: { r: 0, g: 100, b: 255 },
  clashColor: { r: 255, g: 255, b: 255 },
  lockupColor: { r: 255, g: 200, b: 50 },
  blastColor: { r: 255, g: 255, b: 200 },
  style: 'neutron',
  ignition: 'standard',
  retraction: 'standard',
  ignitionMs: 300,
  retractionMs: 500,
  shimmer: 0.1,
  ledCount: 144,
} as BladeConfig;
const code = generateStyleCode(config, { comments: false });
const pasted = `${code}\n${designComment(config, code)}`;

describe('design comments', () => {
  it('bring back the exact design', () => {
    expect(readDesigns(pasted).designFor(code)).toEqual(config);
  });

  it('are one valid C++ comment that the parser ignores', () => {
    const comment = designComment(config, code)!;
    expect(comment.indexOf('*/')).toBe(comment.length - 2);
    expect(parseStyleCode(pasted).ast).toEqual(parseStyleCode(code).ast);
    expect(readDesigns(pasted).code.trim()).toBe(code);
  });

  it('survive new spacing but not an edit', () => {
    const { designFor } = readDesigns(pasted);
    expect(designFor(` ${code.replace(/\s+/g, '')}, // copied`)).toEqual(config);
    expect(designFor(code.replace('300', '301'))).toBeUndefined();
  });

  it('go next to each preset in config.h', () => {
    const file = buildConfigFile({
      boardType: 'proffieboard_v3', numBlades: 1, numButtons: 2, volume: 1000, clashThresholdG: 3,
      presets: [{ fontName: 'font', styleCodes: [code], presetName: 'One', design: designComment(config, code) }],
      bladeConfig: [{ type: 'ws281x', ledCount: 144, pin: 'bladePin', colorOrder: 'Color8::GRB', powerPins: ['bladePowerPin2'] }],
    });
    expect(readDesigns(file).designFor(code)).toEqual(config);
  });

  it('are left out for imported code', () => {
    expect(designComment({ ...config, importedRawCode: code }, code)).toBeUndefined();
  });

  it('ignore damaged comments', () => {
    const { designFor, code: rest } = readDesigns(pasted.replace('"style":', '"style"'));
    expect(designFor(code)).toBeUndefined();
    expect(rest.trim()).toBe(code);
  });
});
