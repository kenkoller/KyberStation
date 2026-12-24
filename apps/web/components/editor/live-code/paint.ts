import { PROFFIE_COLORS, kindOfName, tokenize, type CodeNode, type CodeProblem } from '@kyberstation/codegen';
import { toCss } from '@/lib/ledColor';

/** A run of characters that look the same. */
export interface Run {
  text: string;
  className: string;
  /** Underline in the color the code names. */
  color?: string;
}

const CLASS: Partial<Record<string, string>> = {
  number: 'code-number',
  color: 'code-color',
  function: 'code-function',
  transition: 'code-transition',
  style: 'code-frame',
  fire: 'code-function',
  effect: 'code-event',
  lockup: 'code-event',
  argument: 'code-number',
};

/** The matching bracket pair at the cursor, if it stands next to one. */
export function bracketsAt(root: CodeNode | null, cursor: number): number[] {
  const near = (at: number | undefined) => at !== undefined && (at === cursor || at + 1 === cursor);
  let found: number[] = [];
  const visit = (node: CodeNode) => {
    if (near(node.open) || near(node.close)) {
      const pair = [node.open, node.close].filter((at): at is number => at !== undefined);
      if (found.length === 0 || pair.some((at) => at + 1 === cursor)) found = pair;
    }
    if (cursor >= node.start && cursor <= node.end) node.args.forEach(visit);
  };
  if (root) visit(root);
  return found;
}

/** A color that is written out: `Rgb<255,0,0>` or `Red`. */
export interface WrittenColor {
  start: number;
  end: number;
  rgb: [number, number, number];
}

export function writtenColors(root: CodeNode | null): WrittenColor[] {
  const found: WrittenColor[] = [];
  const visit = (node: CodeNode) => {
    const named = Object.hasOwn(PROFFIE_COLORS, node.name) ? PROFFIE_COLORS[node.name] : undefined;
    const parts = node.args.map((arg) => Number(arg.name));
    if (named) found.push({ start: node.start, end: node.end, rgb: [named[0], named[1], named[2]] });
    else if (node.name === 'Rgb' && node.close !== undefined && parts.length === 3 && parts.every((v) => v >= 0 && v <= 255)) {
      found.push({ start: node.start, end: node.end, rgb: [parts[0]!, parts[1]!, parts[2]!] });
    }
    node.args.forEach(visit);
  };
  if (root) visit(root);
  return found;
}

/** The code as lines of colored runs. */
export function paint(code: string, problems: readonly CodeProblem[], brackets: readonly number[], colors: readonly WrittenColor[]): Run[][] {
  const colorAt = new Map(colors.map(({ start, rgb: [r, g, b] }) => [start, toCss({ r, g, b })]));
  const cuts = new Set<number>([...problems.flatMap((p) => [p.start, p.end]), ...brackets.flatMap((at) => [at, at + 1])]);
  const sorted = [...cuts].sort((a, b) => a - b);
  const lines: Run[][] = [[]];

  const add = (start: number, end: number, className: string, color?: string) => {
    if (end <= start) return;
    const wrong = problems.some((p) => start < p.end && end > p.start);
    const match = brackets.includes(start) && end === start + 1;
    const full = `${className}${wrong ? ' code-wrong' : ''}${match ? ' code-match' : ''}`;
    code.slice(start, end).split('\n').forEach((text, i) => {
      if (i > 0) lines.push([]);
      if (text) lines[lines.length - 1]!.push({ text, className: full, ...(color && { color }) });
    });
  };
  let next = 0;
  const cut = (start: number, end: number, className: string, color?: string) => {
    let from = start;
    while (next < sorted.length && sorted[next]! <= from) next++;
    for (let i = next; i < sorted.length && sorted[i]! < end; i++) {
      add(from, sorted[i]!, className, color);
      from = sorted[i]!;
    }
    add(from, end, className, color);
  };

  let at = 0;
  for (const token of tokenize(code)) {
    if (token.type === 'EOF') break;
    // Characters the lexer skipped.
    cut(at, token.position, '');
    const end = token.position + token.value.length;
    const className =
      token.type === 'COMMENT' ? 'code-comment'
      : token.type === 'INTEGER' ? 'code-number'
      : token.type === 'TEMPLATE_NAME' ? CLASS[kindOfName(token.value) ?? ''] ?? ''
      : '';
    cut(token.position, end, className, colorAt.get(token.position));
    at = end;
  }
  cut(at, code.length, '');
  return lines;
}
