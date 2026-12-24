// A saber with more than one blade: ProffieOS runs a style on each of them,
// on that blade's own LEDs.

import { describe, expect, it } from 'vitest';
import { BladeEngine, CROSSGUARD_TOPOLOGY, saberTopology, STAFF_TOPOLOGY, withMainLeds, type BladeConfig } from '../src/index';

const design = (overrides: Partial<BladeConfig> = {}): BladeConfig => ({
  baseColor: { r: 0, g: 0, b: 255 },
  clashColor: { r: 255, g: 255, b: 255 },
  lockupColor: { r: 255, g: 200, b: 80 },
  blastColor: { r: 255, g: 255, b: 255 },
  style: 'stable', ignition: 'standard', retraction: 'standard',
  ignitionMs: 300, retractionMs: 300, shimmer: 0, ledCount: 132,
  ...overrides,
});

const STYLE = 'StylePtr<Layers<Rgb<0,0,255>,InOutTrL<TrWipe<300>,TrWipeIn<300>>>>()';
const lit = (engine: BladeEngine, first: number, last: number) => {
  let n = 0;
  for (let i = first; i <= last; i++) if (engine.leds.getR(i) + engine.leds.getG(i) + engine.leds.getB(i) > 30) n++;
  return n;
};
const run = (engine: BladeEngine, config: BladeConfig, ms: number) => {
  for (let t = 0; t < ms; t += 10) engine.update(10, config);
};

describe('several blades', () => {
  it('both ends of a staff light up together, hilt first', () => {
    const engine = new BladeEngine(STAFF_TOPOLOGY);
    engine.setPreviewTemplate(STYLE);
    engine.ignite();
    run(engine, design(), 150);
    expect(engine.lastRenderPath).toBe('template-eval');
    const [one, two] = [lit(engine, 0, 131), lit(engine, 132, 263)];
    expect(one).toBeGreaterThan(50);
    expect(one).toBeLessThan(80);
    expect(two).toBe(one);
    expect(engine.leds.getB(132)).toBeGreaterThan(200);
    expect(engine.leds.getB(263)).toBe(0);
  });

  it('the other blade can have a style of its own', () => {
    const engine = new BladeEngine(STAFF_TOPOLOGY);
    engine.setPreviewTemplate(STYLE);
    engine.setOtherBlades([{ code: STYLE.replace('0,0,255', '255,0,0') }]);
    engine.ignite();
    run(engine, design(), 500);
    expect([engine.leds.getB(60), engine.leds.getR(200), engine.leds.getB(200)]).toEqual([255, 255, 0]);
  });

  for (const [name, ignition] of [['a drawn', 'standard'], ['a coded', 'built']] as const) {
    it(`side blades wait and then take the whole time: ${name} ignition`, () => {
      const engine = new BladeEngine(CROSSGUARD_TOPOLOGY);
      const config = design({ ignition, ignitionMs: 300, otherBlades: { afterMain: true } });
      engine.setPreviewTemplate(STYLE);
      const code = STYLE.replace('<Layers', '<IgnitionDelay<300,Layers').replace('>>()', '>>>()');
      engine.setOtherBlades([{ code }, { code }]);
      engine.ignite();
      run(engine, config, 280);
      expect(lit(engine, 132, 143)).toBe(0);
      run(engine, config, 170);
      expect(engine.state).toBe('on');
      expect(lit(engine, 0, 131)).toBe(132);
      expect(lit(engine, 132, 137)).toBeGreaterThan(1);
      expect(lit(engine, 132, 137)).toBeLessThan(6);
      run(engine, config, 300);
      expect(lit(engine, 132, 143)).toBe(12);
      engine.retract();
      run(engine, config, 150);
      expect(lit(engine, 132, 137)).toBeLessThan(6);
      run(engine, config, 300);
      expect(lit(engine, 0, 143)).toBe(0);
    });
  }

  it('a clash reaches every blade once', () => {
    const engine = new BladeEngine(CROSSGUARD_TOPOLOGY);
    engine.setPreviewTemplate('StylePtr<Layers<Rgb<0,0,255>,SimpleClashL<Rgb<255,0,0>,200>>>()');
    engine.ignite();
    run(engine, design(), 500);
    engine.triggerEffect('clash');
    engine.update(10, design());
    expect([engine.leds.getR(5), engine.leds.getR(135), engine.leds.getR(140)]).toEqual([255, 255, 255]);
  });
});

describe('a look of its own for a blade', () => {
  const styled = (color: string, outMs: number, inMs: number) =>
    `StylePtr<Layers<Rgb<${color}>,InOutTrL<TrWipe<${outMs}>,TrWipeIn<${inMs}>>>>()`;
  const slow = design({ baseColor: { r: 255, g: 0, b: 0 }, ignitionMs: 600, retractionMs: 900 });

  for (const mode of ['template-eval', 'proffie'] as const) {
    it(`${mode}: goes out and in at its own speed, with its own animation`, () => {
      const engine = new BladeEngine(STAFF_TOPOLOGY);
      const own = { ...slow, ignition: 'center' };
      engine.setRenderMode(mode);
      if (mode === 'template-eval') engine.setPreviewTemplate(STYLE);
      engine.setOtherBlades([{ code: mode === 'template-eval' ? styled('255,0,0', 600, 900) : undefined, design: own }]);
      engine.ignite();
      run(engine, design(), 310);
      expect(engine.state).toBe('on');
      expect(lit(engine, 0, 131)).toBe(132);
      const half = lit(engine, 132, 263);
      expect(half).toBeGreaterThan(50);
      expect(half).toBeLessThan(90);
      // From the middle, not from the hilt.
      expect([engine.leds.getR(133), engine.leds.getR(198)]).toEqual([0, 255]);
      run(engine, design(), 400);
      expect(lit(engine, 132, 263)).toBe(132);
      expect([engine.leds.getB(20), engine.leds.getB(200)]).toEqual([255, 0]);

      engine.retract();
      run(engine, design(), 400);
      expect([lit(engine, 0, 131), engine.state]).toEqual([0, 'retracting']);
      expect(lit(engine, 132, 263)).toBeGreaterThan(50);
      run(engine, design(), 600);
      expect([lit(engine, 0, 263), engine.state]).toEqual([0, 'off']);
    });
  }

  it('one blade’s animation can run as code while the other’s is drawn', () => {
    const engine = new BladeEngine(STAFF_TOPOLOGY);
    engine.setPreviewTemplate(STYLE);
    engine.setOtherBlades([{ code: styled('255,0,0', 600, 900), design: { ...slow, ignition: 'built', retraction: 'built' } }]);
    engine.ignite();
    run(engine, design(), 310);
    expect(lit(engine, 0, 131)).toBe(132);
    expect(lit(engine, 132, 263)).toBeGreaterThan(50);
    expect(lit(engine, 132, 263)).toBeLessThan(90);
    run(engine, design(), 400);
    expect(lit(engine, 132, 263)).toBe(132);
    engine.retract();
    run(engine, design(), 450);
    expect(lit(engine, 0, 131)).toBe(0);
    expect(lit(engine, 132, 263)).toBeGreaterThan(40);
    run(engine, design(), 600);
    expect([lit(engine, 0, 263), engine.state]).toEqual([0, 'off']);
  });

  it('waits for its turn', () => {
    const engine = new BladeEngine(CROSSGUARD_TOPOLOGY);
    engine.setPreviewTemplate(STYLE);
    engine.setOtherBlades([
      { code: styled('255,0,0', 300, 300), design: { ...slow, ignitionMs: 300 }, delayMs: 300 },
      { code: styled('0,255,0', 300, 300), design: { ...slow, ignitionMs: 300 }, delayMs: 0 },
    ]);
    engine.ignite();
    run(engine, design(), 290);
    expect([lit(engine, 132, 137) > 0, lit(engine, 138, 143) > 3]).toEqual([false, true]);
    run(engine, design(), 330);
    expect([engine.leds.getR(135), engine.leds.getG(141)]).toEqual([255, 255]);
  });

  it('side blades on one wire both show the first look', () => {
    const engine = new BladeEngine(saberTopology('crossguard', { mainLeds: 118, otherLeds: 20, shared: true }));
    engine.setPreviewTemplate(STYLE);
    engine.setOtherBlades([{ code: styled('255,0,0', 300, 300) }, { code: styled('0,255,0', 300, 300) }]);
    engine.ignite();
    run(engine, design({ ledCount: 118 }), 500);
    expect([engine.bladeLeds(1).getR(5), engine.bladeLeds(2).getR(5), engine.bladeLeds(2).getG(5)]).toEqual([255, 255, 0]);
  });

  it('an effect hits every blade at the same place, as in ProffieOS', () => {
    const engine = new BladeEngine(STAFF_TOPOLOGY);
    const blast = (color: string) => `StylePtr<Layers<Rgb<${color}>,BlastL<White,400>>>()`;
    engine.setPreviewTemplate(blast('0,0,255'));
    engine.setOtherBlades([{ code: blast('0,0,255'), design: design() }]);
    engine.ignite();
    run(engine, design(), 700);
    engine.triggerEffect('blast');
    engine.update(10, design());
    engine.update(10, design());
    const row = (blade: number) => Array.from({ length: 132 }, (_, i) => engine.bladeLeds(blade).getR(i));
    expect(Math.max(...row(0))).toBeGreaterThan(100);
    expect(row(1)).toEqual(row(0));
  });

  it('only the blade whose look has a preon shows one', () => {
    const engine = new BladeEngine(STAFF_TOPOLOGY);
    engine.setOtherBlades([{ design: { ...slow, preonEnabled: true, preonMs: 200 } }]);
    engine.ignite(design());
    run(engine, design(), 100);
    expect([engine.state, lit(engine, 0, 131), lit(engine, 132, 263)]).toEqual(['preon', 0, 132]);
  });

  it('keeps no time of its own once it follows the main blade again', () => {
    const engine = new BladeEngine(STAFF_TOPOLOGY);
    engine.setPreviewTemplate(STYLE);
    engine.setOtherBlades([{ code: styled('255,0,0', 600, 900), design: slow }]);
    engine.ignite();
    run(engine, design(), 800);
    engine.setOtherBlades([]);
    engine.retract();
    run(engine, design(), 400);
    engine.setOtherBlades([{ code: styled('255,0,0', 600, 900), design: slow }]);
    run(engine, design(), 100);
    expect(lit(engine, 0, 263)).toBe(0);
  });
});

describe('a strip up one edge of a flat blade and down the other', () => {
  const folded = saberTopology('folded', { mainLeds: 100 });

  it('is one blade: both edges light up together from the hilt, and nothing of the other blades applies', () => {
    const engine = new BladeEngine(folded);
    const config = design({ ledCount: 100, otherBlades: { color: { r: 255, g: 0, b: 0 }, delayMs: 2000 }, litPart: 0.5 });
    engine.ignite();
    run(engine, config, 150);
    const [edge, back] = [engine.bladeLeds(0), engine.backEdge!];
    expect(back.count).toBe(100);
    expect(back.getB(3)).toBeGreaterThan(200);
    expect([edge.getB(40), back.getB(40)]).toEqual([0, 0]);
    run(engine, config, 500);
    expect([engine.backEdge!.getR(20), engine.backEdge!.getB(20)]).toEqual([0, 255]);
    expect(engine.backEdge!.getB(70)).toBe(0);
  });

  it('each edge flickers by itself, as two blades in config.h do', () => {
    const engine = new BladeEngine(folded);
    engine.setPreviewTemplate('StylePtr<Layers<RandomPerLEDFlicker<Rgb<0,0,255>,Black>,InOutTrL<TrInstant,TrInstant>>>()');
    engine.ignite();
    run(engine, design({ ledCount: 100 }), 600);
    expect(engine.lastRenderPath).toBe('template-eval');
    expect(engine.backEdge!.buffer).not.toEqual(engine.bladeLeds(0).buffer);
  });

  it('keeps both edges as long as the blade, and other sabers have no back edge', () => {
    const longer = withMainLeds(folded, 132);
    expect(longer.segments.map((s) => [s.startLED, s.endLED])).toEqual([[0, 131], [132, 263]]);
    expect(new BladeEngine(STAFF_TOPOLOGY).backEdge).toBeUndefined();
    expect(new BladeEngine().backEdge).toBeUndefined();
  });
});

describe('part of the blade', () => {
  for (const mode of ['proffie', 'template-eval'] as const) {
    it(`${mode}: light ends where the part ends, and gets there in the set time`, () => {
      const engine = new BladeEngine();
      engine.setRenderMode(mode);
      engine.setPreviewTemplate(mode === 'proffie' ? null
        : 'StylePtr<Layers<Black,AlphaL<Remap<Scale<RampF,Int<0>,Int<65536>>,Layers<Rgb<0,0,255>,InOutTrL<TrWipe<300>,TrWipeIn<300>>>>,LinearSectionF<Int<0>,Int<32768>>>>>()');
      const config = design({ litPart: 0.5 });
      engine.ignite();
      run(engine, config, 150);
      expect(lit(engine, 0, 131)).toBeGreaterThan(25);
      expect(lit(engine, 0, 131)).toBeLessThan(42);
      run(engine, config, 200);
      expect(lit(engine, 0, 65)).toBe(66);
      expect(lit(engine, 67, 131)).toBe(0);
    });
  }

  it('the preon stops there too', () => {
    const engine = new BladeEngine();
    const config = design({ litPart: 0.5, preonEnabled: true, preonMs: 200 });
    engine.ignite(config);
    run(engine, config, 100);
    expect(engine.state).toBe('preon');
    expect([lit(engine, 0, 65), lit(engine, 66, 131)]).toEqual([66, 0]);
  });
});

describe('the crystal chamber', () => {
  it('copies the blade until it has a style of its own', () => {
    const engine = new BladeEngine();
    engine.setPreviewTemplate(STYLE);
    engine.ignite();
    run(engine, design(), 500);
    expect(engine.crystalColor.b).toBeCloseTo(255, 0);
  });

  it('goes dark with the blade, or glows on', () => {
    for (const always of [false, true]) {
      const engine = new BladeEngine();
      engine.setPreviewTemplate(STYLE);
      engine.setCrystalTemplate(always ? 'StylePtr<Rgb<0,255,0>>()' : 'StylePtr<Layers<Rgb<0,255,0>,InOutTrL<TrFade<300>,TrFade<500>>>>()');
      run(engine, design(), 50);
      expect(engine.crystalColor.g > 200).toBe(always);
      engine.ignite();
      run(engine, design(), 600);
      expect(engine.crystalColor.g).toBeGreaterThan(200);
      engine.retract();
      run(engine, design(), 900);
      expect(engine.crystalColor.g > 200).toBe(always);
    }
  });

  it('side blades soldered to the main one show what its first LEDs show', () => {
    const engine = new BladeEngine(saberTopology('crossguard', { mainLeds: 118, otherLeds: 20, copies: true }));
    engine.setPreviewTemplate(STYLE);
    engine.setOtherBlades([{ code: STYLE.replace('0,0,255', '255,0,0') }]);
    engine.ignite();
    run(engine, design({ ledCount: 118 }), 60);
    const main = engine.bladeLeds(0);
    const side = engine.bladeLeds(1);
    expect([main.count, side.count]).toEqual([118, 20]);
    for (let i = 0; i < 20; i++) expect([side.getR(i), side.getB(i)]).toEqual([main.getR(i), main.getB(i)]);
    // 60 of 300 ms is a fifth of the main blade, which is more than a whole side blade.
    expect(side.getB(19)).toBeGreaterThan(200);
  });
});

describe('the shape of a saber', () => {
  it('puts the blades after each other', () => {
    const cross = saberTopology('crossguard', { mainLeds: 118, otherLeds: 26 });
    expect(cross.segments.map((s) => [s.startLED, s.endLED])).toEqual([[0, 117], [118, 143], [144, 169]]);
    expect(cross.totalLEDs).toBe(170);
  });

  it('follows the main blade’s number of LEDs', () => {
    expect(withMainLeds(saberTopology('single', { mainLeds: 144 }), 100).totalLEDs).toBe(100);
    expect(withMainLeds(saberTopology('staff', { mainLeds: 144 }), 100).totalLEDs).toBe(200);
    expect(withMainLeds(saberTopology('staff', { mainLeds: 144, otherLeds: 60 }), 100).segments.map((s) => s.endLED)).toEqual([99, 159]);
    expect(withMainLeds(saberTopology('crossguard', { mainLeds: 144, otherLeds: 20 }), 100).totalLEDs).toBe(140);
  });
});
