// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { SaveDialog } from '@/components/simple/SaveDialog';
import { useDesignAutosave } from '@/hooks/useDesignAutosave';
import { BACKUP_REMINDER_KEY, importBlades } from '@/lib/backup';
import { parseCollection, serializeCollection } from '@/lib/bladeConfigIO';
import * as fontDB from '@/lib/fontDB';
import { toast } from '@/lib/toastManager';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { beginHistoryRestore, endHistoryRestore } from '@/stores/historyRestoreFlag';
import { openSavedPreset, unlinkOpenPreset, useOpenPresetStore } from '@/stores/openPresetStore';
import { useUserPresetStore, type UserPreset } from '@/stores/userPresetStore';

const blade = (name: string, extra: Partial<UserPreset> = {}): UserPreset => ({
  id: name,
  name,
  tags: [],
  config: { ...DEFAULT_CONFIG, name },
  createdAt: 1,
  updatedAt: 1,
  ...extra,
});
const presets = () => useUserPresetStore.getState().presets;
const names = () => presets().map((p) => p.name);
const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const file = (text: string) => new File([text], 'blades.json', { type: 'application/json' });

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(fontDB, 'saveUserPresetToDB').mockResolvedValue();
  vi.spyOn(fontDB, 'bulkPutUserPresets').mockResolvedValue();
  unlinkOpenPreset();
  useBladeStore.setState(useBladeStore.getInitialState(), true);
  useUserPresetStore.setState({ presets: [], isLoading: false });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('the save panel', () => {
  it('keeps name, notes and tags', async () => {
    const success = vi.spyOn(toast, 'success');
    render(<SaveDialog onClose={() => {}} />);
    type(/^Name/, 'Mine');
    type(/^Notes/, 'For dueling');
    type(/^Tags/, 'red, dueling, red,');
    press('Save');
    expect(presets()).toMatchObject([
      { name: 'Mine', description: 'For dueling', tags: ['red', 'dueling'], config: { name: 'Mine' } },
    ]);
    await waitFor(() => expect(success).toHaveBeenCalledWith('Saved "Mine" to My blades'));
  });

  it('Save updates the preset that was opened', () => {
    useUserPresetStore.setState({ presets: [blade('Mine', { description: 'Old', tags: ['a'] }), blade('Other')] });
    openSavedPreset(presets()[0]);
    useBladeStore.getState().setStyle('fire');
    render(<SaveDialog onClose={() => {}} />);
    expect((screen.getByLabelText(/^Notes/) as HTMLTextAreaElement).value).toBe('Old');
    press('Save');
    expect(presets()).toHaveLength(2);
    expect(presets()[0]).toMatchObject({ id: 'Mine', description: 'Old', tags: ['a'], config: { style: 'fire' } });
  });

  it('Save as new makes a copy, and the next Save updates the copy', () => {
    useUserPresetStore.setState({ presets: [blade('Mine')] });
    openSavedPreset(presets()[0]);
    useBladeStore.getState().setStyle('fire');
    const view = render(<SaveDialog onClose={() => {}} />);
    press('Save as new');
    expect(names()).toEqual(['Mine 2', 'Mine']);
    expect(presets()[1].config.style).toBe('stable');
    view.unmount();

    useBladeStore.getState().setStyle('aurora');
    render(<SaveDialog onClose={() => {}} />);
    press('Save');
    expect(presets().map((p) => p.config.style)).toEqual(['aurora', 'stable']);
  });

  it('never replaces a blade of the same name without asking', () => {
    useUserPresetStore.setState({ presets: [blade('Mine')] });
    render(<SaveDialog onClose={() => {}} />);
    type(/^Name/, 'mine');
    fireEvent.submit(screen.getByLabelText(/^Name/).closest('form')!);
    expect(names()).toEqual(['mine 2', 'Mine']);
  });
});

describe('which preset is open', () => {
  const openId = () => useOpenPresetStore.getState().id;
  const { loadPreset, setConfig, setStyle } = useBladeStore.getState();

  it('survives edits but not another design', () => {
    openSavedPreset(blade('Mine'));
    setStyle('fire');
    expect(openId()).toBe('Mine');
    loadPreset({ ...DEFAULT_CONFIG, name: 'Vader' });
    expect(openId()).toBeNull();
  });

  it('is forgotten when undo steps back to the design before it', () => {
    const before = useBladeStore.getState().config;
    openSavedPreset(blade('Mine'));
    beginHistoryRestore();
    setConfig(before);
    endHistoryRestore();
    expect(openId()).toBeNull();
  });

  it('comes back after a reload, together with its design', () => {
    vi.useFakeTimers();
    try {
      renderHook(() => useDesignAutosave());
      openSavedPreset(blade('Mine'));
      vi.runAllTimers();
      cleanup();
      unlinkOpenPreset();
      useBladeStore.setState(useBladeStore.getInitialState(), true);
      renderHook(() => useDesignAutosave());
      expect(useBladeStore.getState().config.name).toBe('Mine');
      expect(openId()).toBe('Mine');

      loadPreset({ ...DEFAULT_CONFIG, name: 'Vader' });
      vi.runAllTimers();
      cleanup();
      useBladeStore.setState(useBladeStore.getInitialState(), true);
      renderHook(() => useDesignAutosave());
      expect(useBladeStore.getState().config.name).toBe('Vader');
      expect(openId()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('export and import', () => {
  it('brings back every blade on an empty browser', async () => {
    const all = [blade('A', { description: 'n', tags: ['t'], thumbnail: 'data:image/png;base64,AA==' }), blade('B')];
    await importBlades(file(serializeCollection(all)));
    expect(names()).toEqual(['A', 'B']);
    expect(presets()[0]).toMatchObject({ description: 'n', tags: ['t'], thumbnail: 'data:image/png;base64,AA==' });
  });

  it('changes nothing that is already saved', async () => {
    const mine = blade('A');
    useUserPresetStore.setState({ presets: [mine] });
    const theirs = { ...blade('A'), config: { ...DEFAULT_CONFIG, name: 'A', style: 'fire' } };
    const text = serializeCollection([mine, theirs]);
    await importBlades(file(text));
    expect(names()).toEqual(['A (imported)', 'A']);
    expect(presets()[1]).toBe(mine);

    theirs.config.style = 'aurora';
    await importBlades(file(serializeCollection([theirs])));
    expect(names()).toEqual(['A (imported) 2', 'A (imported)', 'A']);
  });

  it('skips damaged entries and drops what it does not understand', () => {
    const { presets: read, skipped } = parseCollection(
      JSON.stringify({
        $schema: 'kyberstation-collection',
        presets: [
          null,
          { name: 'No config' },
          { ...blade('Huge'), config: { ...DEFAULT_CONFIG, ledCount: 1e9 } },
          { ...blade('Odd'), tags: ['ok', 4, { a: 1 }], description: 7, createdAt: 'x', thumbnail: 'https://example.com/x.png' },
        ],
      }),
    );
    expect(skipped).toBe(3);
    expect(read).toHaveLength(1);
    expect(read[0]).toMatchObject({ name: 'Odd', tags: ['ok'], description: undefined, thumbnail: undefined });
    expect(read[0].createdAt).toBeGreaterThan(1);
  });

  it('says so when the file is not ours', async () => {
    const error = vi.spyOn(toast, 'error');
    await importBlades(file('{"hello":1}'));
    expect(error).toHaveBeenCalledOnce();
    expect(presets()).toEqual([]);
  });

  it('reminds once, at the fifth blade', async () => {
    const info = vi.spyOn(toast, 'info');
    const saveOne = async (name: string) => {
      const saved = vi.fn();
      render(<SaveDialog onClose={() => {}} onSaved={saved} />);
      type(/^Name/, name);
      press('Save');
      await waitFor(() => expect(saved).toHaveBeenCalled());
      cleanup();
      unlinkOpenPreset();
    };
    useUserPresetStore.setState({ presets: ['A', 'B', 'C'].map((n) => blade(n)) });
    await saveOne('Fourth');
    expect(info).not.toHaveBeenCalled();
    await saveOne('Fifth');
    await saveOne('Sixth');
    expect(info).toHaveBeenCalledOnce();
    expect(localStorage.getItem(BACKUP_REMINDER_KEY)).toBeTruthy();
  });
});
