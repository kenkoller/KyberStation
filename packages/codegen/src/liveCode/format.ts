// ─── Laying out style code ───
//
// Works on the text's own pieces, so comments and unfinished code survive.

import { inRows } from '../air/block.js';
import { tokenize } from '../parser/Lexer.js';

const WIDTH = 72;
/** Deeper than this the indentation alone would fill the page. */
const MAX_DEPTH = 100;

type Item = { text: string; comment?: 'line' | 'block' };

/** The dots of a picture as one piece, in rows: hundreds of numbers with a line each would bury the rest. */
function withPictures(items: Item[]): Item[] {
  const out: Item[] = [];
  for (let i = 0; i < items.length; i++) {
    const end = items[i]!.text === 'AirPicture' && items[i + 1]?.text === '<'
      ? items.findIndex((item, at) => at > i + 1 && !/^(\d+|,)$/.test(item.text)) : -1;
    if (end < 0 || items[end]!.text !== '>') {
      out.push(items[i]!);
      continue;
    }
    const numbers = items.slice(i + 2, end).filter((item) => item.text !== ',').map((item) => item.text);
    out.push({ text: `AirPicture<${numbers.slice(0, 3).join(', ')},\n${inRows(numbers.slice(3), '  ')}>` });
    i = end;
  }
  return out;
}

/** Break the code into indented lines, one value per line where it gets long. */
export function formatCode(code: string): string {
  const items: Item[] = withPictures(tokenize(code)
    .filter((t) => t.type !== 'WHITESPACE' && t.type !== 'EOF')
    .map((t) => ({ text: t.value.trimEnd(), ...(t.type === 'COMMENT' && { comment: t.value.startsWith('//') ? 'line' as const : 'block' as const }) })));

  // Where each `<` closes, and how long the part between is on one line.
  const closes = new Map<number, number>();
  const open: number[] = [];
  items.forEach((item, i) => {
    if (item.text === '<') open.push(i);
    else if (item.text === '>' && open.length > 0) closes.set(open.pop()!, i);
  });
  let deep = 0;
  for (const { text } of items) {
    if (text === '<' && ++deep > MAX_DEPTH) return code;
    if (text === '>') deep--;
  }
  const lengths = [0];
  const lineComments = [0];
  items.forEach((item, i) => {
    lengths.push(lengths[i]! + item.text.length);
    lineComments.push(lineComments[i]! + (item.comment ? 1 : 0));
  });
  const nested = (from: number, to: number) => {
    for (let i = from + 1; i < to; i++) if (items[i]!.text === '<') return true;
    return false;
  };
  const fits = (at: number, depth: number) => {
    const close = closes.get(at);
    if (close === undefined || lineComments[close]! > lineComments[at]!) return false;
    const length = lengths[close + 1]! - lengths[at]!;
    return length + depth * 2 <= WIDTH && (length <= 60 || !nested(at, close));
  };

  let out = '';
  let depth = 0;
  let flatUntil = -1;
  const broken: boolean[] = [];
  const line = () => { out = `${out.trimEnd()}\n${'  '.repeat(depth)}`; };
  items.forEach((item, i) => {
    const flat = i <= flatUntil;
    if (item.comment) {
      if (out && !/\s$/.test(out)) out += ' ';
      out += item.text;
      if (item.comment === 'line' || !flat) line();
    } else if (item.text === '<') {
      out += '<';
      if (flat) return;
      if (items[i + 1]?.text === '>' || fits(i, depth)) { flatUntil = closes.get(i) ?? i; return; }
      broken.push(true);
      depth++;
      line();
    } else if (item.text === '>') {
      if (!flat && broken.pop()) { depth--; line(); }
      out += '>';
    } else if (item.text === ',') {
      // The comma stays on the line of its value, before any comment.
      out = out.trimEnd() + ',';
      if (flat) out += ' ';
      else if (items[i + 1] && !items[i + 1]!.comment) line();
      else out += ' ';
    } else {
      out += item.text.replace(/\n/g, `\n${'  '.repeat(depth)}`);
    }
  });
  return out.replace(/[ \t]+$/gm, '').trimEnd() + '\n';
}
