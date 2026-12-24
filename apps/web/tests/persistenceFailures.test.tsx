// @vitest-environment jsdom
//
// A failed save must reach the user, and damaged stored data must not crash
// the panels that list it. jsdom has no IndexedDB, which stands in for a
// browser that blocks it.

import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SavePresetButton } from '@/components/editor/SavePresetButton';
import { SaberProfileManager } from '@/components/editor/SaberProfileManager';
import { addToQueueWithToast } from '@/lib/addToQueue';
import * as fontDB from '@/lib/fontDB';
import { __resetSaveFailuresForTesting } from '@/lib/persistFailure';
import { toast } from '@/lib/toastManager';
import { useBladeStore } from '@/stores/bladeStore';
import { usePresetListStore } from '@/stores/presetListStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { useUserPresetStore } from '@/stores/userPresetStore';

const config = () => useBladeStore.getState().config;
let success: MockInstance<typeof toast.success>;
let error: MockInstance<typeof toast.error>;

beforeEach(() => {
  localStorage.clear();
  __resetSaveFailuresForTesting();
  useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
  usePresetListStore.setState({ entries: [], activeEntryId: null });
  success = vi.spyOn(toast, 'success');
  error = vi.spyOn(toast, 'error');
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('full or blocked storage', () => {
  it('Add to Queue reports the failure and does not claim success', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    expect(addToQueueWithToast(config()).persisted).toBe(false);
    expect(success).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("Couldn't save your saber profiles"));

    usePresetListStore.getState().addEntry({ presetName: 'P', fontName: 'p', config: config() });
    expect(error).toHaveBeenLastCalledWith(expect.stringContaining("Couldn't save your preset list"));
  });

  it('the Save button says "Saved" only after IndexedDB accepted the preset', async () => {
    render(<SavePresetButton />);
    const save = () => {
      fireEvent.click(screen.getByTestId('save-preset-button'));
      fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Keeper' } });
      fireEvent.submit(screen.getByLabelText('Name').closest('form')!);
    };
    save();
    await waitFor(() => expect(error).toHaveBeenCalledWith(expect.stringContaining("Couldn't save your blades")));
    expect(success).not.toHaveBeenCalled();

    vi.spyOn(fontDB, 'saveUserPresetToDB').mockResolvedValue();
    save();
    expect(success).not.toHaveBeenCalled();
    await waitFor(() => expect(success).toHaveBeenCalledWith('Saved "Keeper" to My blades'));
  });

  it('a failed preset load ends the loading state and tells the user', async () => {
    await useUserPresetStore.getState().hydrate();
    expect(useUserPresetStore.getState().isLoading).toBe(false);
    expect(error).toHaveBeenCalledWith(expect.stringContaining("Couldn't load My blades"));
  });
});

describe('damaged saber profiles', () => {
  const entry = (id: string, c: unknown) => ({ id, order: 0, presetName: id, fontName: id, source: { type: 'inline' }, config: c });
  const profile = () => ({
    id: 'p',
    name: 'Mixed',
    presetEntries: [],
    cardConfigs: [{ id: 'c', name: 'c', entries: [entry('bad', null), entry('empty', {}), entry('good', config())] }],
    activeCardConfigId: 'c',
  });

  it('import skips unusable presets, says so, and the panel renders', () => {
    const warning = vi.spyOn(toast, 'warning');
    const imported = useSaberProfileStore.getState().importProfile(JSON.stringify(profile()))!;
    expect(imported.cardConfigs[0].entries.map((e) => e.id)).toEqual(['good']);
    expect(warning).toHaveBeenCalledWith(expect.stringContaining('Skipped 2 preset(s)'));
    useSaberProfileStore.getState().switchProfile(imported.id);
    expect(() => render(<SaberProfileManager />)).not.toThrow();
  });

  it('a null config stored by an older version is dropped on load', async () => {
    localStorage.setItem(
      'kyberstation-saber-profiles',
      JSON.stringify({ profiles: [profile()], activeProfileId: 'p' }),
    );
    vi.resetModules();
    const fresh = await import('@/stores/saberProfileStore');
    const [loaded] = fresh.useSaberProfileStore.getState().profiles;
    expect(loaded.cardConfigs[0].entries.map((e) => e.id)).not.toContain('bad');
    expect(loaded.cardConfigs[0].entries.map((e) => e.id)).toContain('good');
  });
});
