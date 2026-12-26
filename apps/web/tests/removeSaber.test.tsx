// @vitest-environment jsdom
// Taking a saber off the list of sabers, and bringing it back.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MySaberColumnA } from '@/components/editor/my-saber/MySaberColumnA';
import { SaberProfileManager } from '@/components/editor/SaberProfileManager';
import { SaberProfileSwitcher } from '@/components/editor/SaberProfileSwitcher';
import ToastContainer from '@/components/shared/ToastContainer';
import { UNDO_FOR, useRemovedSabers } from '@/lib/removeSaber';
import { DEFAULT_CONFIG } from '@/stores/bladeStore';
import { toastManager } from '@/lib/toastManager';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

const deleteNameRecordings = vi.hoisted(() => vi.fn(async (_: string[]) => {}));
vi.mock('@/lib/fontDB', async (original) => ({ ...(await original<object>()), deleteNameRecordings, nameRecordingsBefore: async () => [] }));
import { clearOutRecordings } from '@/lib/nameRecordings';

const sabers = () => useSaberProfileStore.getState();
const names = () => sabers().profiles.map((p) => p.name);
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

function add(name: string, recordings: string[] = []): string {
  const { id } = sabers().createProfile(name, '', 'Proffie V3');
  const card = sabers().profiles.find((p) => p.id === id)!.cardConfigs[0]!;
  sabers().setCardEntries(id, card.id, recordings.map((recording, i) => ({
    id: `${name}-${i}`, presetName: `Blade ${i}`, fontName: 'Font', config: DEFAULT_CONFIG, order: i,
    spokenName: { recording, folder: `KName${i}`, seconds: 1, says: `Blade ${i}` },
  }) as never));
  return id;
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
  useRemovedSabers.setState({ removed: [] });
  deleteNameRecordings.mockClear();
});
afterEach(() => {
  cleanup();
  toastManager.clearAll();
  vi.useRealTimers();
});

describe('removing a saber', () => {
  it('asks first when presets go with it, and does nothing when you keep it', () => {
    add('Gray', ['one', 'two']);
    add('Black', ['three']);
    render(<MySaberColumnA />);
    press('Remove Gray');
    const question = screen.getByRole('group', { name: 'Remove Gray?' });
    expect(question.textContent).toContain('its 2 presets');
    expect(question.textContent).toContain('Your real saber stays as it is');
    fireEvent.click(within(question).getByRole('button', { name: 'Keep it' }));
    expect(screen.queryByRole('group', { name: 'Remove Gray?' })).toBeNull();
    expect(names()).toEqual(['Gray', 'Black']);
  });

  it('puts it back in its place, in use, with Undo', () => {
    add('First', ['one']);
    const gray = add('Gray', ['two']);
    add('Last', ['three']);
    sabers().switchProfile(gray);
    render(<><MySaberColumnA /><ToastContainer /></>);
    press('Remove Gray');
    press('Remove');
    expect(names()).toEqual(['First', 'Last']);
    expect(sabers().activeProfileId).not.toBe(gray);
    expect(JSON.stringify(localStorage)).not.toContain('Gray');
    press('Undo');
    expect(names()).toEqual(['First', 'Gray', 'Last']);
    expect(sabers().activeProfileId).toBe(gray);
    expect(sabers().profiles[1]!.cardConfigs[0]!.entries).toHaveLength(1);
  });

  it('takes an empty one off right away', () => {
    add('Empty');
    add('Gray', ['one']);
    render(<MySaberColumnA />);
    press('Remove Empty');
    expect(names()).toEqual(['Gray']);
  });

  it('keeps the recorded names until it can no longer come back', async () => {
    const stop = clearOutRecordings();
    add('Gray', ['mine']);
    await act(() => vi.advanceTimersByTimeAsync(2000));
    render(<MySaberColumnA />);
    press('Remove Gray');
    press('Remove');
    await act(() => vi.advanceTimersByTimeAsync(UNDO_FOR - 500));
    expect(deleteNameRecordings).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(3000));
    expect(deleteNameRecordings).toHaveBeenCalledWith(['mine']);
    stop();
  });

  it('is on the page of the saber and in the bar at the bottom too', () => {
    add('Gray', ['one']);
    add('Black', ['two']);
    const page = render(<SaberProfileManager />);
    press('Remove');
    fireEvent.click(within(screen.getByRole('group', { name: 'Remove Gray?' })).getByRole('button', { name: 'Remove' }));
    expect(names()).toEqual(['Black']);
    page.unmount();

    render(<SaberProfileSwitcher />);
    press(/^Your sabers/);
    press('Remove Black');
    press('Remove');
    expect(names()).toEqual([]);
    expect(screen.getByText(/added a saber yet/)).toBeTruthy();
  });
});
