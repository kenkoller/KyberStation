// ─── The deck on the card ───
//
// Reads the preset list a saber is using now, so single presets can change
// while the rest stays exactly as it was. Behavior was checked against
// ProffieOS 7.12 (`common/current_preset.h`, `common/file_reader.h`):
// which of presets.ini / presets.tmp wins, the checksum, value escaping, and
// a preset inheriting the lines it leaves out. File layout: runtimePresetIO.ts.

import { mapBladeConfigToRuntimeStyle, isValidRuntimeStyleString } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';
import {
  backupFilesBeforeWrite,
  bytesEqual,
  ensureDirectory,
  readFileBytesIfExists,
  verifyFileContents,
  writeFileToDirectory,
} from './cardDetector';
import type { FontFolderFile } from './fontFolderFiles';
import {
  backupRuntimePresetFiles,
  extractFirmwarePayload,
  RUNTIME_PRESET_FILES,
  verifyRuntimePresetFiles,
  type RuntimePresetFileName,
} from './runtimePresetIO';
import { splitNameFolder } from './spokenNames';

export interface DeckPreset {
  name: string;
  /** Font search path, e.g. `Graflex;common`. */
  font: string;
  track: string;
  /** One style string per blade. */
  styles: string[];
  variation: number;
}

export interface Deck {
  installTime: string;
  presets: DeckPreset[];
}

type CardFiles = Record<RuntimePresetFileName, Uint8Array | null>;

export interface CardDeck extends Deck {
  /** The file the saber loads. */
  source: RuntimePresetFileName;
  /** Both files as they were read, to notice changes before saving. */
  files: CardFiles;
  /** The two files come from different firmware builds. */
  mixedFirmware: boolean;
}

// ─── Text format ───

function unescapeValue(raw: string): string {
  return raw.replace(/\\(.)/g, (_, c: string) => (c === 'n' ? '\n' : c === 't' ? '\t' : c));
}

function escapeValue(value: string): string {
  return value
    .replace(/\r/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t');
}

/** Parse a preset list. Null when ProffieOS would not accept the text. */
export function parseDeck(text: string): Deck | null {
  const lines = text.replace(/\r/g, '').split('\n');
  const installed = /^installed=(.*)$/.exec(lines[0] ?? '');
  if (!installed || !/\send\s*$/i.test(text)) return null;

  const presets: DeckPreset[] = [];
  let current: DeckPreset | undefined;
  let styleIndex = 0;
  for (const line of lines.slice(1)) {
    const match = /^[ \t]*([a-z0-9_.]+)[ \t]*(?:=[ \t]*(.*))?$/i.exec(line);
    if (!match) continue;
    const key = match[1].toLowerCase();
    if (key === 'end') break;
    if (key === 'new_preset') {
      // Lines a preset leaves out keep the previous preset's value.
      const previous: DeckPreset = current ?? { name: '', font: '', track: '', styles: [], variation: 0 };
      current = { ...previous, styles: [...previous.styles] };
      styleIndex = 0;
      presets.push(current);
      continue;
    }
    if (!current || match[2] === undefined) continue;
    const value = unescapeValue(match[2]);
    if (key === 'name' || key === 'font' || key === 'track') current[key] = value;
    else if (key === 'variation') current.variation = parseInt(value, 10) || 0;
    else if (key === 'style') current.styles[styleIndex++] = value;
  }
  return { installTime: installed[1], presets };
}

export function serializeDeck(deck: Deck): string {
  const lines = [`installed=${deck.installTime}`];
  for (const p of deck.presets) {
    lines.push('new_preset', `font=${escapeValue(p.font)}`, `track=${escapeValue(p.track)}`);
    for (const style of p.styles) lines.push(`style=${escapeValue(style)}`);
    lines.push(`name=${escapeValue(p.name)}`, `variation=${p.variation}`);
  }
  lines.push('end');
  return lines.join('\n') + '\n';
}

// ─── Reading the card ───

function savedByFirmware(bytes: Uint8Array | null): { payload: Uint8Array; iteration: number } | null {
  const payload = bytes && extractFirmwarePayload(bytes);
  if (!bytes || !payload) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset);
  let sum = 0;
  for (const byte of payload) sum = (Math.imul(sum, 997) + byte) >>> 0;
  if (sum !== view.getUint32(4, true)) return null;
  return { payload, iteration: view.getInt32(8, true) };
}

/** The deck the saber would load from these two files, or null. */
export function pickActiveDeck(files: CardFiles): (Deck & { source: RuntimePresetFileName }) | null {
  // Invalid UTF-8 throws: rewriting it would damage names we can't read.
  const decode = (bytes: Uint8Array) => new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  const saved = RUNTIME_PRESET_FILES.flatMap((source) => {
    const file = savedByFirmware(files[source]);
    return file ? [{ source, ...file }] : [];
  }).sort((a, b) => b.iteration - a.iteration); // stable, so presets.ini wins a tie
  const candidates = [
    ...saved,
    ...RUNTIME_PRESET_FILES.flatMap((source) => {
      const bytes = files[source];
      return bytes && !extractFirmwarePayload(bytes) ? [{ source, payload: bytes }] : [];
    }),
  ];
  for (const { source, payload } of candidates) {
    const deck = parseDeck(decode(payload));
    if (deck) return { ...deck, source };
  }
  return null;
}

async function readCardFiles(dir: FileSystemDirectoryHandle): Promise<CardFiles> {
  return {
    'presets.ini': await readFileBytesIfExists(dir, 'presets.ini'),
    'presets.tmp': await readFileBytesIfExists(dir, 'presets.tmp'),
  };
}

function installTimeOf(files: CardFiles, name: RuntimePresetFileName): string | null {
  const bytes = files[name];
  if (!bytes) return null;
  const head = (extractFirmwarePayload(bytes) ?? bytes).subarray(0, 200);
  return /^installed=([^\r\n]*)/.exec(new TextDecoder().decode(head))?.[1] ?? null;
}

export async function readCardDeck(dir: FileSystemDirectoryHandle): Promise<CardDeck | null> {
  const files = await readCardFiles(dir);
  const deck = pickActiveDeck(files);
  if (!deck) return null;
  const times = RUNTIME_PRESET_FILES.map((name) => installTimeOf(files, name)).filter(Boolean);
  return { ...deck, files, mixedFirmware: new Set(times).size > 1 };
}

// ─── Saving ───

/** What would stop the saber from loading this deck, in plain words. */
export function deckProblem(deck: Deck): string | null {
  if (deck.presets.length === 0) return 'The deck needs at least one preset.';
  const blades = deck.presets[0].styles.length;
  for (const p of deck.presets) {
    if (!p.font.trim()) return `"${p.name}" has no sound font.`;
    if (blades === 0 || p.styles.length !== blades) return `"${p.name}" is missing a blade style.`;
    if (!p.styles.every(isValidRuntimeStyleString)) return `"${p.name}" has a style the saber can't read.`;
  }
  return null;
}

/**
 * Save an edited deck. Stops, with the card untouched, if the files changed
 * since they were read or the backup fails. Returns the backups and the deck
 * as it now is on the card.
 *
 * `nameFiles` are the spoken names that `presets` refers to. They go first, so
 * the deck never names a folder that isn't there.
 */
export async function saveCardDeck(
  dir: FileSystemDirectoryHandle,
  loaded: CardDeck,
  presets: DeckPreset[],
  stamp: string,
  nameFiles: readonly FontFolderFile[] = [],
): Promise<{ backups: Array<{ from: string; to: string }>; deck: CardDeck }> {
  const next: Deck = { installTime: loaded.installTime, presets };
  const problem = deckProblem(next);
  if (problem) throw new Error(problem);

  const now = await readCardFiles(dir);
  for (const name of RUNTIME_PRESET_FILES) {
    const before = loaded.files[name];
    const after = now[name];
    const same = before && after ? bytesEqual(before, after) : before === after;
    if (!same) throw new Error(`${name} on the card has changed since you opened it. Open the card again.`);
  }

  const backups: Array<{ from: string; to: string }> = await backupRuntimePresetFiles(dir, stamp);
  const oldNames = await backupFilesBeforeWrite(dir, [...nameFiles], stamp);
  if (oldNames) backups.push(...oldNames.paths.map((path) => ({ from: path, to: `${oldNames.folder}/${path}` })));
  for (const { path, content } of nameFiles) {
    const [folder, file] = path.split('/') as [string, string];
    await writeFileToDirectory(await ensureDirectory(dir, folder), file, content as Uint8Array<ArrayBuffer>);
    if (!(await verifyFileContents(dir, path, content))) throw new Error(`${path} did not save correctly, so the deck stayed as it was.`);
  }
  const content = serializeDeck(next);
  // presets.ini first: until presets.tmp is replaced too, the saber loads
  // either the whole old deck or the whole new one.
  for (const name of RUNTIME_PRESET_FILES) await writeFileToDirectory(dir, name, content);
  const verified = await verifyRuntimePresetFiles(dir, content);
  const bad = RUNTIME_PRESET_FILES.filter((name) => !verified[name]);
  if (bad.length > 0) {
    throw new Error(
      `${bad.join(' and ')} did not save correctly. Your old deck is in ${backups.map((b) => b.to).join(' and ')}.`,
    );
  }
  const deck = await readCardDeck(dir);
  if (!deck) throw new Error('The saved deck could not be read back.');
  return { backups, deck };
}

// ─── Editing ───

/** Blades that show the same preset as the main blade, rather than their own style. */
function followsMainBlade(style: string, main: string): boolean {
  if (style === main) return true;
  const factory = /^builtin (\d+) \d+/;
  const a = factory.exec(style)?.[1];
  return a !== undefined && a === factory.exec(main)?.[1];
}

/** Put a design on a preset. A second blade with a style of its own keeps it. */
export function applyDesign(preset: DeckPreset, config: BladeConfig): DeckPreset {
  const { styleString } = mapBladeConfigToRuntimeStyle(config);
  const main = preset.styles[0];
  return {
    ...preset,
    styles: preset.styles.map((s) => (followsMainBlade(s, main) ? styleString : s)),
  };
}

/** Change the main font folder and keep the rest of the search path: `;common`, and its spoken name in front. */
export function withFont(preset: DeckPreset, folder: string): DeckPreset {
  const { nameFolder, font } = splitNameFolder(preset.font);
  return { ...preset, font: [...(nameFolder ? [nameFolder] : []), folder, ...font.split(';').slice(1)].join(';') };
}

export function mainFont(preset: DeckPreset): string {
  return splitNameFolder(preset.font).font.split(';')[0].trim();
}

/** A new preset for this deck, with its blade count and shared font folders. */
export function newDeckPreset(deck: Deck, name: string, folder: string, config: BladeConfig): DeckPreset {
  const like = deck.presets[0];
  const { styleString } = mapBladeConfigToRuntimeStyle(config);
  return {
    ...withFont({ name, font: splitNameFolder(like.font).font, track: '', styles: [], variation: 0 }, folder),
    track: `tracks/${folder}.wav`,
    styles: like.styles.map(() => styleString),
  };
}

// ─── Describing a style, and opening it in the editor ───

function readColor(arg: string | undefined): { r: number; g: number; b: number } | null {
  const parts = (arg ?? '').split(',').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const [r, g, b] = parts.map((n) => Math.min(255, Math.round(n / 257)));
  return { r, g, b };
}

const VERB_LABELS: Record<string, string> = {
  standard: 'Solid color',
  advanced: 'Solid or gradient',
  fire: 'Fire',
  unstable: 'Unstable',
  strobe: 'Strobe',
  cycle: 'Sound-reactive',
  rainbow: 'Rainbow',
  charging: 'Charging',
};

export function describeStyle(style: string): {
  label: string;
  color: { r: number; g: number; b: number } | null;
} {
  const [verb, ...args] = style.split(' ');
  if (verb === 'builtin') return { label: `Factory style ${Number(args[0]) + 1}`, color: null };
  const colorArg = verb === 'strobe' || verb === 'unstable' ? args[1] : args[0];
  return { label: VERB_LABELS[verb] ?? verb, color: readColor(colorArg) };
}

/**
 * The design settings behind a style string, to continue editing a preset
 * that is on the card. Null for factory styles (their code is only in the
 * firmware) and for verbs without a matching design.
 */
export function designFromStyle(style: string): Partial<BladeConfig> | null {
  const [verb, ...args] = style.split(' ');
  const color = (i: number) => readColor(args[i]);
  const timing = (i: number) => {
    const ignitionMs = Number(args[i]);
    const retractionMs = Number(args[i + 1]);
    return ignitionMs > 0 && retractionMs > 0 ? { ignitionMs, retractionMs } : {};
  };
  switch (verb) {
    case 'standard': {
      const [baseColor, clashColor] = [color(0), color(1)];
      return baseColor && clashColor && { style: 'stable', baseColor, clashColor, ...timing(2) };
    }
    case 'advanced': {
      const [hilt, middle, tip] = [color(0), color(1), color(2)];
      const [blastColor, lockupColor, clashColor] = [color(5), color(6), color(7)];
      if (!hilt || !middle || !tip || !blastColor || !lockupColor || !clashColor) return null;
      const solid = args[0] === args[1] && args[1] === args[2];
      return {
        style: solid ? 'stable' : 'gradient',
        baseColor: hilt,
        ...(solid
          ? {}
          : {
              gradientInterpolation: 'linear',
              gradientStops: [
                { position: 0, color: hilt },
                { position: 0.5, color: middle },
                { position: 1, color: tip },
              ],
            }),
        blastColor,
        lockupColor,
        clashColor,
        ...timing(8),
      };
    }
    case 'unstable': {
      const baseColor = color(1);
      return baseColor && { style: 'unstable', baseColor, ...timing(4) };
    }
    case 'fire': {
      const baseColor = color(0);
      return baseColor && { style: 'fire', baseColor };
    }
    case 'rainbow':
      return { style: 'prism', ...timing(0) };
    default:
      return null;
  }
}
