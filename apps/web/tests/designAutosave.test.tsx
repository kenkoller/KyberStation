// @vitest-environment jsdom
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { WORKING_DESIGN_KEY, readWorkingDesign, useDesignAutosave } from '@/hooks/useDesignAutosave';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';

const store = useBladeStore;
const MINE = { ...DEFAULT_CONFIG, name: 'Mine', style: 'unstable', ledCount: 100 };

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  store.setState(store.getInitialState(), true);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** A reload keeps localStorage and nothing else. */
function reload() {
  cleanup();
  store.setState(store.getInitialState(), true);
}

describe('useDesignAutosave', () => {
  it('brings an edited design back after a reload', () => {
    renderHook(() => useDesignAutosave());
    store.getState().loadPreset(MINE);
    vi.runAllTimers();

    reload();
    renderHook(() => useDesignAutosave());
    expect(store.getState().config).toMatchObject({ name: 'Mine', style: 'unstable' });
    expect(store.getState().topology.totalLEDs).toBe(100);
  });

  it('saves an edit made just before the page closes', () => {
    renderHook(() => useDesignAutosave());
    store.getState().setStyle('fire');
    window.dispatchEvent(new Event('pagehide'));
    expect(readWorkingDesign()?.style).toBe('fire');
  });

  it('does not replace a design that arrived by link or gallery', () => {
    localStorage.setItem(WORKING_DESIGN_KEY, JSON.stringify(MINE));
    store.getState().loadPreset({ ...DEFAULT_CONFIG, name: 'Shared' });
    renderHook(() => useDesignAutosave());
    expect(store.getState().config.name).toBe('Shared');
  });

  it.each(['not json', 'null', '{"style":3}', '{"style":"stable"}'])('ignores bad data: %s', (raw) => {
    localStorage.setItem(WORKING_DESIGN_KEY, raw);
    renderHook(() => useDesignAutosave());
    expect(store.getState().config).toBe(DEFAULT_CONFIG);
  });
});
