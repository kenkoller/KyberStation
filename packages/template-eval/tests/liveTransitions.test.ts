import { describe, expect, it } from 'vitest';
import { evaluateTemplateString } from '../src/evaluate';
import { InOutTrLTemplate } from '../src/index';
import type { BladeState, EffectEvent, EffectSystem } from '../src/types';

/** Runs a layer in 10 ms steps. */
function play(code: string) {
  const node = evaluateTemplateString(code);
  const events: EffectEvent[] = [];
  const effects = {
    lockupType: 'LOCKUP_NONE',
    getLastEffect: (type: string) => events.find((e) => e.type === type),
  } as unknown as EffectSystem;
  let now = 0;
  return {
    node,
    hit: (type: string, location = 0.5) => events.unshift({ type, location: location * 32768, startTimeMs: now + 10 } as unknown as EffectEvent),
    run: (ms: number) => {
      for (const end = now + ms; now < end;) {
        now += 10;
        node.run({ timeMs: now, deltaMsF: 10, deltaMs: 10, numLeds: 100, isOn: true, soundLevel: 0 } as unknown as BladeState, effects);
      }
    },
    alpha: (led: number) => node.getColor(led).a ?? 1,
  };
}

describe('InOutTrL', () => {
  const wipe = () => {
    const p = play('InOutTrL<TrWipe<100>,TrWipeIn<100>>');
    return { ...p, layer: p.node as InOutTrLTemplate };
  };

  it('shows nothing until it is told to run', () => {
    const { layer, run, alpha } = wipe();
    layer.switchTo(true);
    run(50);
    expect([alpha(5), alpha(95)]).toEqual([0, 0]);
  });

  it('uncovers the blade, then covers it', () => {
    const { layer, run, alpha } = wipe();
    layer.live = true;
    run(10);
    expect(alpha(5)).toBe(1);
    layer.switchTo(true);
    run(60);
    expect([alpha(5), alpha(95)]).toEqual([0, 1]);
    run(100);
    expect(layer.running).toBe(false);
    layer.switchTo(false);
    run(60);
    expect([alpha(5), alpha(95)]).toEqual([0, 1]);
    run(100);
    expect([alpha(5), layer.running]).toEqual([1, false]);
  });
});

describe('MultiTransitionEffectL', () => {
  it('a second hit leaves the first one running', () => {
    const p = play('MultiTransitionEffectL<TrConcat<TrInstant,AlphaL<White,LinearSectionF<EffectPosition<>,Int<4000>>>,TrDelay<200>>,EFFECT_BLAST>');
    p.run(20);
    p.hit('EFFECT_BLAST', 0.2);
    p.run(50);
    p.hit('EFFECT_BLAST', 0.8);
    p.run(50);
    expect([p.alpha(20), p.alpha(50), p.alpha(80)]).toEqual([1, 0, 1]);
    p.run(140);
    expect([p.alpha(20), p.alpha(80)]).toEqual([0, 1]);
  });
});

it('a transition chosen by TrSelect dims a wave once more, as ProffieOS does', () => {
  const halfway = (tr: string) => {
    const p = play(`TransitionEffectL<${tr},EFFECT_CLASH>`);
    p.run(20);
    p.hit('EFFECT_CLASH');
    p.run(110);
    return p.node.getColor(50).r;
  };
  const wave = 'TrConcat<TrInstant,AlphaL<Black,Int<0>>,TrWaveX<White,Int<200>,Int<1>,Int<100000>,Int<16384>>>';
  const [plain, chosen] = [halfway(wave), halfway(`TrSelect<Int<0>,${wave}>`)];
  expect(plain / 255).toBeCloseTo(0.5, 1);
  expect(chosen / 255).toBeCloseTo((plain / 255) ** 2, 1);
});
