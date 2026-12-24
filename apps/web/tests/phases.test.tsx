// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MAX_PHASES, PHASE_TRIGGERS, generateStyleCode } from '@kyberstation/codegen';
import { BladeEngine, type BladeConfig } from '@kyberstation/engine';
import { PhaseBar } from '@/components/editor/composition/PhaseBar';
import { PhasesPanel } from '@/components/editor/composition/PhasesPanel';
import { validateBladeConfig } from '@/lib/bladeConfigIO';
import { applyEngineRenderPlan, planEngineRender } from '@/lib/engineRenderMode';
import { PHASE_SETS, addPhase, howToSwitch, movePhase, phaseTabs, removePhase, withPhaseSet } from '@/lib/phases';
import { PROP_FILES } from '@/lib/propFiles';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';

const config = () => useBladeStore.getState().config;
const code = (c: BladeConfig = config()) => generateStyleCode(c as Parameters<typeof generateStyleCode>[0], { comments: false });

beforeEach(() => useBladeStore.setState({ isOn: true, config: { ...DEFAULT_CONFIG } }));
afterEach(cleanup);

describe('Phases page', () => {
  it('adds, opens, names, moves and removes phases', () => {
    const plain = code();
    render(<><PhaseBar /><PhasesPanel /></>);
    expect(screen.queryByRole('group', { name: 'Phase to edit' })).toBeNull();
    fireEvent.click(screen.getByText('Add a second phase'));
    expect(phaseTabs(config()).map((t) => t.current)).toEqual([false, true]);
    expect(config().baseColor).not.toEqual(DEFAULT_CONFIG.baseColor);
    expect(code()).toContain('ColorSelect');
    fireEvent.change(screen.getByLabelText('Name of phase 1'), { target: { value: 'Calm' } });
    fireEvent.click(screen.getByText('Calm'));
    expect(config().baseColor).toEqual(DEFAULT_CONFIG.baseColor);
    fireEvent.click(screen.getByLabelText('Move down: Calm'));
    expect(phaseTabs(config())).toMatchObject([{ current: false }, { name: 'Calm', current: true }]);
    fireEvent.click(screen.getByLabelText('Remove: Phase 1'));
    expect(phaseTabs(config())).toEqual([]);
    expect(code()).toBe(plain);
  });

  it('stops at the limit', () => {
    let c: BladeConfig = config();
    for (let i = 0; i < MAX_PHASES + 2; i++) c = addPhase(c);
    expect(c.phases).toHaveLength(MAX_PHASES);
    act(() => useBladeStore.setState({ config: c }));
    render(<PhasesPanel />);
    expect((screen.getByText('Add a phase') as HTMLButtonElement).disabled).toBe(true);
  });

  it('removing one never changes the others', () => {
    const three = withPhaseSet(config(), PHASE_SETS[1]!);
    for (let open = 0; open < 3; open++) {
      for (let gone = 0; gone < 3; gone++) {
        let c: BladeConfig = three;
        c = movePhase(movePhase(c, open, 0), open, 0);
        const left = phaseTabs(removePhase(c, gone)).map((t) => t.name);
        expect(left).toEqual(['Calm', 'Angry', 'Furious'].filter((_, i) => i !== gone));
      }
    }
  });

  it.each(PHASE_SETS.map((s) => [s.name, s] as const))('%s is a valid design', (_, set) => {
    const c = withPhaseSet({ ...config(), ignition: 'center', layers: [{ id: 'x' } as never] }, set);
    expect([c.ignition, 'layers' in c]).toEqual(['center', false]);
    expect(validateBladeConfig(c)).toBe(true);
    expect(code(c)).toContain('ColorSelect');
  });

  it('refuses a design with a broken phase', () => {
    expect(validateBladeConfig({ ...addPhase(config()), phases: [{ id: 'x', look: { baseColor: 'red' } }] })).toBe(false);
  });

  it('says how to switch with every prop', () => {
    for (const prop of PROP_FILES) expect(howToSwitch('menu', prop.id)).toMatch(/\.$/);
    for (const t of PHASE_TRIGGERS) if (t.id !== 'menu' && t.id !== 'ability') expect(howToSwitch(t.id, 'fett263')).toBeNull();
  });
});

describe('the preview', () => {
  const lit = (c: BladeConfig) => {
    const engine = new BladeEngine();
    applyEngineRenderPlan(engine, planEngineRender(c, { hardwarePreview: true } as Parameters<typeof planEngineRender>[1]));
    engine.ignite(c);
    const run = (ms: number) => { for (let t = 0; t < ms; t += 20) engine.update(20, c); };
    run(3000);
    const color = () => { const i = Math.floor(engine.leds.count / 2); return engine.leds.getPixel(i); };
    return { engine, run, color };
  };

  it('starts with the open phase and goes on with color change', () => {
    const two = addPhase({ ...config(), shimmer: 0, baseColor: { r: 0, g: 0, b: 255 } }, { baseColor: { r: 255, g: 0, b: 0 } });
    const { engine, run, color } = lit({ ...two, phaseSwitch: { by: 'menu', fadeMs: 200 } });
    expect(color().r).toBeGreaterThan(200);
    engine.changeColor();
    run(600);
    expect(color().b).toBeGreaterThan(200);
    engine.changeColor();
    run(600);
    expect(color().r).toBeGreaterThan(200);
  });
});
