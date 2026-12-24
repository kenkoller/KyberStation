/**
 * Which file plays when, as ProffieOS decides it (sound/effect.h and
 * sound/hybrid_font.h, 7.12). It goes by the name of the file only.
 */

import type { SoundFile } from './types.js';

/** A sound of a font, ready to play. */
export interface FontSound {
  file: SoundFile;
  buffer: AudioBuffer;
}

/** Every name ProffieOS looks for in a font. */
const NAMES = new Set(
  (
    'preon out poweron in poweroff pwroff pstoff boot font hum humm swing swng slsh spin swingl swingh lswing hswing ' +
    'clash clsh blaster blst stab force lockup lock bgnlock endlock drag bgndrag enddrag melt bgnmelt endmelt ' +
    'lb bgnlb endlb color ccbegin ccchange ccend lowbatt altchng quote track bladein bladeout ' +
    'blast auto bgnauto endauto armhum bgnarm endarm boom mnum clrlst'
  ).split(' '),
);

/**
 * What ProffieOS plays for each part of an effect: the first of the names the
 * font has. `a+b` means it picks from both.
 */
const PARTS = {
  preon: ['preon'],
  out: ['out', 'poweron'],
  hum: ['humm', 'hum'],
  in: ['in', 'poweroff+pwroff'],
  pstoff: ['pstoff'],
  swingl: ['swingl', 'lswing'],
  swingh: ['swingh', 'hswing'],
  swing: ['swng', 'swing'],
  slsh: ['slsh'],
  clash: ['clsh', 'clash'],
  blast: ['blst', 'blaster'],
  stab: ['stab', 'clsh', 'clash'],
  force: ['force'],
  bgnlock: ['bgnlock'],
  lockup: ['lockup', 'lock'],
  endlock: ['endlock', 'clash'],
  bgndrag: ['bgndrag', 'bgnlock'],
  drag: ['drag', 'lockup', 'lock'],
  enddrag: ['enddrag', 'endlock', 'clash'],
  bgnmelt: ['bgnmelt', 'bgndrag', 'bgnlock'],
  melt: ['melt', 'drag', 'lockup', 'lock'],
  endmelt: ['endmelt', 'enddrag', 'endlock', 'clash'],
  bgnlb: ['bgnlb', 'bgnlock'],
  lb: ['lb', 'lockup', 'lock'],
  endlb: ['endlb', 'endlock', 'clash'],
} as const satisfies Record<string, readonly string[]>;

export type SoundPart = keyof typeof PARTS;

/** `clsh`, `clsh3` and `clsh03` are the same sound. */
function nameIn(stem: string): string | null {
  const name = /^([a-z]+)\d*$/i.exec(stem)?.[1].toLowerCase();
  return name && NAMES.has(name) ? name : null;
}

/**
 * The folder of the font a file is in, and the name ProffieOS reads it under:
 * from `clsh03.wav`, `clsh/clsh03.wav` or `clsh/003.wav`, also inside `alt001`.
 * No name when ProffieOS would not find the file.
 */
export function placeSound(path: string): { font: string; name: string | null } {
  const folders = path.split('/');
  const stem = (folders.pop() ?? '').replace(/\.wav$/i, '');
  const last = () => folders[folders.length - 1]?.toLowerCase();

  let name = nameIn(stem);
  if (/^\d+$/.test(stem)) {
    const inside = [...folders];
    while (/^\d{3}$/.test(inside[inside.length - 1] ?? '')) inside.pop();
    const folder = inside.pop()?.toLowerCase();
    if (folder && inside.length > 0 && NAMES.has(folder)) {
      name = folder;
      folders.splice(inside.length);
    }
  } else if (name && last() === name && folders.length > 1) {
    folders.pop();
  }
  if (name && /^alt\d{3}$/.test(last() ?? '')) folders.pop();
  return { font: folders.join('/'), name };
}

/** The font's files that play for `part`, and the name they were found under. */
export function soundsFor<T extends { file: SoundFile }>(
  sounds: readonly T[],
  part: SoundPart,
): { name: string; sounds: T[] } | null {
  for (const either of PARTS[part]) {
    const names = either.split('+');
    const found = sounds.filter(({ file }) => names.includes(placeSound(file.path).name ?? ''));
    if (found.length > 0) return { name: names[0], sounds: found };
  }
  return null;
}

/** Where a file is inside the folder of its font. */
export function insideFont(path: string): string {
  const { font } = placeSound(path);
  return font === '' ? path : path.slice(font.length + 1);
}

/** Only the first name is their own. With the others they borrow another effect's sounds. */
const BORROWS: ReadonlySet<SoundPart> = new Set<SoundPart>([
  'stab', 'endlock', 'bgndrag', 'drag', 'enddrag', 'bgnmelt', 'melt', 'endmelt', 'bgnlb', 'lb', 'endlb',
]);

/** The name a new file gets, where it isn't the first of `PARTS`: these play over the hum. */
const NEW_NAME: Partial<Record<SoundPart, string>> = { hum: 'hum', lockup: 'lock' };

/**
 * Where to put one sound so the saber plays it for `part`: over every file
 * the font has for that, because the saber picks any of them. A font that has
 * none, or borrows another effect's, gets a file of its own.
 */
export function placesFor(files: readonly SoundFile[], part: SoundPart): string[] {
  const plays = soundsFor(files.map((file) => ({ file })), part);
  return plays && (plays.name === PARTS[part][0] || !BORROWS.has(part))
    ? plays.sounds.map(({ file }) => insideFont(file.path))
    : [`${NEW_NAME[part] ?? PARTS[part][0]}01.wav`];
}

/**
 * The fonts in a folder someone picked: one, or a whole collection. The paths
 * of their files then start with the name of the font.
 */
export function splitFonts(files: Iterable<File>): Array<{ name: string; files: File[] }> {
  const all = Array.from(files, (file) => ({ file, path: file.webkitRelativePath || file.name }));
  const isHidden = (path: string) => /(^|\/)\./.test(path);
  const homes = new Set<string>();
  for (const { path } of all) {
    if (isHidden(path) || !/\.wav$/i.test(path)) continue;
    const { font, name } = placeSound(path);
    if (name) homes.add(font);
  }
  const holds = (home: string, path: string) => home === '' || path.startsWith(`${home}/`);
  return [...homes]
    .filter((home) => ![...homes].some((other) => other !== home && holds(other, `${home}/`)))
    .sort((a, b) => a.localeCompare(b))
    .map((home) => {
      const name = home.split('/').pop() || 'My sounds';
      return {
        name,
        files: all
          .filter(({ path }) => holds(home, path) && !isHidden(path))
          .map(({ file, path }) => {
            const inside = home === '' ? path : path.slice(home.length + 1);
            return Object.defineProperty(file, 'webkitRelativePath', { value: `${name}/${inside}`, configurable: true });
          }),
      };
    });
}
