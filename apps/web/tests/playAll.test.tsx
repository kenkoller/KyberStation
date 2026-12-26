// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { BladeEngine, BladeState, type BladeConfig } from '@kyberstation/engine';
import { ALL_PRESETS } from '@kyberstation/presets';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PlayAllButton } from '@/components/shared/PlayAllButton';
import { StageNotice } from '@/components/shared/StageNotice';
import { demoActions } from '@/components/gallery/bladeDemo';
import { applyDesign } from '@/lib/blade/litEngine';
import { PlayAll, playAllSteps } from '@/lib/playAll';
import { useBladeStore } from '@/stores/bladeStore';
import { useUIStore } from '@/stores/uiStore';

const design = (id: string) => ALL_PRESETS.find((p) => p.id === id)!.config as BladeConfig;
const REST = { swing: 0, angle: 50, twist: 50 };

/** An engine wired up like the editors do it, and a note of everything done to it. */
function saber(config: BladeConfig) {
  const engine = new BladeEngine();
  applyDesign(engine, config);
  useBladeStore.getState().loadPreset(config);
  const calls: string[] = [];
  const blade = {
    toggle: () => {
      const { isOn, setIsOn } = useBladeStore.getState();
      calls.push(isOn ? 'off' : 'on');
      if (isOn) engine.retract(); else engine.ignite(config);
      setIsOn(!isOn);
    },
    trigger: (effect: string) => { calls.push(effect); engine.triggerEffect(effect as never); },
    release: (effect: string) => { calls.push(`-${effect}`); engine.releaseEffect(effect as never); },
  };
  return { engine, blade, calls, settled: () => engine.state === BladeState.ON || engine.state === BladeState.OFF };
}

beforeEach(() => {
  useBladeStore.setState({ isOn: false });
  useBladeStore.getState().setMotionSim(REST);
  useUIStore.getState().setPaused(false);
});
afterEach(cleanup);

describe('Play all', () => {
  it.each(['prequel-obi-wan-ep1', 'interactive-duality', 'coded-star-collapse', 'interactive-two-spells'])('plays each thing %s does once, and nothing it does not', (id) => {
    const config = ALL_PRESETS.some((p) => p.id === id) ? design(id) : { ...design('interactive-duality'), style: 'twoSpells' };
    const labels = playAllSteps(config, false).map((s) => s.label);
    expect(labels.slice(1, -1).sort()).toEqual(demoActions(config).map((a) => a.label).sort());
    expect([labels[0], labels.at(-1)]).toEqual(['Ignition', 'Retraction']);
  });

  it('presses blast before the swing that paints, and the blade lights up only for that', () => {
    const { engine, blade, settled } = saber(design('air-hello-there'));
    const show = new PlayAll(playAllSteps(useBladeStore.getState().config, false), blade, settled);
    const lit = new Set<string>();
    for (let i = 0; i < 4000 && show.now; i++) {
      const { label } = show.now;
      show.step(16);
      const { swing } = useBladeStore.getState().motionSim;
      engine.motion.targetSwing = swing / 100;
      engine.update(16, useBladeStore.getState().config);
      if (engine.getPixels().some((v) => v > 60)) lit.add(label);
    }
    expect(show.now).toBeNull();
    expect(lit).toContain('Blast, then swing');
    for (const label of ['Ignition', 'Retraction']) expect(lit).not.toContain(label);
    const every = playAllSteps({ ...design('air-hello-there'), air: { show: 'words', text: 'HI', starts: 'swing' } }, false).map((s) => s.label);
    expect(every).toEqual(expect.arrayContaining(['Swing', 'Blast', 'Clash']));
  });

  it('starts and ends with the blade as it was', () => {
    for (const isOn of [false, true]) {
      const turns = playAllSteps(design('interactive-duality'), isOn).flatMap((s) => s.turns ?? []);
      expect(turns).toEqual(isOn ? ['off', 'on'] : ['on', 'off']);
    }
  });

  it('runs to the end in under a minute, holding nothing and with the saber level', () => {
    const { engine, blade, calls, settled } = saber(design('interactive-duality'));
    useBladeStore.getState().setMotionSim({ swing: 0, angle: 70, twist: 50 });
    const show = new PlayAll(playAllSteps(useBladeStore.getState().config, false), blade, settled);
    const swings = new Set<number>();
    let ms = 0;
    for (; show.now && ms < 90_000; ms += 30) {
      show.step(30);
      swings.add(useBladeStore.getState().motionSim.swing);
      engine.update(30, useBladeStore.getState().config);
    }
    expect(ms).toBeLessThan(60_000);
    expect([...swings].sort()).toEqual([0, 100]);
    expect([calls[0], calls.at(-1)]).toEqual(['on', 'off']);
    expect(calls.filter((c) => c === 'blast')).toHaveLength(3);
    for (const held of ['lockup', 'drag', 'melt', 'lightning']) expect(calls.indexOf(`-${held}`)).toBeGreaterThan(calls.indexOf(held));
    // The angle from the Motion Simulation page is back.
    expect(useBladeStore.getState().motionSim).toMatchObject({ swing: 0, angle: 70, twist: 50 });
  });

  it('lets go of a lockup when it is stopped in the middle, or the blade is turned off', () => {
    for (const how of ['stop', 'off']) {
      useBladeStore.setState({ isOn: false });
      const { engine, blade, calls, settled } = saber(design('prequel-obi-wan-ep1'));
      const show = new PlayAll(playAllSteps(useBladeStore.getState().config, false), blade, settled);
      const tick = () => { show.step(30); engine.update(30, useBladeStore.getState().config); };
      while (!calls.includes('lockup')) tick();
      if (how === 'stop') show.stop();
      else { blade.toggle(); tick(); }
      expect(show.now).toBeNull();
      expect(calls.at(-1)).toBe('-lockup');
    }
  });

  it('stops when another blade is opened', () => {
    const { blade, settled } = saber(design('prequel-obi-wan-ep1'));
    const show = new PlayAll(playAllSteps(useBladeStore.getState().config, false), blade, settled);
    show.step(30);
    useBladeStore.getState().loadPreset(design('interactive-duality'));
    show.step(30);
    expect(show.now).toBeNull();
  });
});

describe('the button and the words over the blade', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  const show = () => {
    const { engine, blade, calls } = saber(design('prequel-obi-wan-ep1'));
    render(<><PlayAllButton engineRef={{ current: engine }} {...blade} /><StageNotice /></>);
    const wait = (ms: number) => act(() => {
      for (let t = 0; t < ms; t += 30) { vi.advanceTimersByTime(30); if (!useUIStore.getState().animationPaused) engine.update(30, useBladeStore.getState().config); }
    });
    return { calls, wait };
  };

  it('says what is playing, and stops at a press', () => {
    const { wait } = show();
    fireEvent.click(screen.getByRole('button', { name: 'Play all' }));
    expect(screen.getByRole('status').textContent).toMatch(/^Ignition 1 of \d+$/);
    wait(3000);
    expect(screen.getByRole('status').textContent).toMatch(/^\w+ 2 of/);
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('waits while the preview is paused', () => {
    const { wait } = show();
    fireEvent.click(screen.getByRole('button', { name: 'Play all' }));
    wait(300);
    act(() => useUIStore.getState().setPaused(true));
    wait(9000);
    expect(screen.getByRole('status').textContent).toMatch(/^Ignition/);
    fireEvent.click(screen.getByRole('button', { name: 'Paused. Press to go on' }));
    wait(3000);
    expect(screen.getByRole('status').textContent).toMatch(/2 of/);
  });
});
