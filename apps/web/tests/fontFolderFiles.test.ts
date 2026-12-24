// Sound settings and screen pictures on their way into the font folders.
import JSZip from 'jszip';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FONT_SETTINGS, parseFontConfig } from '@kyberstation/sound';
import { effectiveSettings, fontFolderFiles, type FontExtras } from '@/lib/fontFolderFiles';
import { emptyPixels, packPixels } from '@/lib/screenImages';
import { exportMultiPresetZip } from '@/lib/zipExporter';
import { useBladeStore } from '@/stores/bladeStore';
import { useFontExtrasStore } from '@/stores/fontExtrasStore';

const sounds = vi.hoisted(() => ({ 'Kylo Ren/clash': 'boom' }) as Record<string, string>);
vi.mock('@/lib/fontDB', () => ({
  loadPickedSound: async (font: string, part: string) => {
    const sound = sounds[`${font}/${part}`];
    return sound ? new TextEncoder().encode(sound).buffer : null;
  },
}));

const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);
const files = async (...args: Parameters<typeof fontFolderFiles>) =>
  Object.fromEntries((await fontFolderFiles(...args)).map((f) => [f.path, text(f.content)]));
const KYLO: FontExtras = { folder: 'Kylo Ren', tuned: { sensitivity: 300, humVolume: 12 } };

describe('files for a font folder', () => {
  it('writes only what was changed, each value into the file ProffieOS reads it from', async () => {
    const out = await files([{ ...KYLO, own: { 'smoothsw.ini': '# mine\nVersion=2\nSwingSensitivity=450\n' } }]);
    expect(out).toEqual({
      'Kylo_Ren/smoothsw.ini': '# mine\nVersion=2\nSwingSensitivity=300\n',
      'Kylo_Ren/config.ini': 'volHum=12\n',
    });
  });

  it('says so in the file when it does not know what the font already has', async () => {
    const out = await files([KYLO]);
    expect(out['Kylo_Ren/smoothsw.ini']).toMatch(/^# From KyberStation\. If this font already has a smoothsw\.ini/);
    expect(parseFontConfig(out['Kylo_Ren/smoothsw.ini']).get('swingsensitivity')).toBe(300);
  });

  it('on a card, changes the file that is there and keeps every other byte', async () => {
    // "é" as one byte, the way Windows editors used to save it.
    const onCard = Uint8Array.from('# r\u00e9glage\r\nSwingSensitivity=360\r\nMyOwn=1\r\n', (c) => c.charCodeAt(0));
    const [file, ...rest] = await fontFolderFiles([{ folder: 'kylo ren', tuned: { sensitivity: 300 }, own: { 'smoothsw.ini': 'Old=1\n' } }], {
      foldersOnCard: ['Kylo Ren'],
      readFromCard: async (path) => (path === 'Kylo Ren/smoothsw.ini' ? onCard : null),
    });
    expect(rest).toEqual([]);
    expect(file.path).toBe('Kylo Ren/smoothsw.ini');
    expect(String.fromCharCode(...file.content)).toBe('# r\u00e9glage\r\nSwingSensitivity=300\r\nMyOwn=1\r\n');
  });

  it('gives a picked sound every name the saber looks for', async () => {
    const font = { folder: 'Kylo Ren', tuned: {}, sounds: { clash: { label: 'Boom', places: ['clsh1.wav', 'clsh2.wav'] } } };
    expect(await files([font])).toEqual({ 'Kylo_Ren/clsh1.wav': 'boom', 'Kylo_Ren/clsh2.wav': 'boom' });

    // On the card, the font has other files than the user's own copy.
    const card = {
      foldersOnCard: ['Kylo Ren'],
      readFromCard: async () => null,
      listOnCard: async () => ['config.ini', 'hum.wav', 'clsh/001.wav', 'clsh/002.wav', 'clsh/003.wav'],
    };
    expect(Object.keys(await files([font], card))).toEqual(['001', '002', '003'].map((n) => `Kylo Ren/clsh/${n}.wav`));
    // Alone in a new folder it would be a font without a hum.
    expect(await files([font], { ...card, foldersOnCard: [], usedFolders: ['Kylo_Ren'] })).toEqual({});
    // The browser has lost the file.
    expect(await files([{ ...font, sounds: { blast: { label: 'Gone', places: ['blst1.wav'] } } }])).toEqual({});
  });

  it('leaves fonts out that are neither on the card nor used', async () => {
    const card = { foldersOnCard: ['Other'], readFromCard: async () => null };
    expect(await files([KYLO], card)).toEqual({});
    expect(Object.keys(await files([KYLO], { ...card, usedFolders: ['Kylo_Ren'] }))).toHaveLength(2);
  });

  it('writes a moving picture as one file, with its speed', async () => {
    const frame = packPixels(emptyPixels());
    const out = await fontFolderFiles([{ folder: 'A', tuned: {}, images: { on: [frame, frame], boot: [frame] }, framesPerSecond: 12 }]);
    expect(out.map((f) => f.path)).toEqual(['A/config.ini', 'A/on.bmp', 'A/boot.bmp']);
    expect(text(out[0].content)).toContain('ProffieOSAnimationFrameRate=12\n');
  });
});

describe('the exports', () => {
  const preset = { name: 'One', config: useBladeStore.getState().config, fontName: 'Kylo_Ren' };
  const zip = async (boardId: 'proffie' | 'proffie_runtime' | 'xenopixel', fontExtras?: FontExtras[]) =>
    JSZip.loadAsync(await (await exportMultiPresetZip({ presets: [preset], boardId, fontExtras })).arrayBuffer());

  it.each(['proffie', 'proffie_runtime'] as const)('%s takes them along', async (board) => {
    expect(Object.keys((await zip(board, [KYLO])).files)).toContain('Kylo_Ren/smoothsw.ini');
    expect(Object.keys((await zip(board)).files).filter((f) => f.endsWith('smoothsw.ini'))).toEqual([]);
  });

  it('other boards have no use for them', async () => {
    expect(Object.keys((await zip('xenopixel', [KYLO])).files).filter((f) => f.endsWith('smoothsw.ini'))).toEqual([]);
  });
});

describe('the store', () => {
  beforeEach(() => useFontExtrasStore.setState({ fonts: {} }));
  const { setOwnFiles, tune, resetTuning } = useFontExtrasStore.getState();
  const font = () => useFontExtrasStore.getState().fonts['graflex'];

  it('starts from the font’s own values and forgets a change that is set back', () => {
    setOwnFiles('Graflex', { 'smoothsw.ini': 'SwingSensitivity=360\n' });
    expect(effectiveSettings(font())).toMatchObject({ sensitivity: 360, sharpness: FONT_SETTINGS.sharpness.defaultValue });
    tune('graflex', { sensitivity: 200, sharpness: 2 });
    expect(font().tuned).toEqual({ sensitivity: 200, sharpness: 2 });
    tune('Graflex', { sensitivity: 360 });
    expect(font().tuned).toEqual({ sharpness: 2 });
    resetTuning('Graflex');
    expect(font()).toMatchObject({ tuned: {}, own: { 'smoothsw.ini': 'SwingSensitivity=360\n' } });
  });
});
