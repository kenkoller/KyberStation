// ─── A picture as the saber keeps it ─────────────────────────────────
//
// Dots column by column from left to right, each from the hilt to the tip, as
// the `AirPicture` template in saberCode.ts reads them. A dot is 0 for nothing
// or the number of a color. Without colors it is one bit: there or not there.
//
// Colors are LED numbers, like everywhere in a design.

import type { RGB } from '../ASTBuilder.js';

export interface AirPicture {
  columns: number;
  rows: number;
  /** Up to 15. None: only the shape, lit in the color of the words. */
  colors: RGB[];
  /** The packed dots, four bytes a number, as base64. */
  dots: string;
}

export const MAX_COLORS = 15;
/** Finer than this is lost: at a normal swing the blade moves about a degree per frame. */
export const MAX_COLUMNS = 200;
export const MAX_ROWS = 64;

/**
 * From where the hands turn to the start of the blade, in blade lengths. It
 * decides how wide a degree of the swing is in the photo.
 */
export const HANDS_TO_BLADE = 0.25;

const COLUMNS_PER_DEGREE = 1.25;
/** How many columns a word or picture gets when it is this wide. */
export const airColumns = (degrees: number): number => Math.max(16, Math.min(MAX_COLUMNS, Math.round(degrees * COLUMNS_PER_DEGREE)));

const bitsFor = (colors: number): number => (colors === 0 ? 1 : colors < 4 ? 2 : 4);
const wordsFor = (columns: number, rows: number, colors: number): number => Math.ceil((columns * rows * bitsFor(colors)) / 32);

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function toBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i]! << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += BASE64[n >> 18]! + BASE64[(n >> 12) & 63]!
      + (i + 1 < bytes.length ? BASE64[(n >> 6) & 63]! : '=') + (i + 2 < bytes.length ? BASE64[n & 63]! : '=');
  }
  return out;
}

function fromBase64(text: string): Uint8Array {
  const digits = Array.from(text.replace(/=+$/, ''), (c) => BASE64.indexOf(c));
  const out = new Uint8Array(Math.floor((digits.length * 3) / 4));
  for (let i = 0, o = 0; i < digits.length; i += 4) {
    const [a, b, c, d] = [0, 1, 2, 3].map((k) => Math.max(0, digits[i + k] ?? 0)) as [number, number, number, number];
    const n = (a << 18) | (b << 12) | (c << 6) | d;
    for (const shift of [16, 8, 0]) if (o < out.length) out[o++] = (n >> shift) & 255;
  }
  return out;
}

/** `dots[column * rows + row]` holds 0 or the number of a color. */
export function packPicture(dots: ArrayLike<number>, columns: number, rows: number, colors: RGB[] = []): AirPicture {
  const bits = bitsFor(colors.length);
  const bytes = new Uint8Array(wordsFor(columns, rows, colors.length) * 4);
  for (let i = 0; i < columns * rows; i++) bytes[(i * bits) >> 3]! |= (dots[i] ?? 0) << ((i * bits) & 7);
  return { columns, rows, colors, dots: toBase64(bytes) };
}

export function unpackPicture(picture: AirPicture): Uint8Array {
  const { columns, rows } = picture;
  const bits = bitsFor(picture.colors.length);
  const bytes = fromBase64(picture.dots);
  return Uint8Array.from({ length: columns * rows }, (_, i) =>
    (((bytes[(i * bits) >> 3] ?? 0) >> ((i * bits) & 7)) & ((1 << bits) - 1)));
}

/** The numbers `AirPicture` takes after its size: the colors, then the dots. */
export function pictureNumbers(picture: AirPicture): number[] {
  const bytes = fromBase64(picture.dots);
  const words = Array.from({ length: wordsFor(picture.columns, picture.rows, picture.colors.length) }, (_, i) =>
    [0, 1, 2, 3].reduce((sum, k) => sum + (bytes[i * 4 + k] ?? 0) * 2 ** (8 * k), 0));
  return [...picture.colors.map((c) => c.r * 65536 + c.g * 256 + c.b), ...words];
}

/** The other way: everything an `AirPicture` was given, its size included. */
export function pictureFromNumbers(numbers: number[]): AirPicture {
  const [columns = 1, rows = 1, count = 0] = numbers;
  const colors = numbers.slice(3, 3 + count).map((c) => ({ r: (c >> 16) & 255, g: (c >> 8) & 255, b: c & 255 }));
  const words = numbers.slice(3 + count);
  const bytes = Uint8Array.from({ length: words.length * 4 }, (_, i) => (words[i >> 2]! >>> (8 * (i & 3))) & 255);
  return { columns, rows, colors, dots: toBase64(bytes) };
}

const whole = (value: unknown, min: number, max: number): number | null =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : null;

/** What a design or a file calls a picture, if it is one. */
export function readPicture(value: unknown): AirPicture | null {
  if (typeof value !== 'object' || value === null) return null;
  const { columns, rows, colors, dots } = value as Record<string, unknown>;
  const [c, r] = [whole(columns, 1, MAX_COLUMNS), whole(rows, 1, MAX_ROWS)];
  if (c === null || r === null || typeof dots !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(dots)) return null;
  if (!Array.isArray(colors) || colors.length > MAX_COLORS) return null;
  const palette = colors.map((color: unknown): RGB | null => {
    const { r: red, g: green, b: blue } = (color ?? {}) as Record<string, unknown>;
    const [x, y, z] = [red, green, blue].map((v) => whole(v, 0, 255));
    return x == null || y == null || z == null ? null : { r: x, g: y, b: z };
  });
  if (palette.some((color) => color === null)) return null;
  return { columns: c, rows: r, colors: palette as RGB[], dots };
}

// ─── From pixels ─────────────────────────────────────────────────────

/** Pixels as a design keeps them: rows from the hilt to the tip, three numbers each. */
export interface Pixels {
  data: ArrayLike<number>;
  width: number;
  height: number;
}

/** Darker than this and an LED is better off. */
const DARK = 10;

// Eyes tell dark colors apart better than LED numbers suggest.
const seen = (v: number) => Math.sqrt(v / 255);

/** Average color of the part of the picture that a dot covers. */
function average({ data, width, height }: Pixels, x0: number, x1: number, y0: number, y1: number): [number, number, number] {
  const [left, bottom] = [Math.floor(x0), Math.floor(y0)];
  const right = Math.min(width, Math.max(left + 1, Math.ceil(x1)));
  const top = Math.min(height, Math.max(bottom + 1, Math.ceil(y1)));
  const sum: [number, number, number] = [0, 0, 0];
  for (let y = bottom; y < top; y++) {
    for (let x = left; x < right; x++) for (let c = 0; c < 3; c++) sum[c]! += Number(data[(y * width + x) * 3 + c] ?? 0);
  }
  const n = Math.max(1, (right - left) * (top - bottom));
  return [sum[0] / n, sum[1] / n, sum[2] / n];
}

/**
 * A picture with at most `colors` colors. 0 keeps only the shape: what is
 * bright, or what is dark when `inside` is 'dark' (black on white paper).
 */
export function pictureFromPixels(
  pixels: Pixels, columns: number, rows: number, colors: number, inside: 'bright' | 'dark' = 'bright',
): AirPicture {
  const dots: Array<[number, number, number]> = [];
  for (let c = 0; c < columns; c++) {
    for (let r = 0; r < rows; r++) {
      dots.push(average(pixels, (c * pixels.width) / columns, ((c + 1) * pixels.width) / columns,
        (r * pixels.height) / rows, ((r + 1) * pixels.height) / rows));
    }
  }
  const light = dots.map((d) => Math.max(...d));
  if (colors === 0) {
    const values = light.map(seen);
    const middle = threshold(values);
    return packPicture(values.map((v) => ((v > middle) === (inside === 'bright') ? 1 : 0)), columns, rows);
  }
  const lit = dots.filter((_, i) => light[i]! > DARK).map((d) => d.map(seen) as [number, number, number]);
  const palette = palettes(lit, Math.min(MAX_COLORS, colors));
  const numbers = dots.map((d, i) => (light[i]! > DARK ? nearest(palette, d.map(seen) as [number, number, number]) + 1 : 0));
  // LED numbers again, and white stays white.
  return packPicture(numbers, columns, rows, palette.map((p) => {
    const [r, g, b] = p.map((v) => Math.max(0, Math.min(255, Math.round(v * v * 255))));
    return { r: r!, g: g!, b: b! };
  }));
}

/**
 * A picture for the part of the blade from `from` to `to` percent. A swing is
 * wider at the tip than at the hilt, so the picture is bent the other way
 * first and comes out straight in the photo. `degrees` is how wide it is then.
 */
export function bentPicture(
  pixels: Pixels, colors: number, inside: 'bright' | 'dark', from: number, to: number,
): { picture: AirPicture; degrees: number } {
  const [near, far] = [HANDS_TO_BLADE + from / 100, HANDS_TO_BLADE + to / 100];
  // As high as it can be with its upper corners still on the blade.
  const wide = pixels.width / pixels.height / 2;
  const a = wide * wide + 1;
  const high = (Math.sqrt(near * near + a * (far * far - near * near)) - near) / a;
  const half = Math.atan((wide * high) / near);
  const degrees = Math.max(1, Math.round((half * 360) / Math.PI));

  const [columns, rows] = [airColumns(degrees), MAX_ROWS];
  // Several looks at the picture for each dot.
  const [width, height] = [columns * 4, rows * 4];
  const data = new Uint8Array(width * height * 3).fill(inside === 'dark' ? 255 : 0);
  for (let y = 0; y < height; y++) {
    const r = near + ((y + 0.5) / height) * (far - near);
    for (let x = 0; x < width; x++) {
      const angle = ((x + 0.5) / width - 0.5) * 2 * half;
      const across = Math.floor(((r * Math.sin(angle)) / (wide * high) + 1) * 0.5 * pixels.width);
      const up = Math.floor(((r * Math.cos(angle) - near) / high) * pixels.height);
      if (across < 0 || across >= pixels.width || up < 0 || up >= pixels.height) continue;
      for (let c = 0; c < 3; c++) data[(y * width + x) * 3 + c] = Number(pixels.data[(up * pixels.width + across) * 3 + c] ?? 0);
    }
  }
  return { picture: pictureFromPixels({ data, width, height }, columns, rows, colors, inside), degrees };
}

/** Splits light from dark where the two groups are most even within themselves (Otsu). */
function threshold(values: number[]): number {
  const bins = new Array<number>(64).fill(0);
  for (const v of values) bins[Math.min(63, Math.floor(v * 64))]!++;
  const all = bins.reduce((sum, n, i) => sum + n * i, 0);
  let [below, sumBelow, best, cut] = [0, 0, -1, 31];
  bins.forEach((n, i) => {
    below += n;
    sumBelow += n * i;
    const above = values.length - below;
    if (below === 0 || above === 0) return;
    const between = below * above * (sumBelow / below - (all - sumBelow) / above) ** 2;
    if (between > best) [best, cut] = [between, i];
  });
  return (cut + 1) / 64;
}

type Lab = [number, number, number];
const apart = (a: Lab, b: Lab) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

function nearest(palette: Lab[], color: Lab): number {
  let best = 0;
  for (let i = 1; i < palette.length; i++) if (apart(palette[i]!, color) < apart(palette[best]!, color)) best = i;
  return best;
}

/** The colors that stand for all others: far apart at first, then moved to the middle of what they stand for. */
function palettes(colors: Lab[], count: number): Lab[] {
  if (colors.length === 0) return [];
  const middle = (group: Lab[]): Lab => [0, 1, 2].map((c) => group.reduce((sum, x) => sum + x[c]!, 0) / group.length) as Lab;
  const palette: Lab[] = [nearestTo(colors, middle(colors))];
  while (palette.length < count) {
    const furthest = colors.reduce((best, color) => {
      const d = Math.min(...palette.map((p) => apart(p, color)));
      return d > best.d ? { d, color } : best;
    }, { d: 0.002, color: null as Lab | null });
    if (!furthest.color) break;
    palette.push(furthest.color);
  }
  for (let round = 0; round < 8; round++) {
    const groups: Lab[][] = palette.map(() => []);
    for (const color of colors) groups[nearest(palette, color)]!.push(color);
    groups.forEach((group, i) => { if (group.length > 0) palette[i] = middle(group); });
  }
  return palette;
}

const nearestTo = (colors: Lab[], to: Lab): Lab => colors.reduce((best, c) => (apart(c, to) < apart(best, to) ? c : best));
