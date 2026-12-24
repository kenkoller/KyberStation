import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BladeEngine, BladeState, type BladeConfig } from '@kyberstation/engine';
import { ALL_PRESETS } from '@kyberstation/presets';
import { ALL_ACTIONS, BladeDemo, demoActions } from '@/components/gallery/bladeDemo';

const design = (id: string) => ALL_PRESETS.find((p) => p.id === id)!.config as BladeConfig;
const STEADY = ALL_PRESETS[0].config as BladeConfig;
const action = (id: string) => ALL_ACTIONS.find((a) => a.id === id)!;
const ids = (config: BladeConfig) => demoActions(config).map((a) => a.id);
const run = (demo: BladeDemo, ms: number) => { for (let t = 0; t < ms; t += 33) demo.step(33); };

const random = Math.random;
/** The same chance every time, so two runs differ only by what we do to them. */
const reseed = () => { let s = 7; Math.random = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; };
beforeEach(reseed);
afterEach(() => { Math.random = random; });

/** The most any LED differs from a blade left alone, over two seconds of `id`. */
function change(config: BladeConfig, id: string): number {
  const frames = (press: boolean) => {
    reseed();
    const demo = new BladeDemo(new BladeEngine(), config, { showsOff: false });
    run(demo, 2000);
    if (press) demo.press(action(id));
    return Array.from({ length: 60 }, () => {
      demo.step(33);
      return [...demo.engine.getPixels()];
    });
  };
  const [rest, moved] = [frames(false), frames(true)];
  return Math.max(...moved.map((f, i) => f.reduce((max, v, k) => Math.max(max, Math.abs(v - rest[i][k])), 0)));
}

describe('the buttons of a design', () => {
  it('are the effects its code reacts to', () => {
    expect(ids(STEADY)).toEqual(['clash', 'blast', 'stab', 'lockup', 'drag', 'melt', 'lightning', 'swing']);
    expect(ids(design('coded-star-collapse'))).toContain('force');
    expect(ids(design('coded-waterfall'))).toEqual(expect.arrayContaining(['up', 'down']));
    expect(ids(design('interactive-duality'))).not.toContain('force');
  });

  it('leave out a swing that only changes how the blade turns on', () => {
    const plain = { ...STEADY, importedRawCode: 'StylePtr<Layers<Red,InOutTrL<TrWipeX<Scale<SwingSpeed<400>,Int<400>,Int<200>>>,TrWipeIn<300>>>>()' };
    expect(ids(plain)).toEqual([]);
  });

  it.each(['prequel-obi-wan-ep1', 'interactive-duality', 'coded-star-collapse', 'coded-waterfall'])('each do something you can see: %s', (id) => {
    const config = design(id);
    for (const a of demoActions(config)) expect(change(config, a.id), a.id).toBeGreaterThan(25);
  }, 60_000);
});

describe('trying a blade', () => {
  const lit = (config = STEADY) => new BladeDemo(new BladeEngine(), config, { showsOff: false });

  it('starts lit, retracts and ignites', () => {
    const demo = lit();
    expect(demo.engine.state).toBe(BladeState.ON);
    demo.power(false);
    expect(demo.busy).toBe(true);
    run(demo, 3000);
    expect(demo.engine.state).toBe(BladeState.OFF);
    expect(Math.max(...demo.engine.getPixels())).toBe(0);
    demo.power(true);
    run(demo, 3000);
    expect(demo.engine.state).toBe(BladeState.ON);
  });

  it('lights a blade that is off, and waits for it before the effect', () => {
    const demo = lit();
    demo.power(false);
    run(demo, 3000);
    let started = '';
    demo.press({ ...action('clash'), start: (engine) => { started = engine.state; } });
    demo.step(33);
    expect(started).toBe('');
    run(demo, 3000);
    expect(started).toBe(BladeState.ON);
  });

  it('holds an effect for as long as the button is down', () => {
    const demo = lit();
    const log: string[] = [];
    const lockup = { ...action('lockup'), start: () => log.push('start'), stop: () => log.push('stop') };
    demo.press(lockup);
    run(demo, 5000);
    expect(log).toEqual(['start']);
    demo.letGo(lockup);
    demo.step(33);
    expect(log).toEqual(['start', 'stop']);

    // A tap is long enough to see.
    demo.press(lockup);
    demo.letGo(lockup);
    run(demo, lockup.atLeastMs - 100);
    expect(log).toEqual(['start', 'stop', 'start']);
    run(demo, 300);
    expect(log).toEqual(['start', 'stop', 'start', 'stop']);
  });

  it('lets go of everything when the blade is turned off', () => {
    const demo = lit();
    let stopped = 0;
    demo.press({ ...action('lockup'), stop: () => stopped++ });
    demo.step(33);
    demo.power(false);
    expect(stopped).toBe(1);
  });

  it('shows off by itself until the first press', () => {
    const demo = new BladeDemo(new BladeEngine(), design('interactive-duality'));
    run(demo, 2000);
    expect(demo.engine.motion.bladeAngle).toBeLessThan(-0.5);
    demo.press(action('clash'));
    run(demo, 4000);
    expect(Math.abs(demo.engine.motion.bladeAngle)).toBeLessThan(0.05);
  });
});
