// @vitest-environment jsdom
//
// Background restore and sync hooks must not replace a design the user chose
// or saved.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useImportBatchHydration } from '@/hooks/useImportBatchHydration';
import { activatePresetEntry, usePresetListSync } from '@/hooks/usePresetListSync';
import { useSharedConfig } from '@/hooks/useSharedConfig';
import { encodeGlyphFromConfig } from '@/lib/sharePack/kyberGlyph';
import { useBladeStore } from '@/stores/bladeStore';
import { usePresetListStore } from '@/stores/presetListStore';
import { useUIStore } from '@/stores/uiStore';
import { useUserPresetStore, type UserPreset } from '@/stores/userPresetStore';

const named = (name: string) => ({ ...useBladeStore.getInitialState().config, name });
const bladeName = () => useBladeStore.getState().config.name;

beforeEach(() => {
  useBladeStore.setState(useBladeStore.getInitialState(), true);
  window.history.replaceState(null, '', '/editor');
});
afterEach(() => vi.useRealTimers());

describe('restoring the last import', () => {
  const imported: UserPreset = {
    id: 'p1', name: 'OldImport', tags: [], config: named('OldImport'), createdAt: 0, updatedAt: 0,
  };
  const finishLoading = () => act(() => useUserPresetStore.setState({ presets: [imported], isLoading: false }));

  beforeEach(() => {
    useUIStore.setState({ recentImportBatch: [{ id: 'p1', name: 'OldImport' }, { id: 'p2', name: 'B' }] });
    useUserPresetStore.setState({ presets: [], isLoading: true });
  });

  it.each(['before', 'after'])('does not replace a design opened from a share link %s it', async (order) => {
    window.history.replaceState(null, '', `/editor?s=${encodeGlyphFromConfig(named('Friend Share'))}`);
    const { result } = renderHook(() => {
      useImportBatchHydration();
      return useSharedConfig();
    });
    if (order === 'after') finishLoading();
    await waitFor(() => expect(result.current.settled).toBe(true));
    if (order === 'before') finishLoading();
    expect(bladeName()).toBe('Friend Share');
  });

  it('still fills an untouched editor', () => {
    renderHook(() => useImportBatchHydration());
    finishLoading();
    expect(bladeName()).toBe('OldImport');
  });
});

describe('usePresetListSync', () => {
  const entryName = () => usePresetListStore.getState().entries[0].config.name;
  const settle = () => act(() => vi.advanceTimersByTime(700));

  beforeEach(() => {
    vi.useFakeTimers();
    usePresetListStore.setState({
      entries: [{ id: 'e1', presetName: 'Mine', fontName: 'mine', config: named('Mine') }],
      activeEntryId: 'e1',
    });
  });

  it('a reload with a remembered active entry does not write the default design into it', () => {
    renderHook(() => usePresetListSync());
    settle();
    expect(entryName()).toBe('Mine');
    expect(usePresetListStore.getState().activeEntryId).toBeNull();
  });

  it('edits reach the active entry; loading another design does not', () => {
    renderHook(() => usePresetListSync());
    act(() => activatePresetEntry('e1'));
    act(() => useBladeStore.getState().updateConfig({ ignitionMs: 1234 }));
    settle();
    expect(usePresetListStore.getState().entries[0].config.ignitionMs).toBe(1234);

    act(() => useBladeStore.getState().loadPreset(named('Gallery Vader')));
    settle();
    expect(entryName()).toBe('Mine');
  });
});
