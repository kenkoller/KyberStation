// ─── Spoken preset names on their way to the card ───
//
// The only place that puts a name's folder into a preset's font. ProffieOS says
// "font directory not found" at every change to a preset whose search path
// names a folder that isn't on the card (sound/effect.h, ScanOneDirectory; the
// other sounds still play). So a folder is named here only together with the
// file that goes into it, and whoever uses the fonts has to deliver the files.

import { loadNameRecording } from './fontDB';
import type { FontFolderFile } from './fontFolderFiles';
import { NAME_FILE, splitNameFolder, type SpokenName } from './spokenNames';

/**
 * ProffieOS copies the search path into 128 bytes without checking that it
 * fits, and ends it with two zeros (ProffieOS.ino, prop_base.h chdir).
 */
export const LONGEST_SEARCH_PATH = 126;

export interface PresetToName {
  name: string;
  /** The font as the export writes it without a spoken name. */
  font: string;
  spokenName?: SpokenName;
}

export interface NamesForCard {
  /** The font of each preset, in the order given, with the folder in front where there is one. */
  fonts: string[];
  /** Has to reach the card for `fonts` to be right. */
  files: FontFolderFile[];
  /** Which preset each folder is for. */
  folders: Array<{ folder: string; name: string }>;
  /** Presets with a recording that can't come along. They keep the sound of their font. */
  leftOut: Array<{ name: string; why: 'gone' | 'too-long' }>;
}

export interface CardFolders {
  /** Folder names on the card, when writing straight to it. */
  foldersOnCard?: readonly string[];
  /** The files in a folder on the card, as paths inside it. */
  listOnCard?: (folder: string) => Promise<string[]>;
}

export async function namesForCard(
  presets: readonly PresetToName[],
  { foldersOnCard = [], listOnCard }: CardFolders = {},
): Promise<NamesForCard> {
  const result: NamesForCard = { fonts: presets.map((p) => p.font), files: [], folders: [], leftOut: [] };
  if (!presets.some((p) => p.spokenName)) return result;

  // A preset already on the card can have the folder of its name in front.
  const fonts = new Set(presets.flatMap((p) => splitNameFolder(p.font).font.split(';')).map((f) => f.trim().toLowerCase()));
  /** By folder in lowercase: the recording in it. */
  const used = new Map<string, string>();

  /** The folder as it is on the card, null when it isn't there, false when it holds something else. */
  const onCard = async (folder: string): Promise<string | null | false> => {
    const there = foldersOnCard.find((f) => f.toLowerCase() === folder.toLowerCase());
    if (!there) return null;
    const files = await listOnCard?.(there);
    return files !== undefined && files.every((f) => f.toLowerCase() === NAME_FILE) && there;
  };

  const freeFolder = async ({ folder, recording }: SpokenName): Promise<string> => {
    for (let n = 0; ; n++) {
      const candidate = n === 0 ? folder : `${folder.slice(0, 9)}${n.toString(36)}`;
      const key = candidate.toLowerCase();
      if (fonts.has(key) || (used.has(key) && used.get(key) !== recording)) continue;
      const there = await onCard(candidate);
      if (there === false) continue;
      used.set(key, recording);
      return there ?? candidate;
    }
  };

  const written = new Set<string>();
  for (const [i, { name, font, spokenName }] of presets.entries()) {
    if (!spokenName) continue;
    const sound = await loadNameRecording(spokenName.recording).catch(() => null);
    if (!sound || sound.byteLength === 0) {
      result.leftOut.push({ name, why: 'gone' });
      continue;
    }
    const folder = await freeFolder(spokenName);
    const path = `${folder};${font}`;
    if (new TextEncoder().encode(path).length > LONGEST_SEARCH_PATH) {
      result.leftOut.push({ name, why: 'too-long' });
      continue;
    }
    result.fonts[i] = path;
    result.folders.push({ folder, name });
    if (written.has(folder)) continue;
    written.add(folder);
    result.files.push({ path: `${folder}/${NAME_FILE}`, content: new Uint8Array(sound) });
  }
  return result;
}

/** What to say about the names that stay behind, or null when none does. */
export function aboutLeftOut(leftOut: NamesForCard['leftOut']): string | null {
  const gone = leftOut.filter((l) => l.why === 'gone').map((l) => l.name);
  const long = leftOut.filter((l) => l.why === 'too-long').map((l) => l.name);
  const says = [
    gone.length > 0 && `The recording for ${gone.join(', ')} is not in this browser any more. Record it again on the list for your saber.`,
    long.length > 0 && `The sound folder of ${long.join(', ')} has too long a name to add a spoken one. Give the folder a shorter name.`,
  ].filter(Boolean);
  return says.length > 0 ? `${says.join(' ')} The saber plays the font’s own sound there.` : null;
}

/** For the ZIP, where the person copies the folders by hand. */
export const NAMES_README = 'SPOKEN_NAMES.txt';

export function namesReadme(folders: NamesForCard['folders']): string {
  return [
    'SPOKEN PRESET NAMES',
    '===================',
    '',
    'Each folder below holds a recording with the name of a preset. The saber',
    'plays it when you switch to that preset.',
    '',
    'COPY ALL OF THESE FOLDERS to the top level of the SD card, next to your',
    'sound folders:',
    '',
    ...folders.map(({ folder, name }) => `  ${folder}  ${name}`),
    '',
    'If one is missing, the saber says "font directory not found" each time you',
    'switch to that preset. Its other sounds still play. The same happens after',
    'you change to another SD card without copying these folders to it.',
    '',
    'New in KyberStation, and not tried on a saber from the app yet.',
    '',
  ].join('\n');
}
