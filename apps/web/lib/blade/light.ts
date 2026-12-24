// ─── The blade's light ───────────────────────────────────────────────
//
// One model for every place that draws a blade: the editor, the gallery and
// home page thumbnails, share cards and GIFs. It turns LED colors into a
// glowing tube and nothing else. Which LEDs are lit, when and in what color
// is decided by the engine; this only decides how that light looks.
//
// Everything is added up in linear light, then shown with the hue kept:
// when a color is brighter than a screen can show, it gets lighter as a
// whole instead of losing one channel first. (Clipping turned blue blades
// cyan and orange ones yellow.)
//
//   tube  the LED color, spread a little along the blade by the plastic,
//         brightest along the middle, narrowing to the chosen tip.
//   halo  the same light blurred by a few Gaussians, each about twice as wide
//         and a third as strong as the one before. Together they fade the way
//         glare does around a bright line: fast at first, then slowly, with no
//         visible end. A line of light blurred by a Gaussian splits into a
//         sideways and a lengthwise part, so short 1D blurs give the exact 2D
//         result. No canvas filters, which Safari doesn't support.

import { SRGB_TO_LINEAR_LUT } from './colorSpace';
import { bladeTip, type BladeShape, type TipId } from './previewSaber';
import type { LedBufferLike } from './types';

/** `eye`: as seen in a room, rich color. `camera`: the white core of film. */
export type BladeLook = 'eye' | 'camera';

export const DEFAULT_BLADE_LOOK: BladeLook = 'camera';

interface LookSettings {
  /** Light at the tube's edge, and how much more there is in the middle. */
  edge: number;
  core: number;
  /** Width of the bright middle, as a share of the radius. */
  coreWidth: number;
  /** The brightness where a color starts turning white, and where it's done. */
  whiteFrom: number;
  whiteFull: number;
  /** How white it can get, 0-1. */
  whiteMax: number;
  /** Halo parts: size in tube radii, and strength. */
  halo: ReadonlyArray<readonly [sigma: number, strength: number]>;
}

export const BLADE_LOOKS: Readonly<Record<BladeLook, LookSettings>> = {
  eye: {
    edge: 0.8, core: 1.7, coreWidth: 0.38,
    whiteFrom: 0.9, whiteFull: 2.9, whiteMax: 0.24,
    halo: [[1.3, 0.3], [2.7, 0.085], [5.6, 0.024], [11.5, 0.0066], [23, 0.0017]],
  },
  camera: {
    edge: 0.75, core: 4.6, coreWidth: 0.42,
    whiteFrom: 0.8, whiteFull: 3.4, whiteMax: 1,
    halo: [[1.4, 0.5], [2.9, 0.15], [6, 0.044], [12.5, 0.0125], [25, 0.0034]],
  },
};

const ENCODE_STEPS = 4096;
const ENCODE = Uint8ClampedArray.from({ length: ENCODE_STEPS + 1 }, (_, i) => {
  const l = i / ENCODE_STEPS;
  return Math.round((l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055) * 255);
});
const encode = (l: number): number => ENCODE[l >= 1 ? ENCODE_STEPS : (l * ENCODE_STEPS + 0.5) | 0]!;

/** Straight up to about 0.7, then levels off at 1. */
const shoulder = (m: number): number => m / Math.sqrt(Math.sqrt(1 + m * m * m * m));

/** The light at one point of the tube, `nr` radii from its middle (0-1). */
export function tubeLight(look: BladeLook, nr: number): number {
  const s = BLADE_LOOKS[look];
  const d = nr / s.coreWidth;
  return s.edge + s.core * Math.exp(-0.5 * d * d);
}

/** Linear light (may be over 1) → the sRGB bytes to show. Keeps the hue. */
export function showLight(look: BladeLook, r: number, g: number, b: number): [number, number, number] {
  const m = Math.max(r, g, b);
  if (m <= 0) return [0, 0, 0];
  const s = BLADE_LOOKS[look];
  let w = (m - s.whiteFrom) / (s.whiteFull - s.whiteFrom);
  w = w <= 0 ? 0 : w >= 1 ? s.whiteMax : w * w * (3 - 2 * w) * s.whiteMax;
  const v = shoulder(m);
  const k = (v * (1 - w)) / m;
  const white = v * w;
  return [encode(r * k + white), encode(g * k + white), encode(b * k + white)];
}

/**
 * The blade's outline `beyond` px past where its tip starts: the upper and the
 * lower edge, in tube radii from the middle. Null past the end.
 */
export function tipEdges(beyond: number, radius: number, tip: TipId | undefined, shape: BladeShape | undefined): [number, number] | null {
  if (beyond <= 0) return [-1, 1];
  const { length, profile } = bladeTip(tip);
  const t = beyond / tipLength(radius, tip, shape);
  if (t >= 1) return null;
  // A sword is cut off at a slant: one edge runs on to the point.
  if (shape === 'sword') return [2 * t - 1, 1];
  return length > 0 ? [-profile(t), profile(t)] : null;
}

/** From where the blade starts to narrow to its end, in px. */
export function tipLength(radius: number, tip: TipId | undefined, shape: BladeShape | undefined): number {
  return shape === 'sword' ? radius * 3.2 : bladeTip(tip).length * radius * 2;
}

type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;
type AnyCtx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function makeCanvas(): AnyCanvas {
  if (typeof document !== 'undefined') return document.createElement('canvas');
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(1, 1);
  throw new Error('blade/light: no canvas available');
}

export interface BladeLightOptions {
  look?: BladeLook;
  /** Where the LED strip starts, in canvas px. The blade runs to the right. */
  startX: number;
  length: number;
  centerY: number;
  /** Radius of the tube. */
  radius: number;
  tip?: TipId;
  shape?: BladeShape;
  /** The area that may be drawn on, from 0,0. */
  width: number;
  height: number;
  /** Multiplies the LED colors. */
  brightness?: number;
  /** How far the plastic spreads each LED along the blade, in LEDs. */
  diffusion?: number;
  /** Multiplies the halo (0.4 for the "reduce bloom" setting). */
  haloScale?: number;
  /** Fade the halo out before the canvas edge, for small canvases. */
  fadeAtEdges?: boolean;
  /** How the halo mixes with the background. `lighter` suits dark ones. */
  composite?: GlobalCompositeOperation;
}

export interface BladeLightResult {
  /** The halo, covering the whole `width` × `height` at low resolution. */
  halo: AnyCanvas;
  tube: AnyCanvas;
  /** Average brightness of the halo over the canvas, 0-1. */
  ambient: number;
}

/** Spread values along the blade with a Gaussian of `sigma` samples. */
function blur(src: Float32Array, sigma: number): Float32Array {
  if (sigma < 0.05) return src;
  const reach = Math.ceil(sigma * 3);
  const kernel = new Float32Array(reach * 2 + 1);
  let sum = 0;
  for (let i = -reach; i <= reach; i++) sum += kernel[i + reach] = Math.exp((-0.5 * i * i) / (sigma * sigma));
  const n = src.length / 3;
  const out = new Float32Array(src.length);
  for (let x = 0; x < n; x++) {
    let r = 0, g = 0, b = 0;
    const to = Math.min(n - 1, x + reach);
    for (let i = Math.max(0, x - reach); i <= to; i++) {
      const w = kernel[i - x + reach]!;
      r += src[i * 3]! * w;
      g += src[i * 3 + 1]! * w;
      b += src[i * 3 + 2]! * w;
    }
    out[x * 3] = r / sum;
    out[x * 3 + 1] = g / sum;
    out[x * 3 + 2] = b / sum;
  }
  return out;
}

/**
 * Draws blades. Keep one per canvas: it reuses its two buffers, so an
 * animated blade doesn't allocate canvases every frame.
 */
export class BladeLight {
  private readonly tube = makeCanvas();
  private readonly halo = makeCanvas();

  /** Returns null when no LED is lit; nothing is drawn then. */
  draw(ctx: AnyCtx, leds: LedBufferLike, options: BladeLightOptions): BladeLightResult | null {
    const { startX, length, centerY, radius } = options;
    const width = Math.round(options.width);
    const height = Math.round(options.height);
    if (length < 1 || radius < 0.5 || leds.count < 1 || width < 1 || height < 1) return null;
    const colors = this.readLeds(leds, options.brightness ?? 1, options.diffusion ?? 0.6);
    if (!colors) return null;

    const ambient = this.paintHalo(colors, options, width, height);
    ctx.save();
    ctx.globalCompositeOperation = options.composite ?? 'lighter';
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.halo as CanvasImageSource, 0, 0, width, height);
    ctx.restore();

    const x = Math.max(0, Math.floor(startX));
    const y = Math.max(0, Math.floor(centerY - radius - 1));
    const w = Math.min(width, Math.ceil(startX + length) + 1) - x;
    const h = Math.min(height, Math.ceil(centerY + radius + 1)) - y;
    if (w > 0 && h > 0) {
      this.paintTube(colors, options, x, y, w, h);
      ctx.drawImage(this.tube as CanvasImageSource, x, y);
    }
    return { halo: this.halo, tube: this.tube, ambient };
  }

  private readLeds(leds: LedBufferLike, brightness: number, diffusion: number): Float32Array | null {
    const colors = new Float32Array(leds.count * 3);
    let lit = false;
    const linear = (v: number): number => {
      const c = v * brightness;
      // Over 255 (several strips) keeps growing, so it reads as brighter.
      return c <= 255 ? SRGB_TO_LINEAR_LUT[c < 0 ? 0 : (c + 0.5) | 0]! : (c / 255) ** 2.2;
    };
    for (let i = 0; i < leds.count; i++) {
      const r = (colors[i * 3] = linear(leds.getR(i)));
      const g = (colors[i * 3 + 1] = linear(leds.getG(i)));
      const b = (colors[i * 3 + 2] = linear(leds.getB(i)));
      if (r + g + b > 0.0005) lit = true;
    }
    return lit ? blur(colors, diffusion) : null;
  }

  private paintTube(colors: Float32Array, o: BladeLightOptions, x0: number, y0: number, w: number, h: number): void {
    const look = o.look ?? DEFAULT_BLADE_LOOK;
    const { startX, length, centerY, radius } = o;
    const canvas = this.tube;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d') as AnyCtx | null;
    if (!ctx) return;
    const image = ctx.createImageData(w, h);
    const data = image.data;
    const last = colors.length / 3 - 1;
    const tipStart = startX + length - tipLength(radius, o.tip, o.shape);
    // A flat blade is lit evenly from side to side, a tube brightest in the middle.
    const spread = o.shape === 'sword' ? 0.45 : 1;
    const profile = Float32Array.from({ length: 257 }, (_, i) => tubeLight(look, (i / 256) * spread));
    const edgesAt = (px: number) => tipEdges(px - tipStart, radius, o.tip, o.shape);

    for (let x = 0; x < w; x++) {
      const px = x0 + x + 0.5;
      const edges = edgesAt(px);
      if (!edges) continue;
      const f = Math.min(1, Math.max(0, (px - startX) / length)) * last;
      const i = Math.min(last, f | 0) * 3;
      const j = Math.min(last * 3, i + 3);
      const t = f - (f | 0);
      const r = colors[i]! + (colors[j]! - colors[i]!) * t;
      const g = colors[i + 1]! + (colors[j + 1]! - colors[i + 1]!) * t;
      const b = colors[i + 2]! + (colors[j + 2]! - colors[i + 2]!) * t;
      const lit = Math.min(1, Math.max(r, g, b) * 60);
      if (lit < 0.004) continue;
      const top = edges[0] * radius;
      const bottom = edges[1] * radius;
      const middle = (top + bottom) / 2;
      const half = Math.max(0.25, (bottom - top) / 2);
      // The tip glows as a whole: its bright middle doesn't shrink to a needle.
      const glow = half + (radius - half) * 0.75;
      // Where the outline runs steeply, a pixel's distance to it is shorter
      // than straight up or down; without this the tip gets a jagged end.
      const before = edgesAt(px - 1) ?? edges;
      const steepTop = 1 / Math.hypot(1, (edges[0] - before[0]) * radius);
      const steepBottom = 1 / Math.hypot(1, (edges[1] - before[1]) * radius);
      // The tip is a solid piece at the end of the strip: a little dimmer.
      const dim = px <= tipStart ? 1 : 0.72 + 0.28 * (half / radius);
      for (let y = 0; y < h; y++) {
        const dy = y0 + y + 0.5 - centerY;
        const cover = Math.min((dy - top) * steepTop, (bottom - dy) * steepBottom) + 0.5;
        if (cover <= 0) continue;
        const nr = Math.min(1, Math.abs(dy - middle) / glow);
        const p = profile[(nr * 256) | 0]! * dim;
        const [sr, sg, sb] = showLight(look, r * p, g * p, b * p);
        const k = (y * w + x) * 4;
        data[k] = sr;
        data[k + 1] = sg;
        data[k + 2] = sb;
        data[k + 3] = (cover < 1 ? cover : 1) * lit * 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  }

  private paintHalo(colors: Float32Array, o: BladeLightOptions, width: number, height: number): number {
    const look = o.look ?? DEFAULT_BLADE_LOOK;
    const { startX, length, centerY, radius } = o;
    const scale = o.haloScale ?? 1;
    // Fine enough for the smallest Gaussian, coarse enough to stay cheap.
    const step = Math.max(1, radius / 2.5, Math.sqrt((width * height) / 40000));
    const nx = Math.max(1, Math.ceil(width / step));
    const ny = Math.max(1, Math.ceil(height / step));
    const cellW = width / nx;
    const cellH = height / ny;
    const canvas = this.halo;
    canvas.width = nx;
    canvas.height = ny;
    const ctx = canvas.getContext('2d') as AnyCtx | null;
    if (!ctx) return 0;

    // The light each cell's stretch of blade gives off. LEDs are averaged, so
    // a single bright one counts however coarse the cells are.
    const count = colors.length / 3;
    const line = new Float32Array(nx * 3);
    const samples = Math.max(count, Math.ceil(length / cellW) * 2);
    const share = length / samples / cellW;
    for (let s = 0; s < samples; s++) {
      const at = (s + 0.5) / samples;
      const cell = Math.floor((startX + at * length) / cellW);
      if (cell < 0 || cell >= nx) continue;
      const i = Math.min(count - 1, (at * count) | 0) * 3;
      line[cell * 3] += colors[i]! * share;
      line[cell * 3 + 1] += colors[i + 1]! * share;
      line[cell * 3 + 2] += colors[i + 2]! * share;
    }
    const parts = BLADE_LOOKS[look].halo.map(([sigma, strength]) => ({
      along: blur(line, (sigma * radius) / cellW),
      falloff: -0.5 / (sigma * radius) ** 2,
      strength: strength * scale,
    }));

    const fade = (distance: number, reach: number): number => {
      if (!o.fadeAtEdges) return 1;
      const t = Math.min(1, Math.max(0, distance / (reach * 0.6)));
      return t * t * (3 - 2 * t);
    };
    const tipRoom = Math.max(1, width - startX - length);
    const hiltRoom = Math.max(1, startX);
    const image = ctx.createImageData(nx, ny);
    const data = image.data;
    let total = 0;
    for (let y = 0; y < ny; y++) {
      const py = (y + 0.5) * cellH;
      const dy = py - centerY;
      const weights = parts.map((p) => p.strength * Math.exp(p.falloff * dy * dy));
      const fadeY = fade(Math.min(py, height - py), Math.min(centerY, height - centerY));
      for (let x = 0; x < nx; x++) {
        let r = 0, g = 0, b = 0;
        for (let k = 0; k < parts.length; k++) {
          const along = parts[k]!.along;
          const weight = weights[k]!;
          r += along[x * 3]! * weight;
          g += along[x * 3 + 1]! * weight;
          b += along[x * 3 + 2]! * weight;
        }
        const px = (x + 0.5) * cellW;
        const edge = fadeY * fade(width - px, tipRoom) * fade(px, hiltRoom);
        const m = Math.max(r, g, b) * edge;
        if (m <= 0.00002) continue;
        // Color at full strength, brightness as opacity: it adds like light
        // on a dark background and still tints a pale one.
        const k = (y * nx + x) * 4;
        const n = edge / m;
        data[k] = encode(r * n);
        data[k + 1] = encode(g * n);
        data[k + 2] = encode(b * n);
        const v = encode(shoulder(m));
        data[k + 3] = v;
        total += v;
      }
    }
    ctx.putImageData(image, 0, 0);
    return total / (nx * ny * 255);
  }
}
