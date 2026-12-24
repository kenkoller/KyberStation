// Files that go into a sound font's folder on the card besides the sounds:
// its ProffieOS settings and the pictures for a screen in the hilt.

import {
  DEFAULT_FONT_SETTINGS,
  FONT_SETTINGS,
  FONT_SETTING_IDS,
  mergeFontConfig,
  parseFontConfig,
  type FontConfigFile,
  type FontSettings,
  type SoundPart,
  placesFor,
} from '@kyberstation/sound';
import { loadPickedSound } from './fontDB';
import { encodeScreenImage, type ScreenImage } from './screenImages';
import { resolveExportFont } from './fontNames';
import type { SoundPicks } from './soundPicks';

export interface FontExtras {
  /** The font's folder, as the user's own copy names it. */
  folder: string;
  /** Only what the user changed. */
  tuned: Partial<FontSettings>;
  /** The font's own files, when it was opened here. */
  own?: Partial<Record<FontConfigFile, string>>;
  images?: Partial<Record<ScreenImage, string[]>>;
  /** Sounds of the user's choice. The files themselves are in the browser's database. */
  sounds?: SoundPicks;
  /** Pictures a second for a moving picture. */
  framesPerSecond?: number;
}

export const CONFIG_FILES: readonly FontConfigFile[] = ['smoothsw.ini', 'config.ini'];
const FRAME_RATE = 'ProffieOSAnimationFrameRate';

/** The settings the font comes with. */
export function ownSettings(extras: Pick<FontExtras, 'own'> | undefined): FontSettings {
  const settings = { ...DEFAULT_FONT_SETTINGS };
  for (const file of CONFIG_FILES) {
    const values = parseFontConfig(extras?.own?.[file] ?? '');
    for (const id of FONT_SETTING_IDS) {
      const { file: home, key } = FONT_SETTINGS[id];
      const value = home === file ? values.get(key.toLowerCase()) : undefined;
      if (value !== undefined) settings[id] = value;
    }
  }
  return settings;
}

export function effectiveSettings(extras: FontExtras | undefined): FontSettings {
  return { ...ownSettings(extras), ...extras?.tuned };
}

function changedValues(extras: FontExtras, file: FontConfigFile): Record<string, number> {
  const values: Record<string, number> = {};
  for (const id of FONT_SETTING_IDS) {
    const value = extras.tuned[id];
    if (FONT_SETTINGS[id].file === file && value !== undefined) values[FONT_SETTINGS[id].key] = value;
  }
  const moves = Object.values(extras.images ?? {}).some((frames) => frames.length > 1);
  if (file === 'config.ini' && moves && extras.framesPerSecond) values[FRAME_RATE] = extras.framesPerSecond;
  return values;
}

export interface FontFolderFile {
  path: string;
  content: Uint8Array;
}

/** A character per byte, so text in any encoding comes back out unchanged. */
const bytesToText = (bytes: Uint8Array) => Array.from(bytes, (b) => String.fromCharCode(b)).join('');
const textToBytes = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0));

const UNKNOWN_OWN_FILE = (file: FontConfigFile) =>
  `# From KyberStation. If this font already has a ${file}, do not replace it:\n# copy the lines below into it instead.\n`;

export interface FontFolderOptions {
  /** Folder names on the card, when writing straight to it. */
  foldersOnCard?: readonly string[];
  /** Folders the exported presets use. */
  usedFolders?: readonly string[];
  /** Reads a file from the card; null when it is not there. */
  readFromCard?: (path: string) => Promise<Uint8Array | null>;
  /** The files in a font's folder on the card, as paths inside it. */
  listOnCard?: (folder: string) => Promise<string[]>;
}

/** Whether there is anything to put into the font's folder. */
export const hasExtras = ({ tuned, images = {}, sounds = {} }: FontExtras): boolean =>
  [tuned, images, sounds].some((part) => Object.keys(part).length > 0);

/**
 * Everything the user set for their fonts, as files. On a card, the font's
 * settings files are taken from the card, so nothing in them gets lost. Fonts
 * that are neither on the card nor used by a preset are left out there.
 */
export async function fontFolderFiles(
  fonts: readonly FontExtras[],
  { foldersOnCard, usedFolders = [], readFromCard, listOnCard }: FontFolderOptions = {},
): Promise<FontFolderFile[]> {
  const files: FontFolderFile[] = [];
  for (const extras of fonts) {
    const { folder, onCard } = resolveExportFont(extras.folder, 0, foldersOnCard);
    if (readFromCard && !onCard && !usedFolders.some((used) => used.toLowerCase() === folder.toLowerCase())) continue;
    for (const file of CONFIG_FILES) {
      const values = changedValues(extras, file);
      if (Object.keys(values).length === 0) continue;
      const path = `${folder}/${file}`;
      const onCardNow = await readFromCard?.(path);
      const own = extras.own?.[file];
      const current = onCardNow ?? (own === undefined ? undefined : new TextEncoder().encode(own));
      // On the card we know there is no such file; in a ZIP we can't.
      const start = current ? bytesToText(current) : readFromCard || extras.own ? undefined : UNKNOWN_OWN_FILE(file);
      files.push({ path, content: textToBytes(mergeFontConfig(start, values)) });
    }
    for (const [image, frames] of Object.entries(extras.images ?? {})) {
      if (frames.length > 0) files.push({ path: `${folder}/${image}.bmp`, content: encodeScreenImage(frames) });
    }
    // A folder with nothing but these would be a font without a hum.
    if (readFromCard && !onCard) continue;
    for (const [part, pick] of Object.entries(extras.sounds ?? {}) as Array<[SoundPart, SoundPicks[SoundPart] & object]>) {
      const sound = await loadPickedSound(extras.folder, part);
      if (!sound) continue;
      // The font on the card may have more files than the user's copy, and the saber plays them all.
      const there = (await listOnCard?.(folder))?.filter((path) => /\.wav$/i.test(path));
      const places = there
        ? placesFor(there.map((path) => ({ name: path, category: 'swing', path: `${folder}/${path}` })), part)
        : pick.places;
      for (const place of places) files.push({ path: `${folder}/${place}`, content: new Uint8Array(sound) });
    }
  }
  return files;
}
