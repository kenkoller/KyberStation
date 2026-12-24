// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { DeckEditor } from '@/components/editor/DeckEditor';
import { mayDropDeck } from '@/lib/unsavedDeck';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { createMemoryDirectory } from './fixtures/runtimePresets/memoryDirectoryHandle';

const preset = (name: string, style: string) =>
  `new_preset\nfont=Luke;common\ntrack=t.wav\nstyle=${style}\nname=${name}\nvariation=0\n`;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('opens a card, edits the deck and saves it', async () => {
  const card = createMemoryDirectory({
    'presets.ini': `installed=X\n${preset('First', 'builtin 0 1')}${preset('Second', 'fire 65535,0,0 0,65535,0')}end\n`,
  });
  for (const font of ['Luke', 'Maul', 'common']) card.dirs.set(font, createMemoryDirectory());
  vi.stubGlobal('showDirectoryPicker', async () => card.handle);
  render(<DeckEditor designs={[{ name: 'Mine', config: DEFAULT_CONFIG, fontName: '' }]} />);

  fireEvent.click(screen.getByText('Open card'));
  await screen.findByDisplayValue('First');
  expect(screen.getByText('Factory style 1')).toBeTruthy();
  expect((screen.getByLabelText('Open First in the editor') as HTMLButtonElement).disabled).toBe(true);
  expect((screen.getByRole('button', { name: 'Save deck to card' }) as HTMLButtonElement).disabled).toBe(true);

  fireEvent.click(screen.getByLabelText('Open Second in the editor'));
  expect(useBladeStore.getState().config).toMatchObject({ style: 'fire', baseColor: { r: 255, g: 0, b: 0 } });

  fireEvent.click(screen.getByLabelText('Move Second up'));
  fireEvent.change(screen.getByLabelText('Name of preset 1'), { target: { value: 'Flame' } });
  fireEvent.change(screen.getByLabelText('Sound font of preset 1'), { target: { value: 'Maul' } });
  fireEvent.click(screen.getByText('Add it as a new preset'));
  fireEvent.click(screen.getByRole('button', { name: 'Save deck to card' }));

  await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Saved 3 presets'));
  const saved = new TextDecoder().decode(card.files.get('presets.ini'));
  expect([...saved.matchAll(/^name=(.*)/gm)].map((m) => m[1])).toEqual(['Flame', 'First', 'Mine']);
  expect(saved).toContain('font=Maul;common\ntrack=t.wav\nstyle=fire 65535,0,0 0,65535,0');
});

it('asks before unsaved changes are thrown away', async () => {
  const card = createMemoryDirectory({ 'presets.ini': `installed=X\n${preset('First', 'builtin 0 1')}end\n` });
  card.dirs.set('Luke', createMemoryDirectory());
  vi.stubGlobal('showDirectoryPicker', async () => card.handle);
  const ask = vi.fn(() => false);
  vi.stubGlobal('confirm', ask);
  render(<DeckEditor designs={[{ name: 'Mine', config: DEFAULT_CONFIG, fontName: '' }]} canEditLook={false} />);

  fireEvent.click(screen.getByText('Open card'));
  await screen.findByDisplayValue('First');
  expect(screen.queryByText('Edit look')).toBeNull();
  expect(mayDropDeck()).toBe(true);
  expect(ask).not.toHaveBeenCalled();

  fireEvent.click(screen.getByLabelText('Use design on First'));
  expect(mayDropDeck()).toBe(false);
  expect(ask).toHaveBeenCalledTimes(1);

  cleanup();
  expect(mayDropDeck()).toBe(true);
});
