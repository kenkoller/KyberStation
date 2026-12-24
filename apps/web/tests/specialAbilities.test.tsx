// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { useBladeEngine } from '@/hooks/useBladeEngine';
import { buildChassisConfigFile, configPreset } from '@/lib/chassisConfig';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';

afterEach(cleanup);

describe('Two Spells in the exported config.h', () => {
  const exported = (style: string) =>
    buildChassisConfigFile({ hardwareProfileId: '89sabers-v3.9-bt' }, [
      configPreset({ ...DEFAULT_CONFIG, style }, { fontName: 'font', presetName: style }),
    ])!;

  it("swaps the chassis's own preset gesture for special abilities", () => {
    expect(exported('stable')).toContain('#define FETT263_MULTI_PHASE');
    expect(exported('stable')).not.toContain('FETT263_SPECIAL_ABILITIES');
    expect(exported('twoSpells')).toContain('#define FETT263_SPECIAL_ABILITIES');
    expect(exported('twoSpells')).not.toContain('#define FETT263_MULTI_PHASE');
  });
});

describe('the preview engine follows the store', () => {
  it('casts an ability once per press and takes the battery level', () => {
    useBladeStore.setState({ ability: { id: 4, count: 7 } });
    const { result, rerender } = renderHook(() => useBladeEngine());
    rerender();
    const engine = result.current.engineRef.current!;
    const cast = vi.spyOn(engine, 'triggerUserEffect');

    act(() => useBladeStore.getState().castAbility(3));
    act(() => useBladeStore.getState().setMotionSim({ battery: 20 }));
    expect(cast.mock.calls).toEqual([[3]]);
    expect(engine.batteryLevel).toBeCloseTo(0.2);

    act(() => useBladeStore.getState().castAbility(3));
    expect(cast).toHaveBeenCalledTimes(2);
    act(() => useBladeStore.getState().setMotionSim({ battery: 100 }));
  });
});
