// @vitest-environment jsdom
import { beforeEach, expect, it } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { ALL_PRESETS } from '@kyberstation/presets';
import { useDesignAutosave } from '@/hooks/useDesignAutosave';
import { openGalleryBlade, openOwnBlade } from '@/lib/openInEditor';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { unlinkOpenPreset, useOpenPresetStore } from '@/stores/openPresetStore';

const store = useBladeStore;
const VADER = ALL_PRESETS.find((p) => p.name === 'Darth Vader')!;

/** Going to the editor with a full page load: only localStorage is left. */
function arriveInEditor() {
  cleanup();
  unlinkOpenPreset();
  store.setState(store.getInitialState(), true);
  renderHook(() => useDesignAutosave());
}

beforeEach(() => {
  cleanup();
  localStorage.clear();
  unlinkOpenPreset();
  store.setState(store.getInitialState(), true);
});

it('a gallery blade is still open after the editor loads as a new page', () => {
  openGalleryBlade(VADER);
  arriveInEditor();
  expect(store.getState().config).toMatchObject({ name: VADER.config.name, baseColor: VADER.config.baseColor });
});

it('it goes on the saber they have, also when that is only known from the last visit', () => {
  store.getState().loadPreset({ ...DEFAULT_CONFIG, ledCount: 97, stripType: 'dual-neo' });
  renderHook(() => useDesignAutosave()).unmount();
  arriveInEditor();
  cleanup();
  store.setState(store.getInitialState(), true);

  openGalleryBlade(VADER);
  arriveInEditor();
  expect(store.getState().config).toMatchObject({ name: VADER.config.name, ledCount: 97, stripType: 'dual-neo' });
});

it('a saved blade comes back with its link, so Save updates it', () => {
  openOwnBlade({ id: 'mine', config: { ...DEFAULT_CONFIG, name: 'Mine', style: 'fire' } });
  arriveInEditor();
  expect(store.getState().config).toMatchObject({ name: 'Mine', style: 'fire' });
  expect(useOpenPresetStore.getState().id).toBe('mine');

  openGalleryBlade(VADER);
  arriveInEditor();
  expect(useOpenPresetStore.getState().id).toBeNull();
});
