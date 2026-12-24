import { describe, expect, it } from 'vitest';
import {
  otherBladeNumbers, profileToConfigOptions, SABERS89_V3_9, saberBlades, separateBlades, setupProblems, sharesPower, STOCK_PROFFIEBOARD_V3, WIRINGS,
  type SaberSetup, type SaberShape,
} from '../src/index.js';

const stock = STOCK_PROFFIEBOARD_V3;
const brief = (setup: SaberSetup, profile = stock) =>
  saberBlades(profile, setup).map((b) => `${b.use} ${b.leds} ${b.dataPin} ${b.powerPins.map((p) => p.slice(-1)).join('+')}${b.part ? ` ${b.part.first}-${b.part.last}/${b.part.of}${b.part.reverse ? ' back' : ''}` : ''}`);

describe('the blades of a saber', () => {
  it('leaves the maker’s wiring alone when nothing was added', () => {
    expect(brief({})).toEqual(['main 144 bladePin 2+3']);
    expect(brief({ mainLeds: 132 }, SABERS89_V3_9)).toEqual(['main 132 bladePin 2+3', 'crystal 30 blade2Pin 4+5']);
  });

  it('gives a staff’s second blade a free data wire and free power pads', () => {
    expect(brief({ mainLeds: 132, layout: { shape: 'staff' } })).toEqual(['main 132 bladePin 2+3', 'second 132 blade2Pin 4+5']);
    // The crystal already has Data 2 and pads 4 and 5 here.
    expect(brief({ mainLeds: 132, layout: { shape: 'staff', otherLeds: 108 } }, SABERS89_V3_9)).toEqual([
      'main 132 bladePin 2+3', 'crystal 30 blade2Pin 4+5', 'second 108 blade3Pin 6+1',
    ]);
  });

  it('wires side blades every way that exists', () => {
    const cross = (wiring: 'own' | 'shared' | 'chained' | 'before' | 'copies') => brief({ mainLeds: 118, layout: { shape: 'crossguard', otherLeds: 26, wiring } });
    // As config/crossguard_config.h of ProffieOS has it.
    expect(cross('own')).toEqual(['main 118 bladePin 2+3', 'side 26 blade2Pin 4', 'side 26 blade3Pin 5']);
    expect(cross('shared')).toEqual(['main 118 bladePin 2+3', 'side 26 blade2Pin 4+5']);
    expect(cross('chained')).toEqual(['main 118 bladePin 2+3', 'side 26 blade2Pin 4+5 0-25/52', 'side 26 blade2Pin 4+5 26-51/52']);
    expect(cross('before')).toEqual(['main 118 bladePin 2+3 52-169/170', 'side 26 bladePin 2+3 0-25/170', 'side 26 bladePin 2+3 26-51/170']);
    expect(cross('copies')).toEqual(['main 118 bladePin 2+3']);
  });

  it('runs a flat blade’s one strip up one edge and down the other', () => {
    expect(brief({ mainLeds: 100, layout: { shape: 'folded' } })).toEqual(['main 100 bladePin 2+3 0-99/200', 'main 100 bladePin 2+3 100-199/200 back']);
  });

  it('adds a crystal on its own wire or before the blade, unless the maker already did', () => {
    expect(brief({ crystal: { leds: 1 } })).toEqual(['main 144 bladePin 2+3', 'crystal 1 blade2Pin 4']);
    expect(brief({ crystal: { leds: 1, wire: 'before' } })).toEqual(['main 144 bladePin 2+3 1-144/145', 'crystal 1 bladePin 2+3 0-0/145']);
    expect(brief({ crystal: { leds: 5 } }, SABERS89_V3_9)).toHaveLength(2);
  });

  it('has a strip whose parts follow each other and one that starts at its first LED', () => {
    for (const shape of Object.keys(WIRINGS) as SaberShape[]) {
      for (const wiring of WIRINGS[shape].length ? WIRINGS[shape] : [undefined]) {
        for (const crystal of [undefined, { leds: 3 }, { leds: 3, wire: 'before' as const }]) {
          const setup = { mainLeds: 120, layout: { shape, wiring, otherLeds: 20 }, crystal };
          const blades = saberBlades(stock, setup);
          expect(setupProblems(stock, setup)).toEqual([]);
          const parts = blades.filter((b) => b.part);
          for (const pin of new Set(parts.map((b) => b.dataPin))) {
            const at = blades.flatMap((b, i) => (b.dataPin === pin ? [i] : []));
            expect(at).toEqual(at.map((_, i) => at[0]! + i));
            const ofStrip = at.map((i) => blades[i]!.part!);
            expect(ofStrip.some((p) => p.first === 0)).toBe(true);
            expect(ofStrip.reduce((sum, p) => sum + p.last - p.first + 1, 0)).toBe(ofStrip[0]!.of);
          }
        }
      }
    }
  });

  it('says what is wrong with wires the owner picked', () => {
    const wires = [{ dataPin: 'bladePin' as const, powerPins: ['bladePowerPin4'] }];
    expect(setupProblems(stock, { layout: { shape: 'staff', wires } })[0]).toContain('Data 1 has two things on it');
    expect(setupProblems(stock, { layout: { shape: 'crossguard' } })).toContain('Say how many LEDs each side blade has.');
    expect(setupProblems(stock, { layout: { shape: 'staff', wires: [{ dataPin: 'blade2Pin', powerPins: [] }] } })).toHaveLength(1);
  });

  it('knows when two blades share a power pad', () => {
    expect(sharesPower(saberBlades(stock, { layout: { shape: 'staff' } }))).toBe(false);
    expect(sharesPower(saberBlades(stock, { layout: { shape: 'crossguard', otherLeds: 20, wiring: 'before' } }))).toBe(false);
    expect(sharesPower(saberBlades(stock, { layout: { shape: 'staff', wires: [{ dataPin: 'blade2Pin', powerPins: ['bladePowerPin2'] }] } }))).toBe(true);
  });
});

describe('blades that can look different', () => {
  const all = (shape: 'staff' | 'crossguard') => WIRINGS[shape].map((wiring) => [wiring, separateBlades({ shape, otherLeds: 20, wiring })]);

  it('are the ones with data of their own', () => {
    expect(Object.fromEntries(all('staff'))).toEqual({ own: 1, copies: 0 });
    expect(Object.fromEntries(all('crossguard'))).toEqual({ own: 2, shared: 1, chained: 2, before: 2, copies: 0 });
    for (const layout of [undefined, { shape: 'single' as const }, { shape: 'folded' as const }]) expect(separateBlades(layout)).toBe(0);
  });

  it('are counted past a crystal, as many as the config has styles for', () => {
    for (const shape of ['staff', 'crossguard'] as const) {
      for (const wiring of WIRINGS[shape]) {
        const layout = { shape, otherLeds: 20, wiring };
        const numbers = otherBladeNumbers(saberBlades(SABERS89_V3_9, { layout }));
        expect(numbers[0]).toBe(0);
        expect(Math.max(...numbers)).toBe(separateBlades(layout));
      }
    }
  });
});

describe('config options for several blades', () => {
  it('counts blades, styles and the longest strip together', () => {
    const options = profileToConfigOptions(stock, [{ fontName: 'f', presetName: 'p', styleCodes: ['A'] }], {
      mainLeds: 118, layout: { shape: 'crossguard', otherLeds: 26, wiring: 'before' },
    });
    expect(options.numBlades).toBe(3);
    expect(options.maxLedsPerStrip).toBe(170);
    expect(options.bladeConfig.map((b) => [b.type, b.ledCount, b.subBladeStart, b.subBladeEnd])).toEqual([
      ['subblade', 170, 52, 169], ['subblade', 170, 0, 25], ['subblade', 170, 26, 51],
    ]);
    expect(options.presets[0]!.styleCodes).toHaveLength(3);
  });
});
