// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HistoryMenu } from '@/components/shared/HistoryMenu';
import { useHistoryTracking } from '@/hooks/useHistoryTracking';
import { goToStep, redo, resetToOpened, startAgain, undo } from '@/hooks/useUndoRedo';
import { surpriseMe } from '@/lib/surprise';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { openedStep, useHistoryStore } from '@/stores/historyStore';

const config = () => useBladeStore.getState().config;
const steps = () => useHistoryStore.getState().past.map((s) => s.label);
const change = (partial: object) => act(() => {
  useBladeStore.getState().updateConfig(partial);
  vi.advanceTimersByTime(400);
});

beforeEach(() => {
  vi.useFakeTimers();
  useHistoryStore.getState().clearHistory();
  useBladeStore.setState({ config: { ...DEFAULT_CONFIG, name: 'Mine', ledCount: 120 } });
  renderHook(() => useHistoryTracking());
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the list of steps', () => {
  it('says what each change was', () => {
    change({ baseColor: { r: 255, g: 0, b: 0 } });
    change({ style: 'fire' });
    change({ ignition: 'crackle' });
    change({ noiseIntensity: 30 });
    change({ layers: [] });
    expect(steps()).toEqual(['Opened Mine', 'Changed the blade color', 'Changed style to Fire', 'Changed ignition to Crackle', 'Changed Noise Intensity', 'Changed the layers']);
  });

  it('goes to any step, and forward again', () => {
    for (const shimmer of [0.2, 0.3, 0.4, 0.5]) change({ shimmer });
    act(() => goToStep(1));
    expect(config().shimmer).toBe(0.2);
    act(() => goToStep(4));
    expect(config().shimmer).toBe(0.5);
    act(() => goToStep(0));
    act(() => redo());
    expect(config().shimmer).toBe(0.2);
  });

  it('counts a drag as one step', () => {
    act(() => {
      for (let i = 1; i < 20; i++) {
        useBladeStore.getState().updateConfig({ shimmer: i / 20 });
        vi.advanceTimersByTime(16);
      }
      vi.advanceTimersByTime(400);
    });
    expect(steps()).toEqual(['Opened Mine', 'Changed Shimmer']);
  });

  it('keeps the blade that was opened, however many steps follow', () => {
    for (let i = 0; i < 130; i++) change({ ignitionMs: 200 + i });
    expect(steps()).toHaveLength(100);
    expect(openedStep(useHistoryStore.getState().past)?.snapshot.ignitionMs).toBe(DEFAULT_CONFIG.ignitionMs);
  });
});

describe('Reset', () => {
  it('goes back to the blade as it was opened, and Undo brings the changes back', () => {
    change({ style: 'fire' });
    change({ ignitionMs: 900 });
    act(() => { resetToOpened(); vi.advanceTimersByTime(400); });
    expect(config()).toMatchObject({ name: 'Mine', style: 'stable', ignitionMs: DEFAULT_CONFIG.ignitionMs });
    act(() => undo());
    expect(config()).toMatchObject({ style: 'fire', ignitionMs: 900 });
  });

  it('means the last blade that was opened, or made by Surprise Me', () => {
    act(() => { useBladeStore.getState().loadPreset({ ...DEFAULT_CONFIG, name: 'Another', style: 'pulse' }); vi.advanceTimersByTime(400); });
    change({ style: 'fire' });
    act(() => { resetToOpened(); vi.advanceTimersByTime(400); });
    expect(config().style).toBe('pulse');
    act(() => { surpriseMe('sith'); vi.advanceTimersByTime(400); });
    const { name, style } = config();
    change({ name: 'Changed', style: 'aurora' });
    act(() => { resetToOpened(); vi.advanceTimersByTime(400); });
    expect(config()).toMatchObject({ name, style });
  });

  it('or to a plain blade, on the same saber', () => {
    change({ style: 'fire', layers: [{ id: 'x' }] });
    act(() => { startAgain(); vi.advanceTimersByTime(400); });
    expect(config()).toMatchObject({ name: 'My blade', style: 'stable', ledCount: 120 });
    expect(config().layers).toBeUndefined();
    act(() => undo());
    expect(config().style).toBe('fire');
  });
});

describe('the History menu', () => {
  it('shows the steps, marks the one you are at, and resets', () => {
    change({ style: 'fire' });
    change({ shimmer: 0.9 });
    render(<HistoryMenu className="" />);
    fireEvent.click(screen.getByRole('button', { name: /History/ }));
    expect(screen.getByRole('button', { current: 'step' }).textContent).toContain('Changed Shimmer');
    fireEvent.click(screen.getByRole('button', { name: /Changed style to Fire/ }));
    expect(config().shimmer).toBe(DEFAULT_CONFIG.shimmer);
    expect(screen.getByRole('button', { name: /Changed Shimmer/ }).textContent).toContain('Undone');
    fireEvent.click(screen.getByRole('button', { name: /How it was when you opened it/ }));
    expect(config().style).toBe('stable');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
