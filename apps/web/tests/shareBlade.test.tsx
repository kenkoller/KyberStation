// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { ShareButton } from '@/components/layout/ShareButton';
import { ShareDialog } from '@/components/shared/ShareDialog';
import { useHistoryTracking } from '@/hooks/useHistoryTracking';
import { useUndoRedo } from '@/hooks/useUndoRedo';
import { WORKING_DESIGN_KEY } from '@/hooks/useDesignAutosave';
import { importBlades } from '@/lib/backup';
import { serializeCollection, serializeConfig } from '@/lib/bladeConfigIO';
import * as fontDB from '@/lib/fontDB';
import { keepForUndo, openSentBlade } from '@/lib/sentBlade';
import { decodeGlyphToConfig } from '@/lib/sharePack/kyberGlyph';
import { toast } from '@/lib/toastManager';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { useHistoryStore } from '@/stores/historyStore';
import { useUserPresetStore } from '@/stores/userPresetStore';

const writeText = vi.fn(async (_text: string) => {});
const design = () => useBladeStore.getState().config;
const file = (text: string) => new File([text], 'blade.json', { type: 'application/json' });
const own = { ...DEFAULT_CONFIG, name: 'My own', style: 'fire', ledCount: 128 };
const theirs = { ...DEFAULT_CONFIG, name: 'From a friend', style: 'aurora', ledCount: 100 };
const saved = (config: typeof own) => ({ id: config.name, name: config.name, tags: [], config, createdAt: 1, updatedAt: 1 });

beforeEach(() => {
  localStorage.clear();
  writeText.mockClear();
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  vi.spyOn(fontDB, 'bulkPutUserPresets').mockResolvedValue();
  useBladeStore.setState(useBladeStore.getInitialState(), true);
  useHistoryStore.getState().clearHistory();
  useUserPresetStore.setState({ presets: [], isLoading: false });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('the share dialog', () => {
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

  it('copies a link that opens this blade, and says so', async () => {
    const success = vi.spyOn(toast, 'success');
    useBladeStore.getState().loadPreset(own);
    render(<ShareDialog onClose={() => {}} />);
    press('Copy link');
    await waitFor(() => expect(success).toHaveBeenCalledWith(expect.stringContaining('Link copied')));
    const link = new URL(writeText.mock.calls[0][0]);
    expect(decodeGlyphToConfig(link.searchParams.get('s')!)).toEqual(own);
  });

  it('offers the way a phone sends things, where there is one', async () => {
    const share = vi.fn(async (_data: { title: string; url: string }) => {});
    render(<ShareDialog onClose={() => {}} />);
    expect(screen.queryByRole('button', { name: 'Send link' })).toBeNull();
    cleanup();
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    render(<ShareDialog onClose={() => {}} />);
    press('Send link');
    await waitFor(() => expect(share).toHaveBeenCalledOnce());
    expect(share.mock.calls[0][0].url).toContain('/editor?s=');
    Reflect.deleteProperty(navigator, 'share');
  });

  it('opens a file someone sent, and closes', async () => {
    const close = vi.fn();
    useBladeStore.getState().loadPreset(own);
    render(<ShareDialog onClose={close} />);
    fireEvent.change(screen.getByLabelText('Blade file'), { target: { files: [file(serializeConfig(theirs))] } });
    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(design()).toEqual({ ...theirs, ledCount: 128 });
  });

  it('is behind the Share button', async () => {
    render(<ShareButton />);
    press('Share');
    expect(await screen.findByRole('dialog', { name: 'Share this blade' })).toBeTruthy();
  });
});

describe('a file', () => {
  it('with one blade can be added to My blades as well', async () => {
    const success = vi.spyOn(toast, 'success');
    await importBlades(file(serializeConfig(theirs)));
    expect(useUserPresetStore.getState().presets).toMatchObject([{ name: 'From a friend', config: theirs }]);
    await waitFor(() => expect(success).toHaveBeenCalledWith('Added 1 blade to My blades.'));
  });

  it('with several blades adds them, and leaves the open one alone', async () => {
    const close = vi.fn();
    useBladeStore.getState().loadPreset(own);
    render(<ShareDialog onClose={close} />);
    const several = serializeCollection([saved(own), saved(theirs)]);
    fireEvent.change(screen.getByLabelText('Blade file'), { target: { files: [file(several)] } });
    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(useUserPresetStore.getState().presets).toHaveLength(2);
    expect(design()).toEqual(own);
  });
});

describe('Undo after a blade from a link', () => {
  const editor = () => {
    const { result } = renderHook(() => {
      useHistoryTracking();
      return useUndoRedo();
    });
    return result;
  };

  it('brings back the design of the last visit, which the link replaced', () => {
    localStorage.setItem(WORKING_DESIGN_KEY, JSON.stringify(own));
    openSentBlade(theirs);
    const undo = editor();
    expect(design().name).toBe('From a friend');
    undo.current.undo();
    expect(design()).toEqual(own);
  });

  it('has nothing to go back to for a new visitor', () => {
    openSentBlade(theirs);
    expect(design()).toEqual(theirs);
    expect(editor().current.canUndo).toBe(false);
  });

  it('works for a gallery blade opened by address too', () => {
    localStorage.setItem(WORKING_DESIGN_KEY, JSON.stringify(own));
    keepForUndo();
    useBladeStore.getState().loadPreset(theirs);
    editor().current.undo();
    expect(design()).toEqual(own);
  });

  it('has no empty step after coming back from another page', () => {
    useBladeStore.getState().loadPreset(own);
    editor();
    cleanup();
    editor();
    expect(useHistoryStore.getState().past).toHaveLength(1);
  });
});
