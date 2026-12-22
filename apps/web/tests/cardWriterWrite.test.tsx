// @vitest-environment jsdom
//
// "Write to Card" end to end against an in-memory SD card. The promise:
// with Auto-backup on, no existing file is replaced without a copy.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CardWriter } from '@/components/editor/CardWriter';
import { backupFilesBeforeWrite, detectBoardFromDirectory } from '@/lib/cardDetector';
import { backupRuntimePresetFiles } from '@/lib/runtimePresetIO';
import { listAvailableFonts } from '@/lib/soundFontValidation';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { useSoundFontWarningStore } from '@/stores/soundFontWarningStore';
import {
  createMemoryDirectory,
  type MemoryDirectory,
} from './fixtures/runtimePresets/memoryDirectoryHandle';

const text = (bytes: Uint8Array | undefined) => new TextDecoder().decode(bytes);
const bytes = (s: string) => new TextEncoder().encode(s);

function folder(card: MemoryDirectory, name: string, files: Record<string, string>): MemoryDirectory {
  const child = createMemoryDirectory(files);
  card.dirs.set(name, child);
  return child;
}

function backupOf(card: MemoryDirectory): MemoryDirectory | undefined {
  return [...card.dirs].find(([name]) => name.startsWith('kyberstation_backup_'))?.[1];
}

async function writeTo(card: MemoryDirectory, board: string): Promise<string> {
  vi.stubGlobal('showDirectoryPicker', async () => card.handle);
  const { container } = render(<CardWriter />);
  fireEvent.change(screen.getByLabelText('Target Board'), { target: { value: board } });
  fireEvent.click(screen.getByText('Write to Card'));
  fireEvent.click(screen.getByText('Write to SD Card'));
  await waitFor(() => expect(container.textContent).toMatch(/SD card write complete|Write failed/), {
    timeout: 5000,
  });
  return container.textContent ?? '';
}

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
  useSoundFontWarningStore.setState({ request: async () => true });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Write to Card backups', () => {
  it('Xenopixel: copies set/config.ini and every fontconfig.ini before replacing them', async () => {
    const card = createMemoryDirectory();
    folder(card, 'set', { 'config.ini': 'volume=33' });
    folder(card, '1', { 'fontconfig.ini': 'font1=mine', 'hum.wav': 'RIFF' });

    expect(await writeTo(card, 'xenopixel')).toContain('SD card write complete');

    expect(text(card.dirs.get('set')!.files.get('config.ini'))).not.toBe('volume=33');
    const backup = backupOf(card)!;
    expect(text(backup.dirs.get('set')!.files.get('config.ini'))).toBe('volume=33');
    expect(text(backup.dirs.get('1')!.files.get('fontconfig.ini'))).toBe('font1=mine');
    expect(text(card.dirs.get('1')!.files.get('hum.wav'))).toBe('RIFF');
  });

  it('writes nothing when the backup fails', async () => {
    const card = createMemoryDirectory({ 'config.h': '// mine' });
    const getDirectoryHandle = card.handle.getDirectoryHandle.bind(card.handle);
    card.handle.getDirectoryHandle = async (name, opts) => {
      if (name.startsWith('kyberstation_backup_')) throw new Error('card is full');
      return getDirectoryHandle(name, opts);
    };
    const status = await writeTo(card, 'proffie');
    expect(status).toContain('Write failed: backup did not complete, so nothing was replaced (card is full)');
    expect(status).not.toContain('SD card write complete');
    expect(text(card.files.get('config.h'))).toBe('// mine');
    expect(card.writeLog).toEqual([]);
  });

  it('an unreadable file counts as a failed backup, not as a missing file', async () => {
    const card = createMemoryDirectory({ 'presets.ini': 'installed=X\nend\n' });
    card.handle.getFileHandle = async () => {
      throw Object.assign(new Error('denied'), { name: 'NotAllowedError' });
    };
    await expect(backupRuntimePresetFiles(card.handle, 'S')).rejects.toThrow('denied');
    await expect(
      backupFilesBeforeWrite(card.handle, [{ path: 'presets.ini', content: bytes('new') }], 'S'),
    ).rejects.toThrow('denied');
  });

  it('never overwrites an earlier backup, and skips files that would not change', async () => {
    const card = createMemoryDirectory({ 'config.h': 'old', same: 'same' });
    const incoming = [
      { path: 'config.h', content: bytes('new') },
      { path: 'same', content: bytes('same') },
      { path: 'missing/file', content: bytes('x') },
    ];
    expect(await backupFilesBeforeWrite(card.handle, incoming, 'S')).toEqual({
      folder: 'kyberstation_backup_S',
      paths: ['config.h'],
    });
    card.files.set('config.h', bytes('newer'));
    expect((await backupFilesBeforeWrite(card.handle, incoming, 'S'))?.folder).toBe('kyberstation_backup_S_2');
    expect(text(card.dirs.get('kyberstation_backup_S')!.files.get('config.h'))).toBe('old');

    const runtime = createMemoryDirectory({ 'presets.ini': 'one' });
    await backupRuntimePresetFiles(runtime.handle, 'S');
    runtime.files.set('presets.ini', bytes('two'));
    await backupRuntimePresetFiles(runtime.handle, 'S');
    expect(text(runtime.files.get('presets_backup_S.ini'))).toBe('one');
    expect(text(runtime.files.get('presets_backup_S_2.ini'))).toBe('two');
  });

  it('backup folders are not offered as sound fonts, and the Xenopixel layout is recognised', async () => {
    const card = createMemoryDirectory();
    folder(card, 'kyberstation_backup_S', {});
    folder(card, 'set', { 'config.ini': 'x' });
    expect(await listAvailableFonts(card.handle)).toEqual(['set']);
    expect((await detectBoardFromDirectory(card.handle))?.boardId).toBe('xenopixel');
  });
});

describe('Write to Card config.h', () => {
  it('uses the selected chassis and a queued design has a real font name', async () => {
    useSaberProfileStore.getState().assignChassis('89sabers-v3.9', 'Bench');
    const { addConfigToQueue } = await import('@/lib/addToQueue');
    const { useBladeStore } = await import('@/stores/bladeStore');
    addConfigToQueue({ ...useBladeStore.getState().config, name: 'Dark Sith' });

    const card = createMemoryDirectory();
    await writeTo(card, 'proffie');

    const configH = text(card.files.get('config.h'));
    expect(configH).toContain('#define NUM_BLADES 2');
    expect(configH).toContain('ORIENTATION_USB_TOWARDS_BLADE');
    expect(configH.match(/StylePtr</g)).toHaveLength(2);
    expect(configH).toContain('{ "dark_sith",');
    expect([...card.dirs.keys()]).toContain('dark_sith');
  });

  it('a font already on the card is used under its own name', async () => {
    const profile = useSaberProfileStore.getState().createProfile('Bench');
    const { useBladeStore } = await import('@/stores/bladeStore');
    useSaberProfileStore.getState().addCardEntry(profile.id, profile.cardConfigs[0].id, {
      presetName: 'P',
      fontName: 'Dark Sith',
      source: { type: 'inline' },
      config: useBladeStore.getState().config,
    });
    const card = createMemoryDirectory();
    const font = folder(card, 'Dark Sith', { 'hum.wav': 'RIFF' });
    await writeTo(card, 'proffie');
    expect(text(card.files.get('config.h'))).toContain('{ "Dark Sith",');
    expect([...font.files.keys()]).toEqual(['hum.wav']);
    expect([...card.dirs.keys()]).toEqual(['Dark Sith']);
  });
});

describe('Color Boost', () => {
  async function exportWith(level: string | null, board: string): Promise<string> {
    const card = createMemoryDirectory({
      'presets.ini': 'installed=Jan  1 2026 00:00:00\nnew_preset\nend\n',
    });
    vi.stubGlobal('showDirectoryPicker', async () => card.handle);
    render(<CardWriter />);
    fireEvent.change(screen.getByLabelText('Target Board'), { target: { value: board } });
    if (board === 'proffie_runtime') {
      fireEvent.click(screen.getByLabelText('Use my colors and blade style'));
    }
    if (level) fireEvent.click(screen.getByRole('button', { name: level }));
    fireEvent.click(screen.getByText('Write to Card'));
    fireEvent.click(screen.getByText('Write to SD Card'));
    await waitFor(() => expect(document.body.textContent).toContain('SD card write complete'), {
      timeout: 5000,
    });
    cleanup();
    return text(card.files.get(board === 'proffie' ? 'config.h' : 'presets.ini'));
  }

  it.each([
    ['proffie', /Rgb<100,150,255>/, /Rgb<20,96,255>/],
    ['proffie_runtime', /25700,38550,65535/, /5140,24672,65535/],
  ])('%s: changes the exported color but not the design', async (board, plain, boosted) => {
    const { useBladeStore } = await import('@/stores/bladeStore');
    useSaberProfileStore.getState().createProfile('Bench');
    const design = { ...useBladeStore.getState().config, baseColor: { r: 100, g: 150, b: 255 } };
    useBladeStore.setState({ config: design });
    const { usePresetListStore } = await import('@/stores/presetListStore');
    usePresetListStore.setState({ entries: [] });

    const off = await exportWith(null, board);
    expect(off).toMatch(plain);
    const max = await exportWith('Max', board);
    expect(max).toMatch(boosted);
    expect(max).not.toMatch(plain);
    expect(useBladeStore.getState().config).toBe(design);
  });
});
