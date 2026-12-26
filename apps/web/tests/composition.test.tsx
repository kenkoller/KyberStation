// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateStyleCode, MAX_LAYERS, REACTION_ACTIONS, REACTION_TRIGGERS } from '@kyberstation/codegen';
import { LayersPanel } from '@/components/editor/composition/LayersPanel';
import { ReactionsPanel } from '@/components/editor/composition/ReactionsPanel';
import { newLayer, newReaction, sentence, STARTERS, tryout } from '@/lib/composition';
import { useBladeStore } from '@/stores/bladeStore';

const config = () => useBladeStore.getState().config;
const code = () => generateStyleCode(config() as Parameters<typeof generateStyleCode>[0], { comments: false });

beforeEach(() => {
  vi.useFakeTimers();
  useBladeStore.setState((s) => ({ isOn: true, config: { ...s.config, layers: undefined, reactions: undefined } }));
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('Layers page', () => {
  it('adds, changes, hides, sorts and removes layers in the design itself', () => {
    render(<LayersPanel />);
    const plain = code();
    fireEvent.click(screen.getByText('Add a color'));
    const one = code();
    expect(one).not.toBe(plain);
    fireEvent.change(screen.getByLabelText('Strength'), { target: { value: '40' } });
    expect(code()).not.toBe(one);
    fireEvent.change(screen.getByLabelText('Movement'), { target: { value: 'tilt' } });
    expect(code()).toContain('BladeAngle');
    fireEvent.click(screen.getByText('Add a style'));
    expect(config().layers).toHaveLength(2);
    const second = config().layers![1]!.id;
    fireEvent.click(screen.getAllByTitle('Move down').find((b) => !(b as HTMLButtonElement).disabled)!);
    expect(config().layers![0]!.id).toBe(second);
    screen.getAllByRole('switch').forEach((s) => fireEvent.click(s));
    expect(code()).toBe(plain);
    screen.getAllByTitle('Remove').forEach((b) => fireEvent.click(b));
    expect(config().layers).toEqual([]);
  });

  it('stops at the limit', () => {
    useBladeStore.getState().updateConfig({ layers: Array.from({ length: MAX_LAYERS }, () => newLayer('color')) });
    render(<LayersPanel />);
    expect((screen.getByText('Add a color') as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('Reactions page', () => {
  it('builds a reaction that reaches the code', () => {
    render(<ReactionsPanel />);
    const plain = code();
    fireEvent.click(screen.getByText('Add a reaction'));
    expect(code()).not.toBe(plain);
    fireEvent.change(screen.getByLabelText('When'), { target: { value: 'swing' } });
    fireEvent.click(screen.getByLabelText('The more, the stronger'));
    fireEvent.change(screen.getByLabelText('Then'), { target: { value: 'fill' } });
    fireEvent.change(screen.getByLabelText('Only while'), { target: { value: 'up' } });
    expect(config().reactions![0]).toMatchObject({ when: 'swing', gradual: true, do: 'fill', while: 'up' });
    expect(screen.getByText('When you swing while it points up, fill up from the hilt.')).toBeTruthy();
  });

  it.each(STARTERS.map((s) => [s.name, s] as const))('%s works', (name, starter) => {
    render(<ReactionsPanel />);
    const plain = code();
    fireEvent.click(screen.getByRole('button', { name: `Add: ${name}` }));
    expect(config().reactions).toHaveLength(starter.reactions.length);
    expect(code()).not.toBe(plain);
  });

  it('tries a swing and puts the motion back', () => {
    useBladeStore.getState().setMotionSim({ swing: 7 });
    useBladeStore.getState().updateConfig({ reactions: [newReaction({ when: 'swing' })] });
    render(<ReactionsPanel />);
    fireEvent.click(screen.getByText('Try it'));
    expect(useBladeStore.getState().motionSim.swing).toBe(100);
    act(() => { vi.runAllTimers(); });
    expect(useBladeStore.getState().motionSim.swing).toBe(7);
  });

  it('tries a lockup under a condition, then lets go', () => {
    const on = vi.fn();
    const off = vi.fn();
    useBladeStore.getState().updateConfig({ reactions: [newReaction({ when: 'lockup', while: 'down' })] });
    render(<ReactionsPanel triggerEffect={on} releaseEffect={off} />);
    fireEvent.click(screen.getByText('Try it'));
    expect(useBladeStore.getState().motionSim.angle).toBe(0);
    act(() => { vi.runAllTimers(); });
    expect(on).toHaveBeenCalledWith('lockup');
    expect(off).toHaveBeenCalledWith('lockup');
    expect(useBladeStore.getState().motionSim.angle).not.toBe(0);
  });

  it('every trigger and action reads as a sentence and can be tried', () => {
    for (const w of REACTION_TRIGGERS) {
      expect(tryout(w.id)).toBeTruthy();
      for (const a of REACTION_ACTIONS) expect(sentence(newReaction({ when: w.id, do: a.id }))).toMatch(/^[A-Z][^A-Z]*(Force)?[^A-Z]*\.$/);
    }
  });

  it('names every control in an open row', () => {
    useBladeStore.getState().updateConfig({ reactions: [newReaction()] });
    render(<ReactionsPanel />);
    const row = within(screen.getByLabelText('Reactions'));
    row.getAllByRole('button').forEach((b) => expect(b.getAttribute('aria-label') ?? b.textContent).toBeTruthy());
  });
});
