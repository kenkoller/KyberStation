// @vitest-environment jsdom
// The preview has as many LEDs as the design says, whichever way the number changed.
import { cleanup, fireEvent, render, renderHook, screen, act } from '@testing-library/react';
import { CROSSGUARD_TOPOLOGY, DEFAULT_TOPOLOGY, STAFF_TOPOLOGY } from '@kyberstation/engine';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HardwarePanel } from '@/components/editor/HardwarePanel';
import { useBladeEngine } from '@/hooks/useBladeEngine';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';

const store = () => useBladeStore.getState();
const main = () => store().topology.segments[0];
const fresh = useBladeStore.getInitialState();

beforeEach(() => useBladeStore.setState(fresh, true));
afterEach(cleanup);

describe('LEDs of the preview', () => {
  it('a new design has the number it says', () => {
    expect(store().topology.totalLEDs).toBe(DEFAULT_CONFIG.ledCount);
    expect(main()).toMatchObject({ startLED: 0, endLED: DEFAULT_CONFIG.ledCount - 1 });
    // The engine's own default is shared, so it must not change.
    expect(DEFAULT_TOPOLOGY).toMatchObject({ totalLEDs: 132, segments: [{ endLED: 131 }] });
  });

  it.each([
    ['updateConfig', () => store().updateConfig({ ledCount: 97 })],
    ['setConfig', () => store().setConfig({ ...DEFAULT_CONFIG, ledCount: 97 })],
    ['loadPreset', () => store().loadPreset({ ...DEFAULT_CONFIG, ledCount: 97 })],
  ])('%s changes it', (_, change) => {
    change();
    expect(store().topology.totalLEDs).toBe(97);
    expect(main().endLED).toBe(96);
  });

  it('stays the same object while other settings change', () => {
    const before = store().topology;
    store().updateConfig({ shimmer: 0.5 });
    store().setConfig({ ...store().config, style: 'fire' });
    expect(store().topology).toBe(before);
  });

  it('leaves several blades as they are', () => {
    store().setTopology(STAFF_TOPOLOGY);
    store().updateConfig({ ledCount: 97 });
    store().setConfig({ ...DEFAULT_CONFIG, ledCount: 50 });
    expect(store().topology).toBe(STAFF_TOPOLOGY);
  });

  it('reaches the engine, also when only the shape changes', () => {
    const { result } = renderHook(() => useBladeEngine());
    const engine = () => result.current.engineRef.current!;
    expect(engine().getPixels()).toHaveLength(DEFAULT_CONFIG.ledCount * 3);
    act(() => store().updateConfig({ ledCount: 97 }));
    expect(engine().getPixels()).toHaveLength(97 * 3);
    act(() => store().updateConfig({ ledCount: CROSSGUARD_TOPOLOGY.totalLEDs }));
    act(() => store().setTopology(CROSSGUARD_TOPOLOGY));
    expect(engine().topology).toBe(CROSSGUARD_TOPOLOGY);
  });

  it('follows the Hardware page', () => {
    render(<HardwarePanel />);
    fireEvent.change(screen.getByTestId('hw-led-override'), { target: { value: '88' } });
    expect(store().topology.totalLEDs).toBe(88);
  });
});
