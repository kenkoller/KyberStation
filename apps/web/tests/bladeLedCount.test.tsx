// @vitest-environment jsdom
// The preview has as many LEDs as the design says, whichever way the number changed.
import { cleanup, fireEvent, render, renderHook, screen, act } from '@testing-library/react';
import { DEFAULT_TOPOLOGY, saberTopology } from '@kyberstation/engine';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HardwarePanel } from '@/components/editor/HardwarePanel';
import { useBladeEngine } from '@/hooks/useBladeEngine';
import { changeSaber } from '@/lib/changeSaber';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

const store = () => useBladeStore.getState();
const main = () => store().topology.segments[0];
const fresh = useBladeStore.getInitialState();

const freshSabers = useSaberProfileStore.getInitialState();

beforeEach(() => {
  localStorage.clear();
  useBladeStore.setState(fresh, true);
  useSaberProfileStore.setState(freshSabers, true);
});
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

  it('is the main blade of a saber with more, and the others move along', () => {
    store().setTopology(saberTopology('crossguard', { mainLeds: 144, otherLeds: 26 }));
    store().updateConfig({ ledCount: 97 });
    const { segments, totalLEDs } = store().topology;
    expect(segments.map((s) => [s.startLED, s.endLED])).toEqual([[0, 96], [97, 122], [123, 148]]);
    expect(totalLEDs).toBe(149);
  });

  it('reaches the engine, also when only the shape changes', () => {
    const { result } = renderHook(() => useBladeEngine());
    const engine = () => result.current.engineRef.current!;
    expect(engine().getPixels()).toHaveLength(DEFAULT_CONFIG.ledCount * 3);
    act(() => store().updateConfig({ ledCount: 97 }));
    expect(engine().getPixels()).toHaveLength(97 * 3);
    act(() => store().setTopology(saberTopology('crossguard', { mainLeds: 97, otherLeds: 26 })));
    expect(engine().topology).toBe(store().topology);
    expect(engine().getPixels()).toHaveLength(149 * 3);
  });

  it('has the blades of the saber in use', () => {
    renderHook(() => useBladeEngine());
    act(() => void changeSaber({ layout: { shape: 'staff' } }));
    expect(store().topology).toMatchObject({ presetId: 'staff', totalLEDs: DEFAULT_CONFIG.ledCount * 2 });
    act(() => void changeSaber({ layout: undefined }));
    expect(store().topology).toMatchObject({ presetId: 'single', totalLEDs: DEFAULT_CONFIG.ledCount });
  });

  it('puts the open design on the blade of the saber you switch to', () => {
    renderHook(() => useBladeEngine());
    const sabers = useSaberProfileStore.getState();
    const shoto = sabers.createProfile('Shoto');
    sabers.updateProfile(shoto.id, { bladeLeds: 60, blade: { inches: 20, strips: 2 } });
    act(() => sabers.switchProfile(shoto.id));
    expect(store().config).toMatchObject({ ledCount: 60, stripType: 'dual-neo' });
    expect(main().endLED).toBe(59);
  });

  it('follows the Hardware page', () => {
    render(<HardwarePanel />);
    fireEvent.change(screen.getByTestId('hw-led-override'), { target: { value: '88' } });
    expect(store().topology.totalLEDs).toBe(88);
  });
});
