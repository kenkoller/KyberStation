// @vitest-environment jsdom
// Another look on the same saber: its LEDs and its buttons stay as they were.
import { act, renderHook } from '@testing-library/react';
import { ALL_PRESETS } from '@kyberstation/presets';
import { beforeEach, expect, it } from 'vitest';
import { useSurpriseMe } from '@/components/editor/Randomizer';
import { WORKING_DESIGN_KEY } from '@/hooks/useDesignAutosave';
import { onThisSaber } from '@/lib/onThisSaber';
import { openLook } from '@/lib/simple/design';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';

const MINE = { ledCount: 128, propFileId: 'sa22c', gestureDefines: ['DUAL_POWER_BUTTONS'] };
const sting = ALL_PRESETS.find((p) => p.name === 'Sting')!.config;

beforeEach(() => {
  localStorage.clear();
  useBladeStore.setState(useBladeStore.getInitialState(), true);
});

it('a preset takes the LEDs and buttons of the saber, and nothing else of the open design', () => {
  useBladeStore.getState().updateConfig({ ...MINE, shimmer: 0.77 });
  expect(onThisSaber(sting)).toEqual({ ...sting, ...MINE });
  expect(openLook({ config: sting }, useBladeStore.getState().config)).toEqual({ ...sting, ...MINE });
});

it('a design saved with its own buttons keeps them', () => {
  useBladeStore.getState().updateConfig(MINE);
  expect(onThisSaber({ ...DEFAULT_CONFIG, propFileId: 'bc' })).toMatchObject({ propFileId: 'bc', ledCount: 128 });
});

it('coming from the home page, the saber of the last visit counts', () => {
  localStorage.setItem(WORKING_DESIGN_KEY, JSON.stringify({ ...DEFAULT_CONFIG, ...MINE }));
  expect(onThisSaber(sting)).toMatchObject(MINE);
});

it('Surprise Me keeps them too', () => {
  useBladeStore.getState().updateConfig(MINE);
  const { result } = renderHook(() => useSurpriseMe());
  act(() => result.current.surprise());
  expect(useBladeStore.getState().config).toMatchObject({ name: 'Randomized', ...MINE });
});
