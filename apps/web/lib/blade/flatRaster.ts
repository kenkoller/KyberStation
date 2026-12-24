// A flat blade with a cover (see `flatBlade.ts`), worked out once for each
// size: which pixels are covered, how much open blade is around each of them,
// and where the light that leaves the blade comes from. `light.ts` and
// `shell.ts` color it in.

import { bendAt, coverColor, coverShape, flatEdges, flatSteps, type FlatBlade, type Point } from './flatBlade';

type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;
type AnyCtx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export function makeCanvas(): AnyCanvas {
  if (typeof document !== 'undefined') return document.createElement('canvas');
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(1, 1);
  throw new Error('blade: no canvas available');
}

export interface FlatPlace {
  startX: number;
  length: number;
  centerY: number;
  radius: number;
  flat: FlatBlade;
}

export interface FlatRaster {
  /** Where its top left corner goes. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** How much of a pixel is covered, 0-1. */
  covered: Float32Array;
  /** How much of what is around a pixel is open blade, 0-1. */
  open: Float32Array;
  /** The cover in the light of the room: 1 is its own color. */
  shade: Float32Array;
  /** Where its upper edges catch that light, 0-1. */
  glint: Float32Array;
  /** For each column, the open part of the half along the back and of the half along the edge, 0-1. */
  openHalves: [Float32Array, Float32Array];
  /** Where the middle of each open part is, in px from the hilt's line. */
  middles: [Float32Array, Float32Array];
}

/** The box around a flat blade, in px. */
export function flatBox({ startX, length, centerY, radius, flat }: FlatPlace): { x: number; y: number; w: number; h: number } {
  const up = -bendAt(length, length, flat.outline);
  const x = Math.floor(startX);
  const y = Math.floor(centerY - radius * (1 + up) - 1);
  return { x, y, w: Math.ceil(startX + length) + 1 - x, h: Math.ceil(centerY + radius + 1) - y };
}

function trace(ctx: AnyCtx, points: readonly Point[], toX: (u: number) => number, toY: (v: number) => number): void {
  points.forEach(([u, v], i) => (i ? ctx.lineTo(toX(u), toY(v)) : ctx.moveTo(toX(u), toY(v))));
  ctx.closePath();
}

/** The outline of a flat blade as a path. */
export function traceFlat(ctx: AnyCtx, { startX, length, centerY, radius, flat }: FlatPlace): void {
  const long = length / radius;
  const steps = flatSteps(long, flat.outline);
  const edges = steps.map((u) => flatEdges(u, long, flat.outline)!);
  trace(
    ctx,
    [...edges.map(([back], i): Point => [steps[i]!, back]), ...edges.map(([, edge], i): Point => [steps[i]!, edge]).reverse()],
    (u) => startX + u * radius,
    (v) => centerY + v * radius,
  );
}

/** Averages over a square, three times in a row: as good as a Gaussian of `sigma` px. */
function soften(values: Float32Array, w: number, h: number, sigma: number): Float32Array {
  const reach = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2));
  const size = reach * 2 + 1;
  const pass = (src: Float32Array, lines: number, count: number, step: number, next: number): Float32Array => {
    const out = new Float32Array(src.length);
    for (let l = 0; l < lines; l++) {
      let sum = 0;
      const at = (i: number) => (i < 0 || i >= count ? 0 : src[l * next + i * step]!);
      for (let i = -reach; i < reach; i++) sum += at(i);
      for (let i = 0; i < count; i++) {
        sum += at(i + reach);
        out[l * next + i * step] = sum / size;
        sum -= at(i - reach);
      }
    }
    return out;
  };
  let out = values;
  for (let n = 0; n < 3; n++) out = pass(pass(out, h, w, 1, w), w, h, w, 1);
  return out;
}

function work(place: FlatPlace): FlatRaster | null {
  const { startX, length, centerY, radius, flat } = place;
  const box = flatBox(place);
  const { w, h } = box;
  const shape = coverShape(flat, length / radius);
  if (!shape || w < 1 || h < 1) return null;
  const canvas = makeCanvas();
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d') as AnyCtx | null;
  if (!ctx) return null;
  const alpha = (draw: () => void): Float32Array => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    draw();
    ctx.fill('evenodd');
    const { data } = ctx.getImageData(0, 0, w, h);
    return Float32Array.from({ length: w * h }, (_, i) => data[i * 4 + 3]! / 255);
  };
  const local = { ...place, startX: startX - box.x, centerY: centerY - box.y };
  const blade = alpha(() => traceFlat(ctx, local));
  const covered = alpha(() => {
    for (const points of [shape.outer, ...shape.holes]) trace(ctx, points, (u) => local.startX + u * radius, (v) => local.centerY + v * radius);
  });
  const bare = blade.map((a, i) => a * (1 - covered[i]!));

  const shade = new Float32Array(w * h);
  const glint = new Float32Array(w * h);
  const rim = Math.max(1, Math.round(radius * 0.06));
  const openHalves: FlatRaster['openHalves'] = [new Float32Array(w), new Float32Array(w)];
  const middles: FlatRaster['middles'] = [new Float32Array(w), new Float32Array(w)];
  const all: [open: number, at: number][] = [[0, 0], [0, 0]];
  const columns = Array.from({ length: w }, (_, x) => {
    const u = Math.max(0, (x + 0.5 - local.startX) / radius);
    const bend = bendAt(u, length / radius, flat.outline);
    const [back, edge] = flatEdges(u, length / radius, flat.outline) ?? [bend, bend];
    const middle = (back + edge) / 2;
    const halves: [open: number, at: number][] = [[0, 0], [0, 0]];
    for (let y = 0; y < h; y++) {
      const i = y * w + x;
      const v = (y + 0.5 - local.centerY) / radius;
      const across = v - bend;
      const above = y >= rim ? covered[i - rim * w]! : 0;
      shade[i] = 0.72 + 0.55 * Math.exp(-0.5 * ((across + 0.32) / 0.3) ** 2);
      glint[i] = covered[i]! * (1 - above);
      const half = halves[v < middle ? 0 : 1]!;
      half[0] += bare[i]!;
      half[1] += bare[i]! * across;
    }
    halves.forEach(([open, at], side) => {
      all[side]![0] += open;
      all[side]![1] += at;
    });
    return { bend, halves };
  });
  // Openings come and go along the blade; the glow around them flows on.
  const flow = Math.max(1, Math.round(radius * 2));
  for (const side of [0, 1] as const) {
    const [sum, sumAt] = all[side]!;
    const usual = sum > 0 ? sumAt / sum : 0;
    let [open, at] = [0, 0];
    const take = (x: number, sign: 1 | -1) => {
      const half = columns[x]?.halves[side];
      if (!half) return;
      open += sign * half[0];
      at += sign * half[1];
    };
    for (let x = 0; x < flow; x++) take(x, 1);
    columns.forEach(({ bend, halves }, x) => {
      take(x + flow, 1);
      openHalves[side][x] = Math.min(1, halves[side]![0] / radius);
      middles[side][x] = (((at + usual * radius) / (open + radius)) + bend) * radius;
      take(x - flow, -1);
    });
  }
  return { ...box, covered, open: soften(bare, w, h, Math.max(0.6, radius * 0.16)), shade, glint, openHalves, middles };
}

/** A few at a time: a page shows the same saber at a handful of sizes. */
const KEPT = 8;
const kept = new Map<string, FlatRaster | null>();

/** Null without a cover, and where there is no canvas to work on. */
export function flatRaster(place: FlatPlace): FlatRaster | null {
  const { startX, length, centerY, radius, flat } = place;
  if (flat.cover === 'none') return null;
  const key = [startX, length, centerY, radius].map((n) => n.toFixed(2)).join() + JSON.stringify(flat);
  const known = kept.get(key);
  if (known !== undefined) return known;
  const made = work(place);
  if (kept.size >= KEPT) kept.delete(kept.keys().next().value!);
  kept.set(key, made);
  return made;
}

/** What the cover shows of the light in the room at one of its pixels, linear. */
export function coverLight(flat: FlatBlade, { shade, glint }: FlatRaster): (i: number, channel: 0 | 1 | 2) => number {
  const own = coverColor(flat.coverColor).rgb.map((c) => (c / 255) ** 2.2);
  return (i, channel) => own[channel]! * shade[i]! + 0.05 * glint[i]!;
}
