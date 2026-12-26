import { codeHelp, codeTemplate, codeTemplates, codeWords, parameterAt, placeAt, type CodeKind } from '@kyberstation/codegen';

export interface Suggestion {
  name: string;
  kind: CodeKind;
  help: string;
}

export const KIND_LABEL: Record<CodeKind, string> = {
  color: 'color', function: 'function', transition: 'transition', number: 'number', effect: 'effect name',
  lockup: 'lockup type', fire: 'fire settings', style: 'whole style', argument: 'Edit Mode place', picture: 'picture', any: 'value',
};

const ALL: Suggestion[] = [
  ...codeTemplates().map((t) => ({ name: t.name, kind: t.gives, help: codeHelp(t.name) ?? '' })),
  ...codeWords().map((w) => ({ name: w.name, kind: w.kind, help: '' })),
];

/** What value the cursor's place wants. */
export function wantedAt(code: string, cursor: number): CodeKind {
  const place = placeAt(code, cursor);
  if (!place) return 'style';
  const template = codeTemplate(place.name);
  const kind = template ? parameterAt(template, place.index)?.kind : undefined;
  return kind === 'style' ? 'color' : kind ?? 'any';
}

/** The name the cursor is in or right after. */
export function wordAt(code: string, cursor: number): { start: number; end: number; typed: string } {
  const start = cursor - /[\w:]*$/.exec(code.slice(0, cursor))![0].length;
  const end = cursor + /^[\w:]*/.exec(code.slice(cursor))![0].length;
  return { start, end, typed: code.slice(start, cursor) };
}

const RANK: CodeKind[] = ['color', 'function', 'transition'];

/** Names for this place, the likeliest first. */
export function suggest(code: string, cursor: number, limit = 40): Suggestion[] {
  const { typed } = wordAt(code, cursor);
  if (/^\d/.test(typed)) return [];
  const wanted = wantedAt(code, cursor);
  if (wanted === 'number') return [];
  // On top of a style only see-through layers make sense, and their names end in L.
  const place = placeAt(code, cursor);
  const onTop = place?.name === 'Layers' && place.index > 0;
  const search = typed.toLowerCase();
  const score = (s: Suggestion) => {
    const name = s.name.toLowerCase().replace('saberbase::', '');
    const at = name.startsWith(search) ? 0 : name.replace(/^tr/, '').startsWith(search) ? 1 : name.includes(search) ? 2 : -1;
    if (at < 0 && !s.name.toLowerCase().startsWith(search)) return -1;
    // A place that wants one kind never takes another.
    if (wanted !== 'any' && wanted !== 'style' && s.kind !== wanted) return -1;
    if (wanted === 'style' && s.kind !== 'style' && s.kind !== 'color') return -1;
    return Math.max(at, 0) * 10 + (onTop && s.kind === 'color' && !/L$/.test(s.name) ? 5 : 0) + (wanted === 'style' && s.kind !== 'style' ? 5 : 0) + (s.help ? 0 : 2) + (wanted === 'any' ? RANK.indexOf(s.kind) : 0);
  };
  return ALL.map((s) => ({ s, rank: score(s) }))
    .filter(({ rank }) => rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.s.name.length - b.s.name.length || a.s.name.localeCompare(b.s.name))
    .slice(0, limit)
    .map(({ s }) => s);
}

const FIRST: Record<CodeKind, string> = {
  color: 'White', function: 'Int<16384>', transition: 'TrFade<300>', number: '300', effect: 'EFFECT_CLASH',
  lockup: 'SaberBase::LOCKUP_NORMAL', fire: 'FireConfig<0,2000,2>', style: 'Blue', argument: 'BASE_COLOR_ARG', picture: 'AirPicture<8, 8, 0, 4294967295, 4294967295>', any: 'Int<0>',
};

/** A name with something valid between its brackets, and what to select after inserting it. */
export function filledIn(name: string): { text: string; select: [number, number] } {
  const template = codeTemplate(name);
  if (!template || template.takes.length === 0) return { text: name, select: [name.length, name.length] };
  const needed = template.takes.filter((p) => !p.optional);
  // Its color is what a layer is about, even where ProffieOS has one of its own.
  if (needed.length === 0 && template.takes[0]?.kind === 'color') needed.push(template.takes[0]);
  const values = needed.map((p) => FIRST[p.kind]);
  if (name === 'Rgb' || name === 'Rgb16') values.fill(name === 'Rgb' ? '255' : '65535');
  const text = `${name}<${values.join(', ')}>`;
  const from = name.length + 1;
  return { text, select: values[0] ? [from, from + values[0].length] : [text.length, text.length] };
}

/** How far one press moves a number. */
export function stepFor(value: number): number {
  const size = Math.abs(value);
  return size < 30 ? 1 : size < 200 ? 5 : size < 1000 ? 25 : size < 5000 ? 100 : 500;
}
