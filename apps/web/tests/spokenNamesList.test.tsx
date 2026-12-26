// @vitest-environment jsdom
// Recording names on the list for the saber, and keeping them with their presets.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/fontDB', async (original) => ({ ...(await original<object>()), ...(await import('./fixtures/names/recordings')).db }));
vi.mock('@/lib/nameSound', async (original) => ({ ...(await original<object>()), toNameSound: vi.fn() }));

import { SaberList } from '@/components/shared/SaberList';
import { activeCard } from '@/lib/activeCard';
import { addConfigToQueue } from '@/lib/addToQueue';
import { clearOutRecordings, keepSpokenName } from '@/lib/nameRecordings';
import { NameSoundError, toNameSound } from '@/lib/nameSound';
import { RECORD_AT_MOST_MS } from '@/lib/nameSources';
import { movePreset, renamePreset, setPresetSounds, takeOff, undoListChange, updatePreset } from '@/lib/saberList';
import { queuedDesigns } from '@/lib/saberPaths';
import { DEFAULT_CONFIG } from '@/stores/bladeStore';
import { useSaberProfileStore, type CardPresetEntry } from '@/stores/saberProfileStore';
import { kept } from './fixtures/names/recordings';

const sabers = () => useSaberProfileStore.getState();
const saber = () => sabers().getActiveProfile()!;
const list = () => activeCard(saber())!.entries;
const entry = (name: string) => list().find((e) => e.presetName === name)!;
const sound = (words: string) => ({ wav: new TextEncoder().encode(words).buffer as ArrayBuffer, seconds: 1.2, cut: false });
const words = (e: CardPresetEntry) => (e.spokenName ? new TextDecoder().decode(kept.get(e.spokenName.recording)?.data) : null);
const keep = (name: string, says = name) => act(() => keepSpokenName(entry(name).id, sound(says)));

beforeEach(() => {
  localStorage.clear();
  kept.clear();
  useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
  sabers().assignChassis('89sabers-v3.9', 'Mine');
  for (const name of ['One', 'Two', 'Three']) addConfigToQueue({ ...DEFAULT_CONFIG, name });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('a recording stays with its preset', () => {
  it('when presets are moved, renamed, or changed', async () => {
    await keep('One');
    await keep('Three');
    movePreset(2, 0);
    renamePreset(entry('Three').id, 'Drei');
    setPresetSounds(entry('One').id, 'Vortex;common');
    updatePreset(entry('One').id, { ...DEFAULT_CONFIG, name: 'One', style: 'fire' });
    expect(list().map((e) => [e.presetName, words(e)])).toEqual([['Drei', 'Three'], ['One', 'One'], ['Two', null]]);
    expect(entry('Drei').spokenName!.says).toBe('Three');
  });

  it('in the folder it has, also when it is recorded again, and each preset has its own', async () => {
    await keep('One');
    await keep('Two');
    const { folder, recording } = entry('One').spokenName!;
    await keep('One', 'better');
    expect(entry('One').spokenName).toMatchObject({ folder, says: 'One', seconds: 1.2 });
    expect(entry('One').spokenName!.recording).not.toBe(recording);
    expect(words(entry('One'))).toBe('better');
    expect(entry('Two').spokenName!.folder).not.toBe(folder);
    undoListChange();
    expect(words(entry('One'))).toBe('One');
  });

  it('on a copy of the list, which gets a folder of its own once it is recorded anew', async () => {
    await keep('One');
    const first = activeCard(saber())!;
    sabers().setSayNames(saber().id, first.id, true);
    const copy = sabers().duplicateCardConfig(saber().id, first.id);
    sabers().setActiveCardConfig(saber().id, copy);
    expect(entry('One').spokenName).toEqual(first.entries[0]!.spokenName);
    expect(activeCard(saber())!.sayNames).toBe(true);
    await keep('One', 'other');
    expect(entry('One').spokenName!.folder).not.toBe(first.entries[0]!.spokenName!.folder);
    expect(words(first.entries[0]!)).toBe('One');
  });

  it('after a reload, with only a reference in the browser storage of the list', async () => {
    await keep('One', 'a long recording');
    const saved = localStorage.getItem('kyberstation-saber-profiles')!;
    expect(saved).toContain(entry('One').spokenName!.recording);
    expect(saved).not.toContain('a long recording');
  });

  it('in a saber file, but a changed file can name no other folder', async () => {
    await keep('One');
    await keep('Two');
    sabers().setSayNames(saber().id, saber().cardConfigs[0]!.id, true);
    const file = sabers().exportProfile(saber().id)!.replace(entry('Two').spokenName!.folder, '../../x');
    const [one, two] = sabers().importProfile(file)!.cardConfigs[0]!.entries;
    expect(one!.spokenName).toEqual(entry('One').spokenName);
    expect(two!.spokenName).toBeUndefined();
  });
});

describe('recordings nobody needs', () => {
  const later = () => act(() => vi.advanceTimersByTimeAsync(1500));
  let stop = () => {};
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('requestIdleCallback', undefined);
    stop = clearOutRecordings();
  });
  afterEach(() => stop());

  it('are deleted once Undo can no longer bring them back', async () => {
    await keep('One');
    await keep('Two');
    takeOff(new Set([entry('One').id]));
    await later();
    expect(kept.size).toBe(2);
    undoListChange();
    await later();
    expect([kept.size, words(entry('One'))]).toEqual([2, 'One']);
    takeOff(new Set([entry('One').id]));
    movePreset(0, 1);
    await later();
    expect([...kept.keys()]).toEqual([entry('Two').spokenName!.recording]);
  });

  it('are deleted with their saber, unless another one uses them', async () => {
    await keep('One');
    await keep('Two');
    const other = sabers().createProfile('Other');
    sabers().copyPresetsToProfile(saber().id, other.id, [entry('One').id]);
    const { recording } = entry('One').spokenName!;
    sabers().deleteProfile(sabers().profiles[0]!.id);
    await later();
    expect([...kept.keys()]).toEqual([recording]);
  });

  it('go when their preset left the list while it was being recorded', async () => {
    const { id } = entry('One');
    takeOff(new Set([id]));
    await act(() => keepSpokenName(id, sound('late')));
    expect(kept.size).toBe(0);
  });

  it('stay while the list saved in the browser still has them, as when its storage is full', async () => {
    await keep('One');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    takeOff(new Set([entry('One').id]));
    movePreset(0, 1);
    await later();
    expect(kept.size).toBe(1);
  });

  it('are looked for once at the start, but not among the newest', async () => {
    stop();
    await keep('One');
    kept.set('left-over', { data: new ArrayBuffer(1), savedAt: Date.now() - 2 * 60 * 60 * 1000 });
    kept.set('from-another-window', { data: new ArrayBuffer(1), savedAt: Date.now() });
    kept.get(entry('One').spokenName!.recording)!.savedAt = 0;
    stop = clearOutRecordings();
    await later();
    await later();
    expect([...kept.keys()].sort()).toEqual(['from-another-window', entry('One').spokenName!.recording].sort());
  });
});

// ─── On the screen ───

/** A microphone that records whatever is said to it. */
class Recorder {
  static last: Recorder;
  state = 'inactive';
  mimeType = 'audio/webm';
  ondataavailable = (_: { data: Blob }) => {};
  onstop = () => {};
  constructor(readonly stream: unknown) {
    Recorder.last = this;
  }
  start() {
    this.state = 'recording';
  }
  stop() {
    this.state = 'inactive';
    this.ondataavailable({ data: { arrayBuffer: async () => new ArrayBuffer(3) } as Blob });
    this.onstop();
  }
}

describe('the list', () => {
  const release = vi.fn();
  const ask = vi.fn();
  const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
  const option = () => screen.getByRole('checkbox', { name: 'Say the name of each preset' });

  beforeEach(() => {
    release.mockClear();
    ask.mockReset().mockResolvedValue({ getTracks: () => [{ stop: release }] });
    vi.mocked(toNameSound).mockReset().mockImplementation(async () => sound('spoken'));
    vi.stubGlobal('MediaRecorder', Recorder);
    // jsdom's Blob can't give its bytes back.
    vi.stubGlobal('Blob', class { arrayBuffer = async () => new ArrayBuffer(3); });
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: ask }, configurable: true });
  });

  it('has one option for all presets, off at first, and asks for no microphone by itself', () => {
    render(<SaberList />);
    expect((option() as HTMLInputElement).checked).toBe(false);
    expect(screen.queryByRole('button', { name: 'Record: One' })).toBeNull();
    fireEvent.click(option());
    expect(screen.getAllByRole('button', { name: /^Record: / })).toHaveLength(3);
    expect(screen.getAllByRole('button', { name: /^Choose a file: / })).toHaveLength(3);
    expect(ask).not.toHaveBeenCalled();
  });

  it.each(['Xenopixel V3', 'CFX', 'GH V3', 'Verso'])('does not offer it for a %s', (boardType) => {
    act(() => {
      sabers().setSayNames(saber().id, saber().cardConfigs[0]!.id, true);
      sabers().updateProfile(saber().id, { boardType });
    });
    render(<SaberList />);
    expect(screen.queryByRole('checkbox', { name: 'Say the name of each preset' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Record/ })).toBeNull();
  });

  it('records a name, plays it back, and lets go of the microphone', async () => {
    render(<SaberList />);
    fireEvent.click(option());
    press('Record: Two');
    const stopButton = await screen.findByRole('button', { name: 'Stop' });
    expect(document.activeElement).toBe(stopButton);
    expect(screen.getByText(/Say “Two”, then press Stop/)).toBeTruthy();
    expect(release).not.toHaveBeenCalled();
    fireEvent.click(stopButton);
    const play = await screen.findByRole('button', { name: 'Play: Two' });
    await waitFor(() => expect(document.activeElement).toBe(play));
    expect(release).toHaveBeenCalledTimes(1);
    expect(words(entry('Two'))).toBe('spoken');
    expect(screen.getByText(/1 of 3 presets has a recording/)).toBeTruthy();
    expect(queuedDesigns(saber())!.map((d) => d.spokenName !== undefined)).toEqual([false, true, false]);

    const played: string[] = [];
    vi.stubGlobal('Audio', class {
      onpause = () => {};
      constructor(readonly src: string) {}
      play = async () => void played.push(this.src);
      pause = () => this.onpause();
    });
    URL.createObjectURL = () => 'blob:name';
    URL.revokeObjectURL = vi.fn();
    fireEvent.click(play);
    press(await screen.findByRole('button', { name: 'Stop: Two' }).then(() => 'Stop: Two'));
    expect(played).toEqual(['blob:name']);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:name');
    expect(screen.getByRole('button', { name: 'Play: Two' })).toBeTruthy();
  });

  it('keeps nothing of a recording that is cancelled, closed, or ended with Escape', async () => {
    const { unmount } = render(<SaberList />);
    fireEvent.click(option());
    press('Record: One');
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(release).toHaveBeenCalledTimes(1);
    press('Record: One');
    fireEvent.keyDown(await screen.findByRole('button', { name: 'Stop' }), { key: 'Escape' });
    expect(release).toHaveBeenCalledTimes(2);
    press('Record: One');
    await screen.findByRole('button', { name: 'Stop' });
    unmount();
    expect(release).toHaveBeenCalledTimes(3);
    await act(async () => {});
    expect([entry('One').spokenName, kept.size]).toEqual([undefined, 0]);
    expect(toNameSound).not.toHaveBeenCalled();
  });

  it('records one name at a time', async () => {
    render(<SaberList />);
    fireEvent.click(option());
    press('Record: One');
    await screen.findByRole('button', { name: 'Stop' });
    press('Record: Two');
    await waitFor(() => expect(screen.getByText(/Say “Two”/)).toBeTruthy());
    expect(release).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole('button', { name: 'Stop' })).toHaveLength(1);
  });

  it('ends a recording by itself after a few seconds', async () => {
    vi.useFakeTimers();
    render(<SaberList />);
    fireEvent.click(option());
    press('Record: One');
    await act(() => vi.advanceTimersByTimeAsync(RECORD_AT_MOST_MS - 100));
    expect(entry('One').spokenName).toBeUndefined();
    await act(() => vi.advanceTimersByTimeAsync(200));
    expect(words(entry('One'))).toBe('spoken');
    expect(release).toHaveBeenCalled();
  });

  it.each([
    [Object.assign(new Error(), { name: 'NotAllowedError' }), /may not use the microphone/],
    [Object.assign(new Error(), { name: 'NotFoundError' }), /No microphone found/],
  ])('says what to do when the microphone is out of reach', async (error, says) => {
    ask.mockRejectedValue(error);
    render(<SaberList />);
    fireEvent.click(option());
    press('Record: One');
    expect(await screen.findByText(says)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Choose a file: One' })).toBeTruthy();
  });

  it('says so when there was nothing to hear, and when the browser is full', async () => {
    render(<SaberList />);
    fireEvent.click(option());
    vi.mocked(toNameSound).mockRejectedValueOnce(new NameSoundError('silent'));
    press('Record: One');
    fireEvent.click(await screen.findByRole('button', { name: 'Stop' }));
    expect(await screen.findByText(/Nothing to hear in it/)).toBeTruthy();
    vi.spyOn(kept, 'set').mockImplementationOnce(() => {
      throw new Error('QuotaExceededError');
    });
    press('Record: One');
    fireEvent.click(await screen.findByRole('button', { name: 'Stop' }));
    expect(await screen.findByText(/couldn’t keep the recording/)).toBeTruthy();
    expect(entry('One').spokenName).toBeUndefined();
  });

  it('takes a sound file, and leaves things alone when none is chosen', async () => {
    const pick = (files: unknown[]) =>
      vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementationOnce(function (this: HTMLInputElement) {
        Object.defineProperty(this, 'files', { value: files });
        this.dispatchEvent(new Event(files.length > 0 ? 'change' : 'cancel'));
      });
    render(<SaberList />);
    fireEvent.click(option());
    pick([]);
    press('Choose a file: One');
    await act(async () => {});
    expect(entry('One').spokenName).toBeUndefined();
    pick([{ arrayBuffer: async () => new ArrayBuffer(5) }]);
    press('Choose a file: One');
    await screen.findByRole('button', { name: 'Play: One' });
    expect(vi.mocked(toNameSound).mock.calls[0]![0].byteLength).toBe(5);
  });

  it('removes a recording, and Undo brings it back', async () => {
    await keep('One');
    render(<SaberList />);
    fireEvent.click(option());
    press('Remove the recording: One');
    expect(entry('One').spokenName).toBeUndefined();
    expect(screen.getByText('Removed the recording for "One"')).toBeTruthy();
    press('Undo');
    expect(words(entry('One'))).toBe('One');
  });

  it('points out a preset that was renamed since, and a recording this browser does not have', async () => {
    await keep('One');
    await keep('Two');
    kept.delete(entry('Two').spokenName!.recording);
    act(() => renamePreset(entry('One').id, 'Vader'));
    render(<SaberList />);
    fireEvent.click(option());
    expect(screen.getByText('Recorded when this was called “One”.')).toBeTruthy();
    const two = screen.getAllByRole('listitem')[1]!;
    expect(await within(two).findByText('The recording isn’t in this browser. Record it again.')).toBeTruthy();
    expect(within(two).queryByRole('button', { name: /^Play/ })).toBeNull();
    expect(screen.getByText(/1 of 3 presets has a recording/)).toBeTruthy();
  });

  it('keeps the recordings when the option goes off, and leaves them out of exports', async () => {
    await keep('One');
    render(<SaberList />);
    fireEvent.click(option());
    fireEvent.click(option());
    expect(words(entry('One'))).toBe('One');
    expect(queuedDesigns(saber())!.some((d) => d.spokenName)).toBe(false);
  });
});
