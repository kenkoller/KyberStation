// @vitest-environment jsdom
//
// The saber says "font directory not found" at every preset whose font names a
// folder that isn't on the card. So every way out of the app is held to one
// rule: a folder with a spoken name is named only together with its recording.

import JSZip from 'jszip';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ALL_PROFILES } from '@kyberstation/hardware-profiles';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/fontDB', async (original) => ({ ...(await original<object>()), ...(await import('./fixtures/names/recordings')).db }));

import { CardWriter } from '@/components/editor/CardWriter';
import { CodeOutput } from '@/components/editor/CodeOutput';
import { DeckEditor } from '@/components/editor/DeckEditor';
import { ExportFlow } from '@/components/editor/output/ExportFlow';
import { SaberPanel } from '@/components/simple/SaberPanel';
import { buildSettingsFile, queuedDesigns } from '@/lib/saberPaths';
import type { SpokenName } from '@/lib/spokenNames';
import { exportMultiPresetZip, type BoardId, type MultiExportOptions } from '@/lib/zipExporter';
import { DEFAULT_CONFIG } from '@/stores/bladeStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { useSoundFontWarningStore } from '@/stores/soundFontWarningStore';
import { kept, recorded } from './fixtures/names/recordings';
import { createMemoryDirectory, type MemoryDirectory } from './fixtures/runtimePresets/memoryDirectoryHandle';

const text = (bytes: Uint8Array | undefined) => new TextDecoder().decode(bytes);
const namedIn = (file: string) => [...new Set(file.match(/KName\w+/g) ?? [])];
const sabers = () => useSaberProfileStore.getState();

/** A list of three on one font. The first and the last have a recording. */
function setUp({ on = true, chassis = '89sabers-v3.9' } = {}): SpokenName[] {
  useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
  sabers().assignChassis(chassis, 'Mine');
  const saber = sabers().getActiveProfile()!;
  const card = saber.cardConfigs[0]!.id;
  const names = [recorded('KNameaaaa', 'says Vader'), recorded('KNamecccc', 'says Rey')];
  [['Vader', names[0]], ['Luke', undefined], ['Rey', names[1]]].forEach(([presetName, spokenName]) =>
    sabers().addCardEntry(saber.id, card, {
      presetName: presetName as string,
      fontName: 'Vortex;common',
      source: { type: 'inline' },
      config: { ...DEFAULT_CONFIG, name: presetName as string },
      spokenName: spokenName as SpokenName | undefined,
    }),
  );
  sabers().setSayNames(saber.id, card, on);
  return names;
}
const listed = () => queuedDesigns(sabers().getActiveProfile())!;
const presets = () => listed().map((d) => ({ name: d.presetName, config: d.config, fontName: d.fontName, spokenName: d.spokenName }));

async function zipOf(options: Omit<MultiExportOptions, 'presets'>) {
  const zip = await JSZip.loadAsync(await exportMultiPresetZip({ presets: presets(), ...options }));
  const files = Object.values(zip.files).filter((f) => !f.dir).map((f) => f.name);
  return { files, read: (name: string) => zip.file(name)!.async('string') };
}

beforeEach(() => {
  localStorage.clear();
  kept.clear();
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  useSoundFontWarningStore.setState({ request: async () => true });
  setUp();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the ZIP', () => {
  it.each(ALL_PROFILES.map((p) => p.id).filter((id) => id !== 'custom-paste'))('names no folder in config.h that it does not hold: %s', async (hardwareProfileId) => {
    const { files, read } = await zipOf({ boardId: 'proffie', chassis: { hardwareProfileId } });
    const config = await read('config.h');
    expect(namedIn(config)).toEqual(['KNameaaaa', 'KNamecccc']);
    for (const folder of namedIn(config)) expect(files).toContain(`${folder}/font.wav`);
    expect(config).toContain('"KNameaaaa;Vortex;common"');
    expect(await read('KNameaaaa/font.wav')).toBe('says Vader');
  });

  it('holds them for presets on the card too, and keeps the music where it was', async () => {
    const { files, read } = await zipOf({ boardId: 'proffie_runtime' });
    const ini = await read('presets.ini');
    expect([...ini.matchAll(/^font=(.*)/gm)].map((m) => m[1])).toEqual(['KNameaaaa;Vortex;common', 'Vortex;common', 'KNamecccc;Vortex;common']);
    expect([...ini.matchAll(/^track=(.*)/gm)].map((m) => m[1])).toEqual(Array(3).fill('tracks/Vortex;common.wav'));
    expect(await read('presets.tmp')).toBe(ini);
    expect(files.filter((f) => f.endsWith('font.wav'))).toEqual(['KNameaaaa/font.wav', 'KNamecccc/font.wav']);
  });

  it.each(['proffie', 'proffie_runtime'] as const)('says which folder is which, and to copy all of them: %s', async (boardId) => {
    const { read } = await zipOf({ boardId });
    const readme = await read('SPOKEN_NAMES.txt');
    expect(readme).toContain('KNameaaaa  Vader');
    expect(readme).toContain('KNamecccc  Rey');
    expect(readme).toContain('COPY ALL OF THESE FOLDERS');
  });

  it.each(['xenopixel', 'cfx', 'golden_harvest'] as const)('has none for %s, which has no use for them', async (boardId) => {
    const { files, read } = await zipOf({ boardId });
    expect(files.some((f) => /KName|SPOKEN/.test(f))).toBe(false);
    for (const file of files) expect(namedIn(await read(file))).toEqual([]);
  });

  it.each(['proffie', 'proffie_runtime'] as const)('leaves a name out when its recording is gone, and says whose: %s', async (boardId) => {
    kept.delete(listed()[0]!.spokenName!.recording);
    const onNames = vi.fn();
    const { files, read } = await zipOf({ boardId, onNames });
    expect(namedIn(await read(boardId === 'proffie' ? 'config.h' : 'presets.ini'))).toEqual(['KNamecccc']);
    expect(files).not.toContain('KNameaaaa/font.wav');
    expect(onNames.mock.calls[0]![0].leftOut).toEqual([{ name: 'Vader', why: 'gone' }]);
  });

  it.each(['proffie', 'proffie_runtime', 'cfx', 'golden_harvest', 'xenopixel'] as BoardId[])('is the same as before while nothing is recorded, or the option is off: %s', async (boardId) => {
    const plain = (list: ReturnType<typeof presets>) => list.map(({ spokenName: _, ...p }) => p);
    const all = async (list: MultiExportOptions['presets']) => {
      const zip = await JSZip.loadAsync(await exportMultiPresetZip({ presets: list, boardId, chassis: { hardwareProfileId: '89sabers-v3.9' } }));
      return Promise.all(Object.values(zip.files).map(async (f) => [f.name, f.dir ? '' : await f.async('string')]));
    };
    const before = await all(plain(presets()));
    expect(before.flat().join('')).not.toMatch(/KName|SPOKEN/);
    setUp({ on: false });
    expect(presets().some((p) => p.spokenName)).toBe(false);
    expect(await all(presets())).toEqual(before);
  });
});

// ─── Straight to the card ───

const font = (card: MemoryDirectory, name: string, files: Record<string, string>) => card.dirs.set(name, createMemoryDirectory(files));
const wav = (card: MemoryDirectory, folder: string) => text(card.dirs.get(folder)?.files.get('font.wav'));

async function writeTo(card: MemoryDirectory, board: string): Promise<string> {
  vi.stubGlobal('showDirectoryPicker', async () => card.handle);
  const { container } = render(<CardWriter />);
  fireEvent.change(screen.getByLabelText('Target Board'), { target: { value: board } });
  fireEvent.click(screen.getByText('Write to Card'));
  fireEvent.click(screen.getByText('Write to SD Card'));
  await waitFor(() => expect(container.textContent).toMatch(/The card is ready|Write failed/), { timeout: 5000 });
  return container.textContent ?? '';
}

describe('Write to Card', () => {
  it.each([['proffie', 'config.h'], ['proffie_runtime', 'presets.ini']])('puts the recordings on the card and checks them: %s', async (board, file) => {
    const card = createMemoryDirectory({ 'presets.ini': 'installed=X\nnew_preset\nend\n' });
    font(card, 'Vortex', { 'hum.wav': 'RIFF', 'font.wav': 'of the font' });
    const says = await writeTo(card, board);
    expect(says).toContain('Verified KNameaaaa/font.wav.');
    expect(says).toContain('2 of your 3 presets have a recording');
    expect(namedIn(text(card.files.get(file)))).toEqual(['KNameaaaa', 'KNamecccc']);
    expect([wav(card, 'KNameaaaa'), wav(card, 'KNamecccc'), wav(card, 'Vortex')]).toEqual(['says Vader', 'says Rey', 'of the font']);
    expect(card.files.has('SPOKEN_NAMES.txt')).toBe(false);
  });

  it('copies an older recording before it replaces it', async () => {
    const card = createMemoryDirectory();
    font(card, 'KNameaaaa', { 'font.wav': 'older' });
    await writeTo(card, 'proffie');
    expect(wav(card, 'KNameaaaa')).toBe('says Vader');
    const backup = [...card.dirs].find(([name]) => name.startsWith('kyberstation_backup_'))![1];
    expect(text(backup.dirs.get('KNameaaaa')!.files.get('font.wav'))).toBe('older');
  });

  it('never writes into a folder that holds something else', async () => {
    const card = createMemoryDirectory();
    font(card, 'KNameaaaa', { 'font.wav': 'a font', 'hum.wav': 'its hum' });
    await writeTo(card, 'proffie');
    expect(wav(card, 'KNameaaaa')).toBe('a font');
    expect(wav(card, 'KNameaaaa1')).toBe('says Vader');
    expect(namedIn(text(card.files.get('config.h')))).toEqual(['KNameaaaa1', 'KNamecccc']);
  });

  it('leaves the old presets alone when a recording does not go on the card', async () => {
    const card = createMemoryDirectory({ 'config.h': '// mine' });
    const { getDirectoryHandle } = card.handle;
    card.handle.getDirectoryHandle = async (name, options) => {
      if (name.startsWith('KName') && options?.create) throw new Error('card is full');
      return getDirectoryHandle.call(card.handle, name, options);
    };
    expect(await writeTo(card, 'proffie')).toContain('Write failed: card is full');
    expect(text(card.files.get('config.h'))).toBe('// mine');
  });

  it('says which preset lost its recording, and names no folder for it', async () => {
    kept.delete(listed()[0]!.spokenName!.recording);
    const card = createMemoryDirectory();
    expect(await writeTo(card, 'proffie')).toContain('The recording for Vader is not in this browser any more');
    expect(namedIn(text(card.files.get('config.h')))).toEqual(['KNamecccc']);
    expect(card.dirs.has('KNameaaaa')).toBe(false);
  });

  it('promises nothing for a Xenopixel', async () => {
    const card = createMemoryDirectory();
    expect(await writeTo(card, 'xenopixel')).toContain('The spoken names of your presets are for Proffie sabers. They are not in this export.');
    expect([...card.dirs.keys()].some((d) => d.startsWith('KName'))).toBe(false);
  });

  it('tells you to copy the folders when you download the ZIP', () => {
    const { container } = render(<CardWriter startOn="proffie" />);
    expect(container.textContent).toContain('Copy the folders that start with KName to the card too');
    expect(container.textContent).toContain('KNameaaaa/font.wav');
  });
});

describe('the deck on the card', () => {
  const deck = (...fonts: string[]) => `installed=X\n${fonts.map((f, i) => `new_preset\nfont=${f}\ntrack=t.wav\nstyle=builtin ${i} 1\nname=P${i}\nvariation=0\n`).join('')}end\n`;

  async function open(card: MemoryDirectory) {
    font(card, 'Vortex', { 'hum.wav': 'RIFF' });
    font(card, 'common', {});
    vi.stubGlobal('showDirectoryPicker', async () => card.handle);
    render(<DeckEditor designs={[{ name: 'Open', config: DEFAULT_CONFIG, fontName: '' }, ...presets()]} />);
    fireEvent.click(screen.getByText('Open card'));
    await screen.findByDisplayValue('P0');
  }
  const save = async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Save deck to card' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/Saved|Not saved/));
    return screen.getByRole('status').textContent;
  };
  const add = (design: string) => {
    fireEvent.change(screen.getByLabelText('Design to use'), { target: { value: design } });
    fireEvent.click(screen.getByText('Add it as a new preset'));
  };

  it('takes the recording along with a preset from the list, backing up an older one', async () => {
    const card = createMemoryDirectory({ 'presets.ini': deck('Vortex;common') });
    font(card, 'KNameaaaa', { 'font.wav': 'older' });
    await open(card);
    add('1');
    expect(screen.getByText('Has a spoken name')).toBeTruthy();
    expect(wav(card, 'KNameaaaa')).toBe('older');
    expect(await save()).toMatch(/Backed up KNameaaaa\/font\.wav as kyberstation_backup_.*Saved 2 presets/);
    const ini = text(card.files.get('presets.ini'));
    expect([...ini.matchAll(/^font=(.*)/gm)].map((m) => m[1])).toEqual(['Vortex;common', 'KNameaaaa;Vortex;common']);
    expect(ini).toContain('track=tracks/Vortex.wav');
    expect(wav(card, 'KNameaaaa')).toBe('says Vader');
  });

  it('keeps the spoken name when the font changes, and gives it to no other preset', async () => {
    const card = createMemoryDirectory({ 'presets.ini': deck('KName01;Luke;common') });
    font(card, 'KName01', { 'font.wav': 'by hand' });
    await open(card);
    const fonts = screen.getByLabelText('Sound font of preset 1') as HTMLSelectElement;
    expect([...fonts.options].map((o) => o.value)).toEqual(['Luke', 'common', 'Vortex']);
    fireEvent.change(fonts, { target: { value: 'Vortex' } });
    add('0');
    await save();
    expect([...text(card.files.get('presets.ini')).matchAll(/^font=(.*)/gm)].map((m) => m[1])).toEqual(['KName01;Vortex;common', 'Luke;common']);
    expect(wav(card, 'KName01')).toBe('by hand');
  });

  it('points out a spoken name whose folder is missing', async () => {
    await open(createMemoryDirectory({ 'presets.ini': deck('KName01;Vortex;common') }));
    expect(screen.getByText('The folder of its spoken name, KName01, is not on this card')).toBeTruthy();
  });

  it('stays as it was when the recording can not be written', async () => {
    const card = createMemoryDirectory({ 'presets.ini': deck('Vortex;common') });
    await open(card);
    const { getDirectoryHandle } = card.handle;
    card.handle.getDirectoryHandle = async (name, options) => {
      if (name.startsWith('KName')) throw new Error('card is full');
      return getDirectoryHandle.call(card.handle, name, options);
    };
    add('1');
    expect(await save()).toContain('Not saved: card is full');
    expect(text(card.files.get('presets.ini'))).toBe(deck('Vortex;common'));
  });
});

// ─── config.h alone ───

describe('config.h on its own', () => {
  const NOTE = /The spoken names of your presets are not in this file/;

  it('names no folder it can not bring', () => {
    const file = buildSettingsFile(listed())!;
    expect(file).toContain('"Vortex;common"');
    expect(namedIn(file)).toEqual([]);
  });

  it('says so in the export steps, and leads to the files that have them', () => {
    render(<ExportFlow />);
    expect(screen.getByRole('button', { name: 'Download config.h' })).toBeTruthy();
    expect(screen.getByText(NOTE)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Get the files with the names' }));
    expect((screen.getByLabelText('Target Board') as HTMLSelectElement).value).toBe('proffie');
    expect(screen.getAllByText('KNameaaaa/font.wav').length).toBeGreaterThan(0);
  });

  it('says so in Simple, and leads there too', async () => {
    render(<SaberPanel picked={null} onPick={() => {}} />);
    expect(screen.getByText(NOTE)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Get the files with the names' }));
    expect(((await screen.findByLabelText('Target Board')) as HTMLSelectElement).value).toBe('proffie');
  });

  it('says so next to the code, which has none either', () => {
    const onFiles = vi.fn();
    const { container } = render(<CodeOutput onFiles={onFiles} />);
    expect(container.querySelector('pre')!.textContent).toContain('"Vortex;common"');
    expect(namedIn(container.querySelector('pre')!.textContent!)).toEqual([]);
    expect(screen.getByText(NOTE)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Get the files with the names' }));
    expect(onFiles).toHaveBeenCalled();
  });

  it('has nothing to say while the option is off', () => {
    setUp({ on: false });
    render(<ExportFlow />);
    expect(screen.queryByText(NOTE)).toBeNull();
  });
});
