// @vitest-environment jsdom
//
// Background restore hooks must not replace a design the user chose
// or saved.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useImportBatchHydration } from '@/hooks/useImportBatchHydration';
import { useSharedConfig } from '@/hooks/useSharedConfig';
import { encodeGlyphFromConfig } from '@/lib/sharePack/kyberGlyph';
import { useBladeStore } from '@/stores/bladeStore';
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
