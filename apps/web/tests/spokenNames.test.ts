import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/fontDB', async () => (await import('./fixtures/names/recordings')).db);

import { aboutLeftOut, LONGEST_SEARCH_PATH, namesForCard, namesReadme } from '@/lib/namesForCard';
import { isNameFolder, newNameFolder, readSpokenName, splitNameFolder } from '@/lib/spokenNames';
import { kept, recorded } from './fixtures/names/recordings';

beforeEach(() => kept.clear());
const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

describe('the folder of a spoken name', () => {
  it('is short, fine for a card, and known as ours', () => {
    for (let i = 0; i < 200; i++) {
      const folder = newNameFolder([]);
      expect(folder).toMatch(/^KName[0-9a-z]{4}$/);
      expect(isNameFolder(folder)).toBe(true);
    }
    expect(['KName01', 'kname7X2Q'].every(isNameFolder)).toBe(true);
    expect(['KName', 'Kenobi', 'KNameless_One', 'KName/..', 'common'].some(isNameFolder)).toBe(false);
  });

  it('is never one that is taken, in upper or lower case', () => {
    const rolls = [0, 0, 0, 0, 0, 0, 0, 0.99];
    expect(newNameFolder(['KNAME0000'], () => rolls.shift()!)).toBe('KName000z');
  });

  it('is told apart from the font behind it', () => {
    expect(splitNameFolder('KName01;Vortex;common')).toEqual({ nameFolder: 'KName01', font: 'Vortex;common' });
    for (const font of ['Vortex;common', 'KName01', '']) expect(splitNameFolder(font)).toEqual({ nameFolder: null, font });
  });

  it('is only taken from a file when it is one', () => {
    const good = { recording: 'abcd-1234', folder: 'KName7x2q', seconds: 1.2, says: 'Vader' };
    expect(readSpokenName({ ...good, more: 1 })).toEqual(good);
    expect(readSpokenName({ ...good, seconds: 'x', says: 5 })).toMatchObject({ seconds: 0, says: '' });
    for (const bad of [null, 'x', {}, { ...good, folder: '../..' }, { ...good, folder: 'Vortex' }, { ...good, recording: '' }, { ...good, recording: 7 }]) {
      expect(readSpokenName(bad)).toBeUndefined();
    }
  });
});

describe('spoken names on their way to the card', () => {
  it('leaves fonts alone when nothing is recorded, and does not look for recordings', async () => {
    const presets = [{ name: 'A', font: 'Vortex;common' }, { name: 'B', font: '' }];
    expect(await namesForCard(presets, { foldersOnCard: ['KName01'], listOnCard: () => Promise.reject(new Error('not asked')) })).toEqual({
      fonts: ['Vortex;common', ''], files: [], folders: [], leftOut: [],
    });
  });

  it('puts the folder in front of the font, for presets that share one too', async () => {
    const { fonts, files, folders } = await namesForCard([
      { name: 'A', font: 'Vortex;common', spokenName: recorded('KNameaaaa', 'says A') },
      { name: 'B', font: 'Vortex;common' },
      { name: 'C', font: 'Vortex;common', spokenName: recorded('KNamecccc', 'says C') },
    ]);
    expect(fonts).toEqual(['KNameaaaa;Vortex;common', 'Vortex;common', 'KNamecccc;Vortex;common']);
    expect(files.map((f) => [f.path, text(f.content)])).toEqual([['KNameaaaa/font.wav', 'says A'], ['KNamecccc/font.wav', 'says C']]);
    expect(folders).toEqual([{ folder: 'KNameaaaa', name: 'A' }, { folder: 'KNamecccc', name: 'C' }]);
  });

  it('names no folder when its recording is gone or empty', async () => {
    const gone = recorded('KNameaaaa', 'x');
    kept.delete(gone.recording);
    const { fonts, files, leftOut } = await namesForCard([
      { name: 'A', font: 'Vortex', spokenName: gone },
      { name: 'B', font: 'Vortex', spokenName: recorded('KNamebbbb', '') },
    ]);
    expect([fonts, files]).toEqual([['Vortex', 'Vortex'], []]);
    expect(leftOut).toEqual([{ name: 'A', why: 'gone' }, { name: 'B', why: 'gone' }]);
    expect(aboutLeftOut(leftOut)).toContain('The recording for A, B is not in this browser');
    expect(aboutLeftOut([])).toBeNull();
  });

  it('stays within the 128 bytes ProffieOS has for the path', async () => {
    const fits = 'x'.repeat(LONGEST_SEARCH_PATH - 'KNameaaaa;'.length);
    const { fonts, leftOut } = await namesForCard([
      { name: 'Fits', font: fits, spokenName: recorded('KNameaaaa', 'x') },
      { name: 'Too long', font: `${fits}y`, spokenName: recorded('KNamebbbb', 'x') },
      { name: 'Counts bytes', font: `${fits.slice(1)}é`, spokenName: recorded('KNamecccc', 'x') },
    ]);
    expect(fonts[0]).toHaveLength(LONGEST_SEARCH_PATH);
    expect(fonts.slice(1).every((f) => !f.startsWith('KName'))).toBe(true);
    expect(leftOut.map((l) => l.why)).toEqual(['too-long', 'too-long']);
  });

  it('uses its own folder on the card again, but never one with other files or a font of that name', async () => {
    const onCard: Record<string, string[]> = { KNAMEAAAA: ['font.wav'], KNamebbbb: ['font.wav', 'hum.wav'], KNamebbbb1: ['x/y.wav'] };
    const { fonts, files } = await namesForCard(
      [
        { name: 'A', font: 'KNamecccc', spokenName: recorded('KNameaaaa', 'a') },
        { name: 'B', font: 'Vortex', spokenName: recorded('KNamebbbb', 'b') },
        { name: 'C', font: 'Vortex', spokenName: recorded('KNamecccc', 'c') },
      ],
      { foldersOnCard: Object.keys(onCard), listOnCard: async (folder) => onCard[folder]! },
    );
    expect(fonts).toEqual(['KNAMEAAAA;KNamecccc', 'KNamebbbb2;Vortex', 'KNamecccc1;Vortex']);
    expect(files.map((f) => f.path)).toEqual(['KNAMEAAAA/font.wav', 'KNamebbbb2/font.wav', 'KNamecccc1/font.wav']);
    expect(files.every((f) => isNameFolder(f.path.split('/')[0]!))).toBe(true);
  });

  it('gives two recordings in one folder a folder each, and one recording for two presets a single one', async () => {
    const same = recorded('KNameaaaa', 'same');
    const { fonts, files } = await namesForCard([
      { name: 'A', font: 'V', spokenName: same },
      { name: 'B', font: 'V', spokenName: recorded('knameAAAA', 'other') },
      { name: 'C', font: 'V', spokenName: same },
    ]);
    expect(fonts).toEqual(['KNameaaaa;V', 'knameAAAA1;V', 'KNameaaaa;V']);
    expect(files.map((f) => text(f.content))).toEqual(['same', 'other']);
  });

  it('writes down which folder says what, and what happens without it', () => {
    const readme = namesReadme([{ folder: 'KNameaaaa', name: 'Vader' }]);
    expect(readme).toContain('KNameaaaa  Vader');
    expect(readme).toContain('COPY ALL OF THESE FOLDERS');
    expect(readme).toContain('"font directory not found"');
  });
});
