// ─── Letters and pictures from the browser ───────────────────────────
//
// We have strokes for the usual letters and digits (codegen's air/letters.ts).
// Everything else, Aurebesh and pictures, is drawn on a canvas here and turned
// into the same dots.

import {
  airColumns, bentPicture, MAX_ROWS, needsDrawing, PICTURE_PART, pictureFromPixels, readyAir, type AirDesign, type AirPicture, type Pixels,
} from '@kyberstation/codegen';
import { forLeds } from '@/lib/ledColor';

/** Set by next/font in app/layout.tsx. */
const AUREBESH = '--font-aurebesh-canon';
const aurebesh = (): string => getComputedStyle(document.documentElement).getPropertyValue(AUREBESH).trim() || 'sans-serif';

const HEIGHT = 128;
const font = (design: AirDesign): string =>
  (design.letters === 'aurebesh' ? `${HEIGHT}px ${aurebesh()}` : `700 ${HEIGHT}px Arial, Helvetica, sans-serif`);

/** Has the letters ready, because a canvas doesn't wait for them. */
export async function loadAurebesh(): Promise<void> {
  try {
    await document.fonts.load(`${HEIGHT}px ${aurebesh()}`, 'A');
  } catch {
    // It is drawn with the letters there are.
  }
}

function canvas(width: number, height: number): CanvasRenderingContext2D | null {
  const el = document.createElement('canvas');
  el.width = width;
  el.height = height;
  return el.getContext('2d', { willReadFrequently: true });
}

/** Rows from the hilt to the tip, so the bottom of a picture comes first. */
function upsideDown(width: number, height: number, color: (at: number) => readonly [number, number, number]): Pixels {
  const data = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) data.set(color(((height - 1 - y) * width + x) * 4), (y * width + x) * 3);
  }
  return { data, width, height };
}

/** Adds the drawn text to a design whose letters we have no strokes for. */
export function withDrawing(design: AirDesign): AirDesign {
  const text = (design.text ?? '').trim();
  const { drawn: _drawn, drawnWidth: _width, ...rest } = design;
  if (design.show !== 'words' || !text || !needsDrawing(text, design.letters)) return rest;
  // Our own strokes are capitals too.
  const words = text.toUpperCase();
  const measure = canvas(1, 1);
  if (!measure) return rest;
  measure.font = font(design);
  const box = measure.measureText(words);
  const [left, right, up, down] = [box.actualBoundingBoxLeft, box.actualBoundingBoxRight, box.actualBoundingBoxAscent, box.actualBoundingBoxDescent];
  const [width, height] = [Math.ceil(left + right), Math.ceil(up + down)];
  if (!(width > 0) || !(height > 0)) return rest;
  const ctx = canvas(width, height);
  if (!ctx) return rest;
  ctx.font = font(design);
  ctx.fillStyle = '#fff';
  ctx.fillText(words, left, up);
  const { data } = ctx.getImageData(0, 0, width, height);
  const pixels = upsideDown(width, height, (at) => [data[at + 3]!, data[at + 3]!, data[at + 3]!]);
  const drawnWidth = width / height;
  const blank: AirPicture = { columns: 1, rows: 1, colors: [], dots: 'AAAAAA==' };
  const { degrees } = readyAir({ ...rest, drawn: blank, drawnWidth });
  return { ...rest, drawn: pictureFromPixels(pixels, airColumns(degrees), MAX_ROWS, 0), drawnWidth };
}

// ─── Pictures ────────────────────────────────────────────────────────

/** More than this is lost on 64 rows of LEDs. */
const MOST_PIXELS = 360;

/** A picture someone chose, small enough to work with. */
export interface Source {
  name: string;
  rgba: Uint8ClampedArray;
  width: number;
  height: number;
  /** Which pixels are the paper it is drawn on, when it has one. */
  paper: Uint8Array | null;
  /** Without its paper, nothing of it would light up: black lines on white. */
  ink: boolean;
}

/** The paper around a drawing: one color along the whole edge, and everything of that color that touches it. */
export function findPaper(rgba: ArrayLike<number>, width: number, height: number): Uint8Array | null {
  const like = (at: number, to: readonly number[]) => [0, 1, 2].every((c) => Math.abs(rgba[at * 4 + c]! - to[c]!) <= 36);
  const edge: number[] = [];
  for (let x = 0; x < width; x++) edge.push(x, (height - 1) * width + x);
  for (let y = 1; y < height - 1; y++) edge.push(y * width, y * width + width - 1);
  const first = [0, 1, 2].map((c) => edge.map((at) => rgba[at * 4 + c]!).sort((a, b) => a - b)[edge.length >> 1]!);
  // See-through and black stay dark by themselves.
  if (edge.some((at) => rgba[at * 4 + 3]! < 250) || Math.max(...first) < 60) return null;
  const start = edge.filter((at) => like(at, first));
  if (start.length < edge.length * 0.9) return null;
  const paper = new Uint8Array(width * height);
  for (const at of start) paper[at] = 1;
  while (start.length > 0) {
    const at = start.pop()!;
    const x = at % width;
    for (const next of [x > 0 ? at - 1 : -1, x < width - 1 ? at + 1 : -1, at - width, at + width]) {
      if (next < 0 || next >= paper.length || paper[next] || !like(next, first)) continue;
      paper[next] = 1;
      start.push(next);
    }
  }
  return paper;
}

/** How dark a color on screen has to be to count as ink. */
const INK = 90;

export function readSource(name: string, rgba: Uint8ClampedArray, width: number, height: number): Source {
  const paper = findPaper(rgba, width, height);
  let [drawn, dark] = [0, 0];
  for (let i = 0; i < width * height; i++) {
    if (paper?.[i] || rgba[i * 4 + 3]! < 128) continue;
    drawn++;
    if (Math.max(rgba[i * 4]!, rgba[i * 4 + 1]!, rgba[i * 4 + 2]!) < INK) dark++;
  }
  return { name, rgba, width, height, paper, ink: drawn > 0 && dark > drawn * 0.7 && (paper !== null || drawn < width * height * 0.9) };
}

export function loadPicture(file: File): Promise<Source> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      const [w, h] = [image.naturalWidth || 300, image.naturalHeight || 300];
      const scale = Math.min(1, MOST_PIXELS / Math.max(w, h));
      const [width, height] = [Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale))];
      const ctx = canvas(width, height);
      if (!ctx) return reject(new Error('no canvas'));
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, 0, 0, width, height);
      resolve(readSource(file.name, ctx.getImageData(0, 0, width, height).data, width, height));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('not a picture'));
    };
    image.src = url;
  });
}

/** Turns a picture into dots for the part of the blade it goes on. `colors` 0 keeps only its shape. */
export function pictureDesign(source: Source, colors: number, cutOut: boolean, from: number = PICTURE_PART.from, to: number = PICTURE_PART.to) {
  const { rgba, width, height } = source;
  const paper = cutOut ? source.paper : null;
  // The shape of a drawing is all that isn't paper, or else its bright parts.
  const shape = colors === 0 && (paper !== null || source.ink);
  const pixels = upsideDown(width, height, (at) => {
    const alpha = paper?.[at / 4] ? 0 : rgba[at + 3]! / 255;
    if (shape) return [alpha * 255, alpha * 255, alpha * 255];
    const { r, g, b } = forLeds({ r: rgba[at]!, g: rgba[at + 1]!, b: rgba[at + 2]! });
    return [r * alpha, g * alpha, b * alpha];
  });
  const { picture, degrees } = bentPicture(pixels, colors, 'bright', from, to);
  return { picture, pictureDegrees: degrees };
}
