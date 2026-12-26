// @vitest-environment jsdom
// The list of presets for a saber: one list, changed the same way everywhere.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AddToQueueButton } from '@/components/editor/AddToQueueButton';
import { OnSaberButton } from '@/components/shared/OnSaberButton';
import { SaberList } from '@/components/shared/SaberList';
import { SaberListButton } from '@/components/shared/SaberListButton';
import { SaberPanel } from '@/components/simple/SaberPanel';
import { activeCard } from '@/lib/activeCard';
import { addConfigToQueue } from '@/lib/addToQueue';
import { adoptOldList } from '@/lib/saberList';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

const sabers = () => useSaberProfileStore.getState();
const list = () => activeCard(sabers().getActiveProfile()!)!.entries;
const names = () => list().map((e) => e.presetName);
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const open = (extra: object) => act(() => useBladeStore.setState({ config: { ...DEFAULT_CONFIG, ...extra } }));

beforeEach(() => {
  localStorage.clear();
  useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
  useBladeStore.setState({ config: { ...DEFAULT_CONFIG, name: 'Open one', style: 'pulse' } });
  sabers().assignChassis('89sabers-v3.9', 'Mine');
  for (const [name, style] of [['One', 'stable'], ['Two', 'fire'], ['Three', 'unstable']]) addConfigToQueue({ ...DEFAULT_CONFIG, name, style });
});
afterEach(cleanup);

describe('taking presets off', () => {
  it('one at a time, and Undo puts it back in its place', () => {
    render(<SaberList />);
    press('Remove Two');
    expect(names()).toEqual(['One', 'Three']);
    expect(screen.getByRole('status').textContent).toContain('Took "Two" off the list');
    press('Undo');
    expect(names()).toEqual(['One', 'Two', 'Three']);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('several together, and all of them', () => {
    render(<SaberList />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select One' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Three' }));
    press('Remove 2');
    expect(names()).toEqual(['Two']);
    press('Undo');
    press('Remove all');
    expect(names()).toEqual([]);
    expect(screen.getByText(/Nothing on the list yet/)).toBeTruthy();
    press('Undo');
    expect(names()).toEqual(['One', 'Two', 'Three']);
  });

  it('offers no Undo once something else has changed', () => {
    render(<SaberList />);
    press('Remove Two');
    act(() => void addConfigToQueue({ ...DEFAULT_CONFIG, name: 'Four' }));
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    expect(names()).toEqual(['One', 'Three', 'Four']);
  });
});

describe('changing the list', () => {
  it('moves presets by button, by key and by hand', () => {
    render(<SaberList />);
    press('Move Three up');
    expect(names()).toEqual(['One', 'Three', 'Two']);
    const rows = () => screen.getAllByRole('listitem');
    fireEvent.keyDown(rows()[0], { key: 'ArrowDown', altKey: true });
    expect(names()).toEqual(['Three', 'One', 'Two']);
    const dataTransfer = {};
    fireEvent.dragStart(rows()[2], { dataTransfer });
    fireEvent.dragOver(rows()[0], { dataTransfer });
    fireEvent.dragEnd(rows()[2], { dataTransfer });
    expect(names()).toEqual(['Two', 'Three', 'One']);
    expect(list().map((e) => e.order)).toEqual([0, 1, 2]);
    expect(screen.getByRole('button', { name: 'Move Two up' })).toHaveProperty('disabled', true);
  });

  it('renames a preset and its sound folder, and Escape leaves them', () => {
    render(<SaberList />);
    press('Name: One');
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'First' } });
    fireEvent.blur(screen.getByRole('textbox', { name: 'Name' }));
    press('Sound folder: two');
    fireEvent.change(screen.getByRole('textbox', { name: 'Sound folder' }), { target: { value: 'My Font' } });
    fireEvent.blur(screen.getByRole('textbox', { name: 'Sound folder' }));
    expect(list()[0].presetName).toBe('First');
    expect(list()[1].fontName).toBe('my_font');
    press('Name: Three');
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Name' }), { key: 'Escape' });
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(list()[2].presetName).toBe('Three');
  });

  it('opens a preset, and puts it back changed', () => {
    render(<SaberList />);
    press('Open Two');
    expect(useBladeStore.getState().config).toMatchObject({ name: 'Two', style: 'fire' });
    expect(screen.getByText('Open now')).toBeTruthy();
    act(() => useBladeStore.getState().updateConfig({ ignitionMs: 777 }));
    press('Save changes');
    expect(list()[1].config.ignitionMs).toBe(777);
    expect(names()).toEqual(['One', 'Two', 'Three']);
  });
});

describe('Add to saber', () => {
  it('adds, replaces an older one, and takes off', () => {
    render(<AddToQueueButton />);
    press(/Add to saber/);
    expect(names()).toEqual(['One', 'Two', 'Three', 'Open one']);
    open({ name: 'Open one', style: 'aurora' });
    press(/Update on saber/);
    expect(list()).toHaveLength(4);
    expect(list()[3].config.style).toBe('aurora');
    press(/On your saber/);
    expect(names()).toEqual(['One', 'Two', 'Three']);
  });

  it('from the gallery, without opening the blade', () => {
    render(<OnSaberButton name="Sting" config={{ ...DEFAULT_CONFIG, style: 'aurora', ledCount: 5 }} source={{ type: 'builtin', presetId: 'sting' }} />);
    const button = () => screen.getByRole('button', { name: 'Sting on my saber' });
    expect(button().getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(button());
    expect(list()[3]).toMatchObject({ presetName: 'Sting', config: { ledCount: DEFAULT_CONFIG.ledCount } });
    expect(useBladeStore.getState().config.name).toBe('Open one');
    expect(button().getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(button());
    expect(names()).toEqual(['One', 'Two', 'Three']);
  });
});

describe('where it shows', () => {
  it('next to Add to saber, with how many there are', () => {
    render(<SaberListButton className="" />);
    press(/Saber list: ?3/);
    expect(within(screen.getByRole('dialog')).getAllByRole('listitem')).toHaveLength(3);
  });

  it('in Simple, where the file then holds the whole list', () => {
    render(<SaberPanel picked={null} onPick={() => {}} />);
    expect(screen.getByRole('heading', { name: '3 presets for your saber' })).toBeTruthy();
    expect(screen.getByText(/The blade you have open is not on it yet/)).toBeTruthy();
    expect(screen.getByText(/with the 3 presets on your list, and looks for their sounds in these folders: one, two, three/)).toBeTruthy();
  });
});

describe('the list of older versions', () => {
  const old = (names: string[]) =>
    localStorage.setItem('kyberstation-preset-list', JSON.stringify({ entries: names.map((n) => ({ id: `old-${n}`, presetName: n, fontName: n, config: DEFAULT_CONFIG })), activeEntryId: null }));

  it('becomes a second list when the saber has one already', () => {
    old(['A', 'B']);
    adoptOldList();
    const cards = sabers().getActiveProfile()!.cardConfigs;
    expect(cards.map((c) => [c.name, c.entries.length])).toEqual([[cards[0].name, 3], ['Older list', 2]]);
    expect(names()).toEqual(['One', 'Two', 'Three']);
    expect(localStorage.getItem('kyberstation-preset-list')).toBeNull();
    adoptOldList();
    expect(sabers().getActiveProfile()!.cardConfigs).toHaveLength(2);
  });

  it('becomes the list of a saber without one, or of a new saber', () => {
    for (const profiles of [[sabers().createProfile('Empty')], []]) {
      useSaberProfileStore.setState({ profiles, activeProfileId: profiles[0]?.id ?? null });
      old(['A', 'B']);
      adoptOldList();
      expect(names()).toEqual(['A', 'B']);
      expect(sabers().profiles).toHaveLength(1);
    }
  });

  it('is left alone when it can’t be read', () => {
    localStorage.setItem('kyberstation-preset-list', '{broken');
    adoptOldList();
    expect(names()).toEqual(['One', 'Two', 'Three']);
  });
});
