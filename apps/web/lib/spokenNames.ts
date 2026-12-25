// ─── Spoken preset names: which recording, and in which folder ───
//
// When the preset changes, ProffieOS plays font.wav. A preset's font is a
// search path ("KNamex7k2;Vortex;common"), and the first folder in it that has
// a font.wav wins (sound/effect.h, ScanAll). So a small folder in front, with
// only that file in it, says the preset's name, while every other sound still
// comes from the font behind it. `lib/namesForCard.ts` puts them into exports.

/** A recording that says the name of a preset. The sound itself is in the browser's database. */
export interface SpokenName {
  /** The recording. A new one gets a new id, so Undo can bring the old one back. */
  recording: string;
  /** Its folder on the card. Recording again keeps it, so the saber's software still finds it. */
  folder: string;
  seconds: number;
  /** What the preset was called at the time. */
  says: string;
}

/** The file ProffieOS plays when the preset changes. */
export const NAME_FILE = 'font.wav';

/** Nobody names a sound font like this, so the folders can be told apart on a card. */
const NAME_FOLDER = /^KName[0-9a-z]{2,8}$/i;

export const isNameFolder = (folder: string): boolean => NAME_FOLDER.test(folder);

/** A folder that isn't in `taken`. Upper and lower case are the same on a card. */
export function newNameFolder(taken: Iterable<string>, random: () => number = Math.random): string {
  const used = new Set([...taken].map((f) => f.toLowerCase()));
  for (;;) {
    const folder = `KName${Array.from({ length: 4 }, () => Math.floor(random() * 36).toString(36)).join('')}`;
    if (!used.has(folder.toLowerCase())) return folder;
  }
}

/** A preset's font split into the folder that says its name, if there is one, and the rest. */
export function splitNameFolder(font: string): { nameFolder: string | null; font: string } {
  const [first, ...rest] = font.split(';');
  return rest.length > 0 && isNameFolder(first!.trim()) ? { nameFolder: first!.trim(), font: rest.join(';') } : { nameFolder: null, font };
}

/** A spoken name from a file someone may have changed. Its folder ends up in a path on the card. */
export function readSpokenName(value: unknown): SpokenName | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const { recording, folder, seconds, says } = value as Record<string, unknown>;
  if (typeof recording !== 'string' || !/^[\w-]{8,64}$/.test(recording)) return undefined;
  if (typeof folder !== 'string' || !isNameFolder(folder)) return undefined;
  return {
    recording,
    folder,
    seconds: typeof seconds === 'number' && Number.isFinite(seconds) ? seconds : 0,
    says: typeof says === 'string' ? says.slice(0, 100) : '',
  };
}
