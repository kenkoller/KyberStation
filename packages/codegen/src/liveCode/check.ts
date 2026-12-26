// ─── Checking style code while someone types it ───
//
// Reads code that may be half finished, keeps where every part stands, and
// says what is wrong in plain words at the exact spot. What each template takes
// comes from ProffieOS's own headers (signatures.ts), so an error here is one
// the compiler would report too.

import { AIR_SIGNATURES, pictureProblem } from '../air/signatures.js';
import { tokenize, type Token } from '../parser/Lexer.js';
import {
  PROFFIE_ARGUMENTS,
  PROFFIE_COLORS,
  PROFFIE_EFFECTS,
  PROFFIE_LOCKUPS,
  PROFFIE_SIGNATURES,
} from './signatures.js';

export type CodeKind =
  | 'color' | 'function' | 'transition' | 'number' | 'effect' | 'lockup' | 'fire' | 'style' | 'argument' | 'picture' | 'any';

export interface CodeParameter {
  name: string;
  kind: CodeKind;
  optional: boolean;
  /** Any number of these. */
  rest: boolean;
}

export interface CodeTemplate {
  name: string;
  gives: CodeKind;
  takes: readonly CodeParameter[];
}

/** One name or number in the code, and what stands between its brackets. */
export interface CodeNode {
  name: string;
  /** The name itself. */
  start: number;
  nameEnd: number;
  /** After the closing bracket. */
  end: number;
  /** Where `<` is, if there is one. */
  open?: number;
  /** Where `>` is, if there is one. */
  close?: number;
  args: CodeNode[];
}

export interface CodeProblem {
  start: number;
  end: number;
  message: string;
  /** A name to put in this place instead. */
  fix?: string;
  /** A name ProffieOS 7.12 doesn't have. It may be your own template. */
  unknownName?: boolean;
}

export interface CheckedCode {
  root: CodeNode | null;
  /** In the order they stand in the code. Empty: ready for the saber. */
  problems: CodeProblem[];
}

/** More than any style that fits a saber, and little enough to check on every key press. */
export const MAX_CODE_LENGTH = 200_000;
const MAX_DEPTH = 80;
const MAX_PROBLEMS = 20;

const templates = new Map<string, CodeTemplate>(
  Object.entries({ ...PROFFIE_SIGNATURES, ...AIR_SIGNATURES }).map(([name, [gives, takes]]) => [
    name,
    {
      name,
      gives: gives as CodeKind,
      takes: takes === '' ? [] : takes.split(', ').map((text) => {
        const [, dots, id, kind, standard] = /^(\.\.\.)?(\w+):(\w+)(=)?$/.exec(text)!;
        return { name: id!, kind: kind as CodeKind, optional: Boolean(standard || dots), rest: Boolean(dots) };
      }),
    },
  ]),
);

const words = new Map<string, CodeKind>([
  ...Object.keys(PROFFIE_COLORS).map((name): [string, CodeKind] => [name, 'color']),
  ...PROFFIE_EFFECTS.map((name): [string, CodeKind] => [name, 'effect']),
  ...PROFFIE_LOCKUPS.map((name): [string, CodeKind] => [`SaberBase::${name}`, 'lockup']),
  ...PROFFIE_ARGUMENTS.map((name): [string, CodeKind] => [name, 'argument']),
]);

export const codeTemplate = (name: string): CodeTemplate | undefined => templates.get(name);
export const codeTemplates = (): CodeTemplate[] => [...templates.values()];
/** Names without values: colors, effects, lockup types and Edit Mode places. */
export const codeWords = (): Array<{ name: string; kind: CodeKind }> => [...words].map(([name, kind]) => ({ name, kind }));

/** What a name stands for, or undefined if ProffieOS 7.12 doesn't have it. */
export function kindOfName(name: string): CodeKind | undefined {
  if (/^-?\d/.test(name)) return 'number';
  return templates.get(name)?.gives ?? words.get(name);
}

const least = (t: CodeTemplate) => t.takes.filter((p) => !p.optional).length;
const most = (t: CodeTemplate) => (t.takes.some((p) => p.rest) ? Infinity : t.takes.length);

/** The parameter at a place, where the last one may repeat. */
export function parameterAt(template: CodeTemplate, index: number): CodeParameter | undefined {
  const last = template.takes[template.takes.length - 1];
  return template.takes[index] ?? (last?.rest ? last : undefined);
}

const A_KIND: Record<CodeKind, string> = {
  color: 'a color', function: 'a function', transition: 'a transition', number: 'a plain number',
  effect: 'an effect name', lockup: 'a lockup type', fire: 'FireConfig<…>', style: 'a whole style',
  argument: 'an Edit Mode place', picture: 'a picture for the air', any: 'a value',
};
const EXAMPLES: Partial<Record<CodeKind, string>> = {
  color: 'Red or Rgb<255,0,0>', transition: 'TrFade<300>', number: '300', effect: 'EFFECT_CLASH', lockup: 'SaberBase::LOCKUP_NORMAL', picture: 'AirPicture<…>',
};
const values = (n: number) => (n === 1 ? '1 value' : `${n} values`);

// ─── Reading ───

type Piece = Token & { end: number };

class Reader {
  private pieces: Piece[];
  private at = 0;
  problems: CodeProblem[] = [];
  /** Brackets that were never closed, the outer ones last. */
  unclosed: CodeNode[] = [];

  constructor(code: string) {
    this.pieces = joinNumbers(tokenize(code)
      .filter((t) => t.type !== 'WHITESPACE' && t.type !== 'COMMENT')
      .map((t) => ({ ...t, end: t.position + t.value.length })));
  }

  peek(): Piece {
    return this.pieces[Math.min(this.at, this.pieces.length - 1)]!;
  }

  take(): Piece {
    const piece = this.peek();
    if (this.at < this.pieces.length - 1) this.at++;
    return piece;
  }

  report(start: number, end: number, message: string, extra?: Partial<CodeProblem>) {
    this.problems.push({ start, end: Math.max(end, start), message, ...extra });
  }

  /** One value: a number, a name, or a name with values in brackets. */
  value(depth: number): CodeNode {
    const piece = this.take();
    const node: CodeNode = { name: piece.value, start: piece.position, nameEnd: piece.end, end: piece.end, args: [] };
    if (this.peek().type !== 'OPEN_ANGLE') return node;
    const open = this.take();
    node.open = open.position;
    if (depth >= MAX_DEPTH) throw new TooDeep(open.position);

    let comma: Piece | null = null;
    for (;;) {
      const here = this.peek();
      if (here.type === 'TEMPLATE_NAME' || here.type === 'INTEGER') {
        const before = node.args[node.args.length - 1];
        if (before && !comma) this.report(before.end - 1, before.end, `A comma is missing before ${here.value}.`);
        node.args.push(this.value(depth + 1));
        comma = null;
      } else if (here.type === 'COMMA') {
        this.take();
        if (comma || node.args.length === 0) this.report(here.position, here.end, 'A value is missing before this comma.');
        comma = here;
      } else if (here.type === 'CLOSE_ANGLE') {
        this.take();
        if (comma) this.report(comma.position, comma.end, 'A value is missing after this comma.');
        node.close = here.position;
        node.end = here.end;
        return node;
      } else if (here.type === 'EOF') {
        node.end = here.position;
        this.unclosed.push(node);
        return node;
      } else {
        this.take();
        // `Int<5>()` in the middle. The pair is one mistake, not two.
        if (here.type === 'OPEN_PAREN' && this.peek().type === 'CLOSE_PAREN') this.take();
        this.report(here.position, here.end, 'Round brackets only go at the very end of a style, after StylePtr<…>.');
      }
    }
  }
}

class TooDeep extends Error {
  constructor(readonly position: number) { super(); }
}

/** The lexer cuts 0x1F and 12abc in two. */
function joinNumbers(pieces: Piece[]): Piece[] {
  const out: Piece[] = [];
  for (const piece of pieces) {
    const last = out[out.length - 1];
    if (last?.type === 'INTEGER' && piece.type === 'TEMPLATE_NAME' && last.end === piece.position) {
      out[out.length - 1] = { ...last, value: last.value + piece.value, end: piece.end };
    } else out.push(piece);
  }
  return out;
}

const WHOLE_NUMBER = /^-?(\d+|0x[\da-f]+)$/i;

/** Characters that never belong in a style, reported together when they touch. */
function strayCharacters(code: string, reader: Reader) {
  const bare = code.replace(/\/\*[\s\S]*?(\*\/|$)|\/\/[^\n]*/g, (m) => ' '.repeat(m.length));
  const end = bare.replace(/[\s,;]+$/, '').length;
  for (const match of bare.matchAll(/[^\w\s<>(),:-]+|(?<!:):(?!:)|-(?!\d)/g)) {
    if (match.index >= end) break;
    if (reader.problems.length >= MAX_PROBLEMS) break;
    const [text] = match;
    reader.report(match.index, match.index + text.length,
      /^[+*/-]$/.test(text) ? 'KyberStation can’t do sums here. Write the result instead.'
      : text === '.' ? 'Numbers in style code have no decimals.'
      : /^["']/.test(text) ? 'Text in quotes doesn’t belong in a style.'
      : text === ';' ? 'The style ends here. Take out what follows, or this “;”.'
      : `“${text.slice(0, 10)}” doesn’t belong in a style.`);
  }
}

// ─── Checking ───

/** Letters to change, add, drop or swap to get from one name to the other, up to `limit`. */
function distance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let before: number[] = [];
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (same ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j]!, before[j - 2]! + 1);
    }
    before = row;
    row = next;
  }
  return row[b.length]!;
}

/** The name someone probably meant. Names that fit the place come first. */
export function closestName(name: string, wanted: CodeKind = 'any'): string | undefined {
  if (name.length > 60) return undefined;
  const limit = name.length < 5 ? 1 : name.length < 10 ? 2 : 3;
  let best: { name: string; score: number } | undefined;
  for (const candidate of [...templates.keys(), ...words.keys()]) {
    const plain = candidate.replace('SaberBase::', '');
    const typed = name.replace(/^SaberBase::?/, '');
    const steps = distance(typed.toLowerCase(), plain.toLowerCase(), limit);
    if (steps > limit) continue;
    const kind = kindOfName(candidate);
    const score = steps * 4 + distance(typed, plain, 20) / 100 + (wanted === 'any' || kind === wanted ? 0 : 2) + (plain[0] === typed[0] ? 0 : 1);
    if (!best || score < best.score) best = { name: candidate, score };
  }
  return best?.name;
}

function checkNode(node: CodeNode, wanted: CodeKind, reader: Reader): void {
  const { problems } = reader;
  if (problems.length >= MAX_PROBLEMS) return;
  const kind = kindOfName(node.name);
  const report = (message: string, extra?: Partial<CodeProblem>) => reader.report(node.start, node.nameEnd, message, extra);

  if (kind === 'number') {
    if (!WHOLE_NUMBER.test(node.name)) report(`${node.name} is not a whole number.`);
    else if (node.open !== undefined) report('A number can’t have values in brackets.');
    else if (wanted === 'function') report(`This place needs a function. For a fixed number write Int<${node.name}>.`, { fix: `Int<${node.name}>` });
    else if (wanted !== 'number' && wanted !== 'argument' && wanted !== 'any') report(`This place needs ${wants(wanted)}, not a number.`);
    return;
  }

  if (!kind) {
    const close = closestName(node.name, wanted);
    const missingScope = PROFFIE_LOCKUPS.includes(node.name);
    report(
      missingScope ? `Lockup types need SaberBase:: in front: SaberBase::${node.name}.`
      : `ProffieOS has no ${node.name}.${close ? ` Did you mean ${close}?` : ''}`,
      { ...(close && { fix: close }), unknownName: !missingScope },
    );
    for (const arg of node.args) checkNode(arg, 'any', reader);
    return;
  }

  const fits = wanted === 'any' || kind === wanted || (wanted === 'number' && kind === 'argument');
  if (!fits) {
    const inner = node.name === 'Int' ? node.args[0]?.name : undefined;
    if (wanted === 'number' && inner) report(`This place needs a plain number: write ${inner}, without Int<>.`);
    else report(`This place needs ${wants(wanted)}. ${node.name} is ${A_KIND[kind]}.`);
  } else if (kind === 'style') {
    // Reached only through `any`, the root is checked apart.
    report(`${node.name} can only stand at the very start.`);
  }

  const template = templates.get(node.name);
  if (!template) {
    if (node.open !== undefined) reader.report(node.start, node.nameEnd, `${node.name} takes no values. Take out the < > after it.`);
    return;
  }
  checkArguments(node, template, reader);
}

const wants = (kind: CodeKind) => `${A_KIND[kind]}${EXAMPLES[kind] ? `, such as ${EXAMPLES[kind]}` : ''}`;

function checkArguments(node: CodeNode, template: CodeTemplate, reader: Reader): void {
  const count = node.args.length;
  const min = least(template);
  const max = most(template);
  const report = (start: number, end: number, message: string, extra?: Partial<CodeProblem>) => reader.report(start, end, message, extra);

  if (template.takes.length === 0) {
    if (node.open !== undefined) report(node.start, node.nameEnd, `${node.name} takes no values. Take out the < > after it.`);
  } else if (node.open === undefined) {
    report(node.start, node.nameEnd, min === 0
      ? `${node.name} needs < > after it, even when it is empty.`
      : `${node.name} takes ${takes(min, max)}. Write them in < > after it.`, min === 0 ? { fix: `${node.name}<>` } : undefined);
  } else if (count < min || count > max) {
    const message = `${node.name} takes ${takes(min, max)}, this has ${count === 0 ? 'none' : count}.`;
    if (count > max && node.args[max]) report(node.args[max]!.start, node.args[count - 1]!.end, message);
    else {
      const missing = template.takes.filter((p) => !p.optional)[count];
      report(node.start, node.nameEnd, missing ? `${message} The next one is ${wants(missing.kind)}.` : message);
    }
  }
  if (node.name === 'AirPicture' && node.open !== undefined && count >= min) return checkPicture(node, reader);
  node.args.forEach((arg, i) => {
    const parameter = parameterAt(template, i);
    checkNode(arg, parameter?.kind === 'style' ? 'color' : parameter?.kind ?? 'any', reader);
    if (/^Rgb$/.test(node.name) && WHOLE_NUMBER.test(arg.name) && (Number(arg.name) < 0 || Number(arg.name) > 255)) {
      report(arg.start, arg.end, 'Red, green and blue go from 0 to 255.');
    }
  });
}

/** All of them at once: a problem at each of hundreds of numbers helps nobody. */
function checkPicture(node: CodeNode, reader: Reader): void {
  const odd = node.args.find((arg) => arg.open !== undefined || !WHOLE_NUMBER.test(arg.name));
  if (odd) reader.report(odd.start, odd.nameEnd, 'A picture takes plain whole numbers.');
  else {
    const problem = pictureProblem(node.args.map((arg) => Number(arg.name)));
    if (problem) reader.report(node.start, node.nameEnd, problem);
  }
}

const takes = (min: number, max: number) =>
  min === max ? values(min) : max === Infinity ? `${min} or more values` : min === 0 ? `up to ${values(max)}` : `${min} to ${max} values`;

/** The first value that doesn't belong where it stands, because a `>` before it is missing. */
function whereBracketIsMissing(root: CodeNode): { node: CodeNode; after: number } | undefined {
  for (const arg of root.args) {
    const inside = whereBracketIsMissing(arg);
    if (inside) return inside;
  }
  const template = templates.get(root.name);
  if (!template || root.open === undefined) return undefined;
  for (let i = least(template); i < root.args.length; i++) {
    const wanted = parameterAt(template, i)?.kind;
    const kind = kindOfName(root.args[i]!.name);
    const strange = !wanted || (wanted !== 'any' && kind && kind !== wanted && !(wanted === 'number' && kind === 'argument'));
    if (strange) return { node: root, after: i > 0 ? root.args[i - 1]!.end : root.open + 1 };
  }
  return undefined;
}

/** Check one style. Never throws, whatever the text. */
export function checkCode(code: string): CheckedCode {
  const only = (start: number, end: number, message: string): CheckedCode => ({ root: null, problems: [{ start, end, message }] });
  if (code.length > MAX_CODE_LENGTH) {
    return only(MAX_CODE_LENGTH, code.length, `This is longer than ${MAX_CODE_LENGTH.toLocaleString('en-US')} characters. Paste one style at a time.`);
  }
  if (/Preset\s+\w+\s*\[|^\s*#\s*(define|ifdef|include)|BladeConfig\s+\w+\s*\[/m.test(code)) {
    return only(0, code.length, 'This looks like a whole config file. Open Output, then config.h, and import it there.');
  }
  const macro = /\b(EASYBLADE|SIMPLE_BLADE|STANDARD_BLADE)\s*\(/.exec(code);
  if (macro) {
    return only(macro.index, macro.index + macro[1]!.length, `${macro[1]}(…) is an old shortcut KyberStation can’t read. Write EasyBlade<color, clash color> instead.`);
  }

  const reader = new Reader(code);
  strayCharacters(code, reader);
  const stray = reader.problems.length;
  if (reader.peek().type === 'EOF') {
    return reader.problems.length > 0 ? { root: null, problems: reader.problems } : only(0, code.length, 'There is no code yet.');
  }
  const first = reader.peek();
  if (first.type !== 'TEMPLATE_NAME') {
    reader.report(first.position, first.end, 'A style starts with a name, such as StylePtr or Layers.');
    return { root: null, problems: inOrder(reader.problems) };
  }

  let root: CodeNode;
  try {
    root = reader.value(0);
  } catch (error) {
    if (!(error instanceof TooDeep)) throw error;
    return only(error.position, error.position + 1, `This is nested more than ${MAX_DEPTH} deep.`);
  }

  if (reader.unclosed.length > 0) {
    const missing = whereBracketIsMissing(root);
    const node = missing?.node ?? reader.unclosed[0]!;
    const count = reader.unclosed.length;
    const more = count > 1 ? ` ${count} brackets are still open at the end.` : '';
    if (missing) reader.report(node.start, missing.after, `${node.name} should end here: a > is missing after this.${more}`);
    else reader.report(node.start, node.open! + 1, `The < after ${node.name} is never closed.${more}`);
    // What follows from the missing bracket isn't a mistake of its own.
    return { root, problems: inOrder(reader.problems.filter((p) => p.end <= node.start || p.message.startsWith('The <') || p.message.includes('should end here'))) };
  }

  // `StylePtr<…>()`, then perhaps the comma it was copied with.
  const style = kindOfName(root.name) === 'style';
  if (reader.peek().type === 'OPEN_PAREN') {
    const paren = reader.take();
    const closed = reader.peek().type === 'CLOSE_PAREN';
    if (closed) root.end = reader.take().end;
    if (!closed) reader.report(paren.position, paren.end, 'This ( needs a ) right after it.');
    else if (!style && kindOfName(root.name)) reader.report(paren.position, root.end, `Only StylePtr<…> has () after it, not ${root.name}.`);
  }
  if (reader.peek().type === 'COMMA') reader.take();
  if (reader.peek().type !== 'EOF') {
    const { position, end, type } = reader.peek();
    reader.report(position, end, type === 'CLOSE_ANGLE' ? 'This > closes nothing. Take it out.' : 'The style ends before this. Keep one style, and take out the rest.');
  }

  // A wrong character or a missing comma makes the values around it look wrong too.
  if (reader.problems.length > 0) return { root, problems: inOrder(stray > 0 ? reader.problems.slice(0, stray) : reader.problems) };

  const kind = kindOfName(root.name);
  const template = templates.get(root.name);
  if (kind === 'style' && template) checkArguments(root, template, reader);
  else {
    checkNode(root, 'any', reader);
    if (kind && kind !== 'color') reader.report(root.start, root.nameEnd, `A style has to be a color. ${root.name} is ${A_KIND[kind]}.`);
  }
  return { root, problems: inOrder(reader.problems) };
}

const inOrder = (problems: CodeProblem[]) => problems.sort((a, b) => a.start - b.start || a.end - b.end).slice(0, MAX_PROBLEMS);

/**
 * Forms that compile but can miss their effect on a saber: `EffectPosition<EFFECT_BLAST>`
 * makes a new detector every frame, which compares with memory it never set
 * (ProffieOS 7.12, blades/blade_base.h). `WavLen` for lighting up and turning
 * off is left out: soundMatch.ts says why that one works.
 */
export function unreliableForms(root: CodeNode | null): string[] {
  if (!root) return [];
  const found = new Set<string>();
  const look = (node: CodeNode) => {
    const effect = node.args[0]?.name ?? '';
    if (/^(TimeSinceEffect|EffectPosition|WavNum|WavLen)$/.test(node.name) && /^EFFECT_(?!NONE$)/.test(effect)
      && !(node.name === 'WavLen' && /^EFFECT_(IGNITION|RETRACTION)$/.test(effect))) found.add(`${node.name}<${effect}>`);
    node.args.forEach(look);
  };
  look(root);
  return [...found];
}

/** The code as config.h needs it: wrapped in StylePtr<…>(), without a trailing comma. */
export function finishedCode(code: string, root: CodeNode): string {
  const before = code.slice(0, root.start);
  const body = code.slice(root.start, root.end);
  if (kindOfName(root.name) !== 'style') return `${before}StylePtr<${body}>()`;
  return `${before}${/\)\s*$/.test(body) ? body : `${body}()`}`;
}

/** The names around a spot in the code, from the outside in. */
export function nodesAt(root: CodeNode | null, position: number): CodeNode[] {
  const path: CodeNode[] = [];
  let node = root ?? undefined;
  while (node && position >= node.start && position <= node.end) {
    path.push(node);
    node = node.args.find((arg) => position >= arg.start && position <= arg.end);
  }
  return path;
}

/** The template around a spot, and which of its values that spot is in. */
export function placeAt(code: string, position: number): { name: string; index: number } | null {
  const stack: Array<{ name: string; index: number }> = [];
  let name = '';
  for (const token of tokenize(code.slice(Math.max(0, position - MAX_CODE_LENGTH), position))) {
    if (token.type === 'TEMPLATE_NAME') name = token.value;
    else if (token.type === 'OPEN_ANGLE') stack.push({ name, index: 0 });
    else if (token.type === 'CLOSE_ANGLE') stack.pop();
    else if (token.type === 'COMMA') stack[stack.length - 1] && stack[stack.length - 1]!.index++;
  }
  return stack[stack.length - 1] ?? null;
}
