// Part of a blade, the other blades of a saber, and the light in the crystal:
// what is exported for each, and that nothing changes for a plain saber.
import { describe, expect, it } from 'vitest';
import { litPartOf as engineLitPart } from '../../engine/src/litPart';
import {
  bladeStyleCode, checkCode, CRYSTAL_LOOKS, crystalLookOf, generateStyleCode, LONGEST_DELAY_MS, litPartOf, otherBladesDelay,
  parseStyleCode, reconstructConfig, SHORTEST_LIT_PART, shortenCode, splitShortened, validateStyleCode,
} from '../src/index.js';
import type { BladeConfig, BladeUse } from '../src/index.js';

const red = { r: 255, g: 0, b: 0 };
const BASE = {
  baseColor: { r: 0, g: 0, b: 255 }, clashColor: { r: 255, g: 255, b: 255 },
  lockupColor: { r: 255, g: 200, b: 80 }, blastColor: { r: 255, g: 255, b: 255 },
  style: 'stable', ignition: 'standard', retraction: 'standard',
  ignitionMs: 400, retractionMs: 700, shimmer: 0, ledCount: 132,
} as BladeConfig;
const of = (extra: object) => ({ ...BASE, ...extra }) as BladeConfig;
const bare = (code: string) => code.replace(/\s/g, '');
const code = (extra: object = {}) => bare(generateStyleCode(of(extra), { comments: false }));
const on = (use: BladeUse, extra: object = {}, leds = 12) => bare(bladeStyleCode(of(extra), use, leds, { comments: false }));

/** The code can be exported: our own checks have nothing to say about it. */
function fine(text: string) {
  expect(validateStyleCode(text).errors ?? []).toEqual([]);
  expect(checkCode(text).problems).toEqual([]);
}

describe('part of the blade', () => {
  it('adds nothing when a design uses all of it', () => {
    for (const litPart of [undefined, 1, 0.999, 3, NaN]) expect(code({ litPart })).toBe(code());
  });

  it('squeezes the whole style into the part and leaves the rest black', () => {
    const half = code({ litPart: 0.5 });
    const inside = code().slice('StylePtr<'.length, -'>()'.length);
    expect(half).toBe(`StylePtr<Layers<Black,AlphaL<Remap<Scale<RampF,Int<0>,Int<65536>>,${inside}>,LinearSectionF<Int<0>,Int<32768>>>>>()`);
    fine(half);
  });

  it('means the same to the engine', () => {
    for (const litPart of [undefined, 0, 0.1, 0.2, 0.55, 0.994, 0.995, 1, 2, -1, NaN, '0.5']) {
      const design = { litPart } as { litPart?: number };
      expect(litPartOf(design)).toBe(engineLitPart(design));
    }
    expect(litPartOf({ litPart: 0.01 })).toBe(SHORTEST_LIT_PART);
  });

  it('works for a design that only exists as code, comments and all', () => {
    const own = 'StylePtr<Layers<Red, // the blade\nInOutTrL<TrWipe<300>,TrWipeIn<500>> // on and off\n>>()';
    const short = shortenCode(own, 0.4)!;
    fine(short);
    expect(splitShortened(short)).toEqual({ code: expect.stringContaining('InOutTrL<TrWipe<300>,TrWipeIn<500>>'), part: 0.4 });
    expect(shortenCode(own, 1)).toBe(own);
    expect(shortenCode('StyleNormalPtr<Red,White,300,800>()', 0.5)).toBeNull();
    const said = generateStyleCode(of({ importedRawCode: 'StyleNormalPtr<Red,White,300,800>()', litPart: 0.5 }), {});
    expect(said).toContain('uses the whole blade');
  });

  it('is read back when the code is pasted in', () => {
    for (const litPart of [0.2, 0.37, 0.5, 0.9]) {
      const { ast } = parseStyleCode(code({ litPart }));
      const back = reconstructConfig(ast!);
      expect(back.litPart).toBe(litPart);
      expect(back).toMatchObject({ baseColor: BASE.baseColor, ignition: 'standard', ignitionMs: 400, retractionMs: 700 });
    }
    expect(reconstructConfig(parseStyleCode(code()).ast!).litPart).toBeUndefined();
    expect(splitShortened(code())).toBeNull();
  });
});

describe('the other blades', () => {
  it('copy the main blade, each for its own number of LEDs', () => {
    expect(on('second')).toBe(code());
    expect(on('side')).toBe(code());
    // Stripes are as wide as the blade is long.
    expect(on('side', { style: 'prism' })).toBe(code({ style: 'prism', ledCount: 12 }));
    expect(on('side', { style: 'prism' })).not.toBe(code({ style: 'prism' }));
  });

  it('can have a color of their own, in every phase', () => {
    const extra = { otherBlades: { color: red }, phases: [{ id: 'a', look: { baseColor: BASE.baseColor } }, { id: 'b', look: { baseColor: { r: 0, g: 255, b: 0 } } }] };
    expect(on('side', extra)).toContain('Rgb<255,0,0>');
    expect(on('side', extra)).not.toMatch(/Rgb<0,0,255>|Rgb<0,255,0>/);
    expect(on('main', extra, 132)).toBe(code(extra));
  });

  it('can wait for the main blade', () => {
    expect(otherBladesDelay(of({ otherBlades: { afterMain: true, delayMs: 50 } }))).toBe(400);
    expect(otherBladesDelay(of({ otherBlades: { delayMs: 99999 } }))).toBe(LONGEST_DELAY_MS);
    expect(otherBladesDelay(of({ otherBlades: { delayMs: -5 } }))).toBe(0);
    const late = on('side', { otherBlades: { afterMain: true } });
    expect(late).toMatch(/^StylePtr<IgnitionDelay<400,Layers<.*>>\(\)$/);
    fine(late);
    expect(on('main', { otherBlades: { afterMain: true } }, 132)).toBe(code());
  });

  it('only the ends of a staff use part of their length', () => {
    expect(on('second', { litPart: 0.5 }, 132)).toBe(code({ litPart: 0.5 }));
    for (const use of ['side', 'crystal', 'accent', 'pommel'] as const) expect(on(use, { litPart: 0.5 })).toBe(code());
  });
});

describe('the crystal', () => {
  it('copies the blade until it has a look, also for a name from the future', () => {
    expect(on('crystal')).toBe(code());
    expect(on('crystal', { crystal: { look: 'sparkle' } })).toBe(code());
    expect(crystalLookOf(of({ crystal: { look: 'blade', always: true } })).always).toBe(false);
  });

  it('has code we can export for every look, in the color that was picked', () => {
    for (const { id } of CRYSTAL_LOOKS.filter((l) => l.id !== 'blade')) {
      const own = on('crystal', { crystal: { look: id, color: red } });
      fine(own);
      expect(own).toContain(id === 'off' ? 'StylePtr<Black>' : 'Rgb<255,0,0>');
      // It goes dark with the saber: nothing without an InOutTrL would.
      if (id !== 'off') expect(own).toContain('InOutTrL<TrFade<300>,TrFade<500>>');
      const always = on('crystal', { crystal: { look: id, color: red, always: true } });
      fine(always);
      expect(always).not.toContain('InOutTrL');
    }
  });

  it('takes the color of the blade when it has none', () => {
    expect(on('crystal', { crystal: { look: 'steady' } })).toContain('Rgb<0,0,255>');
  });
});
