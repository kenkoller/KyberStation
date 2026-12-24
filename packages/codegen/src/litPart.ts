// ─── A shorter blade in a full-length tube ───
//
// `config.litPart` (0.2 to 1) is how much of the blade a design uses. The
// whole style is squeezed into that part: `Remap` reads each LED's color from
// further along the blade, and `LinearSectionF` leaves the rest dark. Nothing
// inside the style has to know, so every effect lands inside the part and an
// ignition still takes the time it was given.
//
// `LinearSectionF` passes on the result of its size, and `Int<32768>` says
// "all of it", so the blade's power still goes off when the style is black.

import type { StyleNode } from './types.js';

export const SHORTEST_LIT_PART = 0.2;
const FULL = 32768;

/** How much of the blade a design uses; 1 when it uses all of it. */
export function litPartOf(config: { litPart?: unknown }): number {
  const part = config.litPart;
  if (typeof part !== 'number' || !Number.isFinite(part) || part >= 0.995) return 1;
  return Math.max(SHORTEST_LIT_PART, part);
}

const node = (type: StyleNode['type'], name: string, ...args: StyleNode[]): StyleNode => ({ type, name, args });
const int = (value: number) => node('function', 'Int', node('integer', String(Math.round(value))));

const stretch = (part: number) => Math.round(FULL / part);
const middle = (part: number) => Math.round(part * FULL) - FULL / 2;

/** `style` (what goes into StylePtr) on the first `part` of the blade. */
export function shortenStyle(style: StyleNode, part: number): StyleNode {
  if (part >= 1) return style;
  return node('template', 'Layers',
    node('raw', 'Black'),
    node('template', 'AlphaL',
      node('template', 'Remap', node('function', 'Scale', node('function', 'RampF'), int(0), int(stretch(part))), style),
      node('function', 'LinearSectionF', int(middle(part)), int(FULL))));
}

const isInt = (n: StyleNode | undefined): number | null => {
  if (n?.name !== 'Int' || n.args.length !== 1) return null;
  const value = Number(n.args[0]!.name);
  return Number.isFinite(value) ? value : null;
};

/** The other way round: a style that `shortenStyle` made, or null. */
export function readShortened(ast: StyleNode): { style: StyleNode; part: number } | null {
  const inside = ast.name === 'StylePtr' ? ast.args[0] : ast;
  const [black, alpha, more] = inside?.args ?? [];
  if (inside?.name !== 'Layers' || black?.name !== 'Black' || alpha?.name !== 'AlphaL' || more) return null;
  const [remap, section] = alpha.args;
  if (remap?.name !== 'Remap' || remap.args.length !== 2 || section?.name !== 'LinearSectionF') return null;
  const [scale, style] = remap.args;
  const to = isInt(scale?.args[2]);
  if (scale?.name !== 'Scale' || scale.args[0]?.name !== 'RampF' || isInt(scale.args[1]) !== 0 || !to || to <= FULL) return null;
  const part = Math.round((FULL / to) * 1000) / 1000;
  if (isInt(section.args[0]) === null || Math.abs(isInt(section.args[0])! - middle(part)) > 40 || isInt(section.args[1]) !== FULL) return null;
  return { style: ast.name === 'StylePtr' ? { ...ast, args: [style!] } : style!, part };
}

/** Where `StylePtr<` … `>()` begins and ends in code, comments skipped. */
function styleArgument(code: string): { from: number; to: number } | null {
  const plain = code.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (comment) => ' '.repeat(comment.length));
  const start = /^\s*StylePtr\s*</.exec(plain);
  if (!start) return null;
  let depth = 1;
  for (let i = start[0].length; i < plain.length; i++) {
    if (plain[i] === '<') depth++;
    else if (plain[i] === '>' && --depth === 0) {
      return /^\s*\(\s*\)[\s,;]*$/.test(plain.slice(i + 1)) ? { from: start[0].length, to: i } : null;
    }
  }
  return null;
}

/**
 * Write something around the style of a `StylePtr<…>()`. Null when the code is
 * anything else. The line break ends a comment on the last line of the style.
 */
export function insideStylePtr(code: string, before: string, after: string): string | null {
  const at = styleArgument(code);
  if (!at) return null;
  const style = code.slice(at.from, at.to);
  return `${code.slice(0, at.from)}${before}${style}${style.includes('//') ? '\n' : ''}${after}${code.slice(at.to)}`;
}

const spaced = (code: string) => new RegExp(code.replace(/[<>,()]/g, (c) => `\\s*\\${c}\\s*`));
const HEAD = spaced('^\\s*StylePtr<Layers<Black,AlphaL<Remap<Scale<RampF,Int<0>,Int<\\d+>>,');
const TAIL = spaced('>,LinearSectionF<Int<-?\\d+>,Int<32768>>>>>()[,;\\s]*$');

/** Undo `shortenCode`: the style as it was, and how much of the blade it used. Null for any other code. */
export function splitShortened(code: string): { code: string; part: number } | null {
  const head = HEAD.exec(code);
  const tail = TAIL.exec(code);
  if (!head || !tail || tail.index < head[0].length) return null;
  const whole = `StylePtr<${code.slice(head[0].length, tail.index)}>()`;
  const to = Number(/(\d+)\D*$/.exec(head[0])![1]);
  const part = Math.round((FULL / to) * 1000) / 1000;
  return part < 1 && styleArgument(whole) ? { code: whole, part } : null;
}

/** `shortenStyle` for a style that only exists as code; null when it can't be done. */
export function shortenCode(code: string, part: number): string | null {
  if (part >= 1) return code;
  return insideStylePtr(code, `Layers<Black,AlphaL<Remap<Scale<RampF,Int<0>,Int<${stretch(part)}>>,`,
    `>,LinearSectionF<Int<${middle(part)}>,Int<${FULL}>>>>`);
}
