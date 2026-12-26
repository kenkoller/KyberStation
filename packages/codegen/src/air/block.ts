// ─── Our own templates in a config.h ─────────────────────────────────
//
// A style writes its picture out in full, so any style works by itself. In a
// config.h each picture is written once, in front of the presets, and gets a
// name there; blades and presets that show the same one share it.

import { AIR_CODE, AIR_TEMPLATES } from './saberCode.js';

const BEGIN = '// ── Words and pictures in the air (KyberStation) ──';
const END = '// ── End of words and pictures in the air ──';

const USES_AIR = new RegExp(`\\b(?:${AIR_TEMPLATES.join('|')})\\s*<`);
const PICTURE = /\bAirPicture\s*<([\d\s,]+)>/g;
const NAMED = /struct (AirPicture\d+) : (AirPicture<[\d\s,]+>) \{\};/g;

/** Whether this style code needs what `airBlock` puts into the config. */
export const usesAir = (code: string): boolean => USES_AIR.test(code);

/** Numbers in rows, so the file stays readable. */
export function inRows(numbers: string[], indent: string, perRow = 10): string {
  const rows: string[] = [];
  for (let i = 0; i < numbers.length; i += perRow) rows.push(indent + numbers.slice(i, i + perRow).join(', '));
  return rows.join(',\n');
}

/**
 * What goes in front of the presets for these styles, and the styles as they
 * are written then. Without words or pictures in the air nothing changes.
 */
export function airBlock(styles: string[]): { block: string; styles: string[] } {
  if (!styles.some(usesAir)) return { block: '', styles };
  const names = new Map<string, string>();
  const written = styles.map((style) => style.replace(PICTURE, (_, list: string) => {
    const key = list.replace(/\s/g, '');
    if (!names.has(key)) names.set(key, `AirPicture${names.size + 1}`);
    return names.get(key)!;
  }));
  const pictures = Array.from(names, ([key, name]) => {
    const numbers = key.split(',');
    return `struct ${name} : AirPicture<${numbers.slice(0, 3).join(', ')},\n${inRows(numbers.slice(3), '  ')}> {};`;
  });
  return { block: [BEGIN, AIR_CODE.trimEnd(), ...pictures, END].join('\n'), styles: written };
}

/** The text without the block, and every picture written out in the styles again. */
export function withoutAirBlock(text: string): string {
  const from = text.indexOf(BEGIN);
  if (from < 0) return text;
  const end = text.indexOf(END, from);
  if (end < 0) return text;
  const pictures = new Map(Array.from(text.slice(from, end).matchAll(NAMED), (m) => [m[1]!, m[2]!]));
  const rest = text.slice(0, from) + text.slice(end + END.length).replace(/^\n/, '');
  return rest.replace(/\bAirPicture\d+\b/g, (name) => pictures.get(name) ?? name);
}
