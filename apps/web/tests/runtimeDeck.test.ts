import { describe, expect, it } from 'vitest';
import { mapBladeConfigToRuntimeStyle } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';
import {
  applyDesign,
  describeStyle,
  designFromStyle,
  newDeckPreset,
  parseDeck,
  pickActiveDeck,
  readCardDeck,
  saveCardDeck,
  serializeDeck,
  withFont,
} from '@/lib/runtimeDeck';
import { DEFAULT_CONFIG } from '@/stores/bladeStore';
import {
  createMemoryDirectory,
  firmwareWrittenPresetFile,
} from './fixtures/runtimePresets/memoryDirectoryHandle';

const TIME = 'Apr 21 2026 08:44:54';
const block = (name: string, n: number) =>
  `new_preset\nfont=Graflex;common\ntrack=tracks/venus.wav\nstyle=builtin ${n} 1\nstyle=builtin ${n} 2\nname=${name}\nvariation=7\n`;
const deckText = (...names: string[]) => `installed=${TIME}\n${names.map(block).join('')}end\n`;
const bytes = (s: string) => new TextEncoder().encode(s);
const text = (b?: Uint8Array) => new TextDecoder().decode(b);
const red = { ...DEFAULT_CONFIG, style: 'stable', baseColor: { r: 255, g: 0, b: 0 } } as BladeConfig;

describe('deck text', () => {
  it('writes back exactly what it read, escapes included', () => {
    const source = deckText('One', 'Back\\\\slash\\n2');
    const deck = parseDeck(source)!;
    expect(deck.presets[1].name).toBe('Back\\slash\n2');
    expect(serializeDeck(deck)).toBe(source);
  });

  it('keeps the previous value for lines a preset leaves out', () => {
    const deck = parseDeck(`installed=${TIME}\n${block('One', 0)}new_preset\n# note\nname = Two\nend\n`)!;
    expect(deck.presets[1]).toEqual({ ...deck.presets[0], name: 'Two' });
    expect(deck.presets[0].name).toBe('One');
  });

  it('refuses text ProffieOS refuses', () => {
    expect(parseDeck(block('One', 0) + 'end\n')).toBeNull();
    expect(parseDeck(`installed=${TIME}\n${block('One', 0)}`)).toBeNull();
  });
});

describe('which file the saber loads', () => {
  const saved = (name: string, iteration: number) => firmwareWrittenPresetFile(deckText(name), TIME, iteration);
  const pick = (ini: Uint8Array | null, tmp: Uint8Array | null) => {
    const deck = pickActiveDeck({ 'presets.ini': ini, 'presets.tmp': tmp });
    return deck && `${deck.source}:${deck.presets[0].name}`;
  };

  it('prefers the newest saber-written file, then plain presets.ini', () => {
    expect(pick(saved('A', 2), saved('B', 3))).toBe('presets.tmp:B');
    expect(pick(saved('A', 3), saved('B', 2))).toBe('presets.ini:A');
    expect(pick(bytes(deckText('A')), saved('B', 1))).toBe('presets.tmp:B');
    expect(pick(bytes(deckText('A')), bytes(deckText('B')))).toBe('presets.ini:A');
    expect(pick(null, null)).toBeNull();
  });

  it('skips a file with a bad checksum', () => {
    const damaged = saved('B', 9);
    damaged[600] ^= 1;
    expect(pick(saved('A', 2), damaged)).toBe('presets.ini:A');
  });
});

describe('saving', () => {
  it('changes one preset, keeps the rest, and leaves both files plain and identical', async () => {
    const original = firmwareWrittenPresetFile(deckText('A', 'B', 'C'), TIME, 5);
    const card = createMemoryDirectory({ 'presets.ini': original, 'presets.tmp': deckText('old') });
    const deck = (await readCardDeck(card.handle))!;
    const presets = deck.presets.map((p, i) => (i === 1 ? applyDesign(p, red) : p));
    const { backups } = await saveCardDeck(card.handle, deck, presets, 'S');

    const { styleString } = mapBladeConfigToRuntimeStyle(red);
    const expected = deckText('A', 'B', 'C').replace(/style=builtin 1 [12]/g, `style=${styleString}`);
    expect(text(card.files.get('presets.ini'))).toBe(expected);
    expect(text(card.files.get('presets.tmp'))).toBe(expected);
    expect(backups.map((b) => b.to)).toEqual(['presets_backup_S.ini', 'presets_backup_S.tmp']);
    expect(card.files.get('presets_backup_S.ini')).toEqual(original);
  });

  it('writes nothing when the card changed, the backup fails, or the deck is unusable', async () => {
    const card = createMemoryDirectory({ 'presets.ini': deckText('A') });
    const deck = (await readCardDeck(card.handle))!;
    await expect(saveCardDeck(card.handle, deck, [], 'S')).rejects.toThrow('at least one preset');

    const getFileHandle = card.handle.getFileHandle.bind(card.handle);
    card.handle.getFileHandle = async (name, opts) => {
      if (name.startsWith('presets_backup_') && opts?.create) throw new Error('card is full');
      return getFileHandle(name, opts);
    };
    await expect(saveCardDeck(card.handle, deck, deck.presets, 'S')).rejects.toThrow('card is full');
    card.handle.getFileHandle = getFileHandle;

    card.files.set('presets.tmp', bytes(deckText('B')));
    await expect(saveCardDeck(card.handle, deck, deck.presets, 'S')).rejects.toThrow('presets.tmp on the card has changed');
    expect(card.writeLog).toEqual([]);
  });
});

describe('editing', () => {
  const deck = parseDeck(deckText('A'))!;

  it('leaves a second blade with its own style alone', () => {
    const accent = { ...deck.presets[0], styles: ['advanced 1,2,3', 'fire 9,9,9 8,8,8'] };
    expect(applyDesign(accent, red).styles).toEqual([mapBladeConfigToRuntimeStyle(red).styleString, accent.styles[1]]);
  });

  it('keeps shared font folders and the blade count', () => {
    expect(withFont(deck.presets[0], 'Maul').font).toBe('Maul;common');
    expect(newDeckPreset(deck, 'New', 'Maul', red)).toMatchObject({
      name: 'New',
      font: 'Maul;common',
      track: 'tracks/Maul.wav',
      styles: { length: 2 },
    });
  });

  it('opens a card style as a design that maps back to the same style', () => {
    const gradient = {
      ...red,
      style: 'gradient',
      gradientStops: [
        { position: 0, color: { r: 255, g: 0, b: 0 } },
        { position: 0.5, color: { r: 0, g: 200, b: 3 } },
        { position: 1, color: { r: 9, g: 9, b: 255 } },
      ],
    } as BladeConfig;
    for (const config of [red, gradient, ...['unstable', 'fire', 'prism'].map((style) => ({ ...red, style }) as BladeConfig)]) {
      const { styleString } = mapBladeConfigToRuntimeStyle(config);
      const design = { ...DEFAULT_CONFIG, ...designFromStyle(styleString) } as BladeConfig;
      expect(mapBladeConfigToRuntimeStyle(design).styleString, config.style).toBe(styleString);
    }
    expect(designFromStyle('builtin 3 1')).toBeNull();
    expect(describeStyle('builtin 3 1').label).toBe('Factory style 4');
    expect(describeStyle('fire 65535,0,257 0,0,0').color).toEqual({ r: 255, g: 0, b: 1 });
  });
});
