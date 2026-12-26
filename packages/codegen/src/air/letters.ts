// ─── Letters for words in the air ────────────────────────────────────
//
// Drawn from strokes, so they fit any width, look the same in every browser
// and need no font file. A letter is 14 units high; x goes to the right and y
// up from the foot of the letter. Paths are M, L and C as in SVG, plus
// `E cx cy rx ry` for an ellipse and `.` after M for a dot.

const HEIGHT = 14;
const GAP = 5;

interface Glyph {
  width: number;
  path: string;
}

const g = (width: number, path: string): Glyph => ({ width, path });

const GLYPHS: Readonly<Record<string, Glyph>> = {
  ' ': g(4, ''),
  A: g(11, 'M0 0 L5.5 14 L11 0 M2 4.6 L9 4.6'),
  B: g(9.5, 'M0 0 L0 14 L5 14 C9.6 14 9.6 7.4 5 7.4 L0 7.4 M5 7.4 C11 7.4 11 0 5 0 L0 0'),
  C: g(10, 'M10 11 C8 15.4 0 15.6 0 7 C0 -1.6 8 -1.4 10 3'),
  D: g(10, 'M0 0 L0 14 L3.6 14 C12 14 12 0 3.6 0 L0 0'),
  E: g(8.5, 'M8.5 14 L0 14 L0 0 L8.5 0 M0 7.2 L7.2 7.2'),
  F: g(8.5, 'M8.5 14 L0 14 L0 0 M0 7.2 L7.2 7.2'),
  G: g(10.4, 'M10 11 C8 15.4 0 15.6 0 7 C0 -1.8 10.4 -1.8 10.4 4.4 L10.4 6.8 L6.2 6.8'),
  H: g(10, 'M0 0 L0 14 M10 0 L10 14 M0 7 L10 7'),
  I: g(0, 'M0 0 L0 14'),
  J: g(7.5, 'M7.5 14 L7.5 4.4 C7.5 -1.4 0 -1.4 0 4'),
  K: g(9.6, 'M0 0 L0 14 M9.2 14 L0 5.6 M3.4 8.7 L9.6 0'),
  L: g(8, 'M0 14 L0 0 L8 0'),
  M: g(12, 'M0 0 L0 14 L6 5 L12 14 L12 0'),
  N: g(10, 'M0 0 L0 14 L10 0 L10 14'),
  O: g(11, 'E5.5 7 5.5 7'),
  P: g(9.4, 'M0 0 L0 14 L5 14 C10.8 14 10.8 6.2 5 6.2 L0 6.2'),
  Q: g(11, 'E5.5 7 5.5 7 M6.6 4.2 L10.8 0'),
  R: g(9.6, 'M0 0 L0 14 L5 14 C10.8 14 10.8 6.2 5 6.2 L0 6.2 M4.8 6.2 L9.6 0'),
  S: g(9.4, 'M9 11.6 C8 15 0.3 15.2 0.3 10.6 C0.3 6.4 9.4 8 9.4 3.6 C9.4 -1.2 0.8 -1.2 0 2.8'),
  T: g(10, 'M0 14 L10 14 M5 14 L5 0'),
  U: g(10, 'M0 14 L0 5 C0 -1.7 10 -1.7 10 5 L10 14'),
  V: g(10.6, 'M0 14 L5.3 0 L10.6 14'),
  W: g(14.4, 'M0 14 L3.6 0 L7.2 11 L10.8 0 L14.4 14'),
  X: g(10, 'M0 0 L10 14 M0 14 L10 0'),
  Y: g(10.4, 'M0 14 L5.2 6.8 L10.4 14 M5.2 6.8 L5.2 0'),
  Z: g(9.6, 'M0 14 L9.6 14 L0 0 L9.6 0'),
  0: g(9.6, 'E4.8 7 4.8 7'),
  1: g(4, 'M0 10.8 L4 14 L4 0'),
  2: g(9.2, 'M0.3 10.4 C0.6 15.2 9 15.2 9 10.3 C9 6.8 0 4.2 0 0 L9.2 0'),
  3: g(9.2, 'M0.4 11.8 C2 15.2 8.6 14.8 8.6 10.8 C8.6 7.6 5.4 7.4 3.4 7.4 M3.4 7.4 C6.6 7.4 9.2 6.8 9.2 3.6 C9.2 -1.2 0.8 -1.2 0 2.6'),
  4: g(9.8, 'M7.4 0 L7.4 14 L0 4.2 L9.8 4.2'),
  5: g(9.2, 'M8.4 14 L1 14 L0.5 7.6 C3 9.8 9.2 9.4 9.2 4.4 C9.2 -1.4 1.2 -1.2 0 2.4'),
  6: g(9.4, 'E4.7 4.5 4.7 4.5 M0.1 5.2 C0.4 10 3.2 13.6 7.8 14'),
  7: g(9.2, 'M0 14 L9.2 14 L3.2 0'),
  8: g(9.6, 'E4.8 10.6 4 3.4 E4.8 3.6 4.8 3.6'),
  9: g(9.4, 'E4.7 9.5 4.7 4.5 M9.3 8.8 C9 4 6.2 0.4 1.6 0'),
  '.': g(0, 'M0 0 .'),
  ',': g(1, 'M1 1.4 L0 -0.6'),
  ':': g(0, 'M0 2.6 . M0 10 .'),
  ';': g(1, 'M1 10 . M1 2.4 L0 0'),
  '!': g(0, 'M0 14 L0 4.8 M0 0 .'),
  '?': g(8.6, 'M0 10.6 C0.4 15.2 8.6 15.2 8.6 10.5 C8.6 7.4 4.2 7.6 4.2 4.6 M4.2 0 .'),
  "'": g(0, 'M0 14 L0 11'),
  '"': g(3.4, 'M0 14 L0 11 M3.4 14 L3.4 11'),
  '-': g(5.4, 'M0 6.8 L5.4 6.8'),
  _: g(8, 'M0 0 L8 0'),
  '+': g(8, 'M0 7 L8 7 M4 3 L4 11'),
  '=': g(8, 'M0 4.8 L8 4.8 M0 9.2 L8 9.2'),
  '/': g(7, 'M0 0 L7 14'),
  '(': g(3, 'M3 14 C-1 10 -1 4 3 0'),
  ')': g(3, 'M0 14 C4 10 4 4 0 0'),
  '<': g(7, 'M7 11.6 L0 7 L7 2.4'),
  '>': g(7, 'M0 11.6 L7 7 L0 2.4'),
  '*': g(7, 'M3.5 14 L3.5 7 M0.4 12.4 L6.6 8.6 M6.6 12.4 L0.4 8.6'),
  '#': g(9.6, 'M2 0 L3.6 14 M6 0 L7.6 14 M0 4.6 L9 4.6 M0.6 9.4 L9.6 9.4'),
  '%': g(11, 'M1 0 L10 14 E2.2 11.4 2.2 2.6 E8.8 2.6 2.2 2.6'),
  '&': g(10.6, 'M10.4 0 L2.6 9 C-0.4 14.8 8 15.8 7.4 11 C6.8 7.8 0 7.6 0 3.6 C0 -1.6 9 -1.6 10.4 5.6'),
  '♥': g(13, 'M6.5 0.6 C-4.4 7.6 0.4 17.6 6.5 11 C12.6 17.6 17.4 7.6 6.5 0.6 M6.5 3.4 C1 7.4 2.4 13 6.5 8 C10.6 13 12 7.4 6.5 3.4 M6.5 5 L6.5 8 M4 9.4 L9 9.4'),
  '★': g(13.4, 'M6.7 14 L8.4 8.8 L13.4 8.8 L9.4 5.6 L10.8 0.4 L6.7 3.6 L2.6 0.4 L4 5.6 L0 8.8 L5 8.8 L6.7 14 M6.7 11 L6.7 5 M3.4 7.6 L10 7.6 M5 3.6 L6.7 7 L8.4 3.6'),
};

/** Marks above a letter, by their Unicode character. The letter gets shorter to make room. */
const MARKS: Readonly<Record<string, (middle: number) => string>> = {
  '\u0308': (x) => `M${x - 2.4} 13.4 . M${x + 2.4} 13.4 .`,
  '\u0301': (x) => `M${x - 0.8} 12.6 L${x + 1.8} 14.4`,
  '\u0300': (x) => `M${x + 0.8} 12.6 L${x - 1.8} 14.4`,
  '\u0302': (x) => `M${x - 2.4} 12.6 L${x} 14.4 L${x + 2.4} 12.6`,
  '\u030c': (x) => `M${x - 2.4} 14.4 L${x} 12.6 L${x + 2.4} 14.4`,
  '\u0303': (x) => `M${x - 2.8} 12.8 C${x - 1} 15.4 ${x + 1} 11.4 ${x + 2.8} 14`,
  '\u030a': (x) => `E${x} 13.2 1.3 1.3`,
};
const UNDER_A_MARK = 0.7;

const SAME: Readonly<Record<string, string>> = { '’': "'", '‘': "'", '“': '"', '”': '"', '–': '-', '—': '-', '…': '...', '❤': '♥', '☆': '★', '\ufe0f': '' };

/** The text as it is written: capitals, and plain quotes and dashes. */
export const inCapitals = (text: string): string =>
  Array.from(text.toUpperCase().normalize('NFC'), (c) => SAME[c] ?? c).join('').replace(/\s+/g, ' ').trim();

/** The characters we have no strokes for. */
export function missingLetters(text: string): string[] {
  return Array.from(new Set(Array.from(inCapitals(text)))).filter((c) => glyph(c) === null);
}

type Point = readonly [number, number];
interface Shape {
  width: number;
  lines: Point[][];
}

function glyph(char: string): { base: Glyph; marks: string[] } | null {
  const plain = Object.hasOwn(GLYPHS, char) ? GLYPHS[char] : undefined;
  if (plain) return { base: plain, marks: [] };
  const [letter, ...marks] = Array.from(char.normalize('NFD'));
  const base = letter !== undefined && Object.hasOwn(GLYPHS, letter) ? GLYPHS[letter] : undefined;
  return base && marks.length > 0 && marks.every((m) => Object.hasOwn(MARKS, m)) ? { base, marks } : null;
}

/** A path as lines of points; curves become short straight pieces. */
function trace(path: string): Point[][] {
  const lines: Point[][] = [];
  const tokens = path.match(/[MLCE.]|-?\d+(?:\.\d+)?/g) ?? [];
  let i = 0;
  let line: Point[] = [];
  const number = () => Number(tokens[i++]);
  const point = (): Point => [number(), number()];
  while (i < tokens.length) {
    const command = tokens[i++];
    if (command === 'M') lines.push((line = [point()]));
    else if (command === 'L') line.push(point());
    else if (command === '.') line.push(line[0]!);
    else if (command === 'C') {
      const [a, b, c, d] = [line[line.length - 1]!, point(), point(), point()];
      for (let s = 1; s <= 12; s++) {
        const k = s / 12;
        const at = (axis: 0 | 1) =>
          (1 - k) ** 3 * a[axis] + 3 * (1 - k) ** 2 * k * b[axis] + 3 * (1 - k) * k ** 2 * c[axis] + k ** 3 * d[axis];
        line.push([at(0), at(1)]);
      }
    } else if (command === 'E') {
      const [cx, cy, rx, ry] = [number(), number(), number(), number()];
      lines.push(Array.from({ length: 33 }, (_, s): Point =>
        [cx + rx * Math.sin((s / 16) * Math.PI), cy + ry * Math.cos((s / 16) * Math.PI)]));
    }
  }
  return lines;
}

const shapes = new Map<string, Shape>();

function shapeOf(char: string): Shape | null {
  const known = shapes.get(char);
  if (known) return known;
  const found = glyph(char);
  if (!found) return null;
  const { base, marks } = found;
  const lines = trace(base.path).map((line) =>
    (marks.length === 0 ? line : line.map(([x, y]): Point => [x, y * UNDER_A_MARK])));
  const shape = { width: base.width, lines: [...lines, ...marks.flatMap((m) => trace(MARKS[m]!(base.width / 2)))] };
  shapes.set(char, shape);
  return shape;
}

/** Stroke width of the two looks, in units. */
export const LETTER_LOOKS = { bold: 3, thin: 1.5 } as const;
export type LetterLook = keyof typeof LETTER_LOOKS;

function layOut(text: string): { width: number; letters: Array<{ x: number; shape: Shape }> } {
  let x = 0;
  const letters = Array.from(inCapitals(text)).flatMap((char) => {
    const shape = shapeOf(char);
    if (!shape) return [];
    const placed = { x, shape };
    x += shape.width + GAP;
    return [placed];
  });
  return { width: Math.max(0, x - GAP), letters };
}

/** How wide a text is, in heights of its letters. */
export function textWidth(text: string, look: LetterLook): number {
  const pen = LETTER_LOOKS[look];
  return (layOut(text).width + pen) / (HEIGHT + pen);
}

/** Finer than the dots, so slanted lines stay even. */
const FINE = 4;

/**
 * The text as dots, column by column, each from the foot of the letters up.
 * `stretch` is how much wider than normal the letters come out in the air, so
 * that lines keep the same thickness whichever way they run.
 */
export function drawText(text: string, look: LetterLook, columns: number, rows: number, stretch: number): Uint8Array {
  const pen = LETTER_LOOKS[look];
  const { width, letters } = layOut(text);
  const wide = columns * FINE;
  const high = rows * FINE;
  const perX = wide / (width + pen);
  const perY = high / (HEIGHT + pen);
  // Narrow letters need a narrow pen, or they fill up.
  const squeezed = Math.min(1, Math.max(0.3, stretch));
  const penY = (pen / 2) * perY * Math.min(1, 0.55 + 0.45 * squeezed);
  const penX = Math.min(((pen / 2) * perX) / Math.max(0.3, stretch) * Math.min(1, 0.35 + 0.65 * squeezed), (pen / 2) * perX);
  const fine = new Uint8Array(wide * high);

  const stroke = (x0: number, y0: number, x1: number, y1: number) => {
    // In a space where the pen is a circle one wide.
    const [ax, ay, bx, by] = [x0 / penX, y0 / penY, x1 / penX, y1 / penY];
    const [dx, dy] = [bx - ax, by - ay];
    const long = dx * dx + dy * dy;
    for (let c = Math.max(0, Math.floor(Math.min(x0, x1) - penX)); c <= Math.min(wide - 1, Math.ceil(Math.max(x0, x1) + penX)); c++) {
      for (let r = Math.max(0, Math.floor(Math.min(y0, y1) - penY)); r <= Math.min(high - 1, Math.ceil(Math.max(y0, y1) + penY)); r++) {
        const [px, py] = [(c + 0.5) / penX - ax, (r + 0.5) / penY - ay];
        const k = long === 0 ? 0 : Math.max(0, Math.min(1, (px * dx + py * dy) / long));
        if ((px - k * dx) ** 2 + (py - k * dy) ** 2 <= 1) fine[c * high + r] = 1;
      }
    }
  };
  for (const { x, shape } of letters) {
    for (const line of shape.lines) {
      const at = line.map(([lx, ly]) => [(x + lx + pen / 2) * perX, (ly + pen / 2) * perY] as const);
      for (let i = 1; i < at.length; i++) stroke(at[i - 1]![0], at[i - 1]![1], at[i]![0], at[i]![1]);
    }
  }

  const dots = new Uint8Array(columns * rows);
  for (let c = 0; c < columns; c++) {
    for (let r = 0; r < rows; r++) {
      let lit = 0;
      for (let i = 0; i < FINE; i++) for (let j = 0; j < FINE; j++) lit += fine[(c * FINE + i) * high + r * FINE + j]!;
      dots[c * rows + r] = lit * 2 >= FINE * FINE ? 1 : 0;
    }
  }
  return dots;
}
