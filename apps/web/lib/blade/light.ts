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
//   LEDs  their numbers are light, not screen colors: half the number is half
//         the light, as in ProffieOS and in the LEDs (see `lib/ledColor.ts`).
//   tube  the light the strip throws on the tube around it (see `reach`),
//         brightest along the middle, narrowing to the chosen tip.
//   halo  the same light blurred by a few Gaussians, each about twice as wide
//         and a third as strong as the one before. Together they fade the way
//         glare does around a bright line: fast at first, then slowly, with no
//         visible end. A line of light blurred by a Gaussian splits into a
//         sideways and a lengthwise part, so short 1D blurs give the exact 2D
//         result. No canvas filters, which Safari doesn't support.
//   cover on a flat blade: it keeps the light in. The halo comes from the open
//         parts alone, and the cover gives back a little of what falls on it.

import { bendAt, coverColor, flatEdges, type FlatBlade } from './flatBlade';
import { coverLight, flatBox, flatRaster, makeCanvas, type FlatRaster } from './flatRaster';
import { bladeTip, type TipId } from './previewSaber';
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
  /** How much glare lies over the cover of a flat blade. */
  glare: number;
  /** Halo parts: size in tube radii, and strength. */
  halo: ReadonlyArray<readonly [sigma: number, strength: number]>;
}

export const BLADE_LOOKS: Readonly<Record<BladeLook, LookSettings>> = {
  eye: {
    edge: 0.8, core: 1.7, coreWidth: 0.38,
    whiteFrom: 0.9, whiteFull: 2.9, whiteMax: 0.24, glare: 0.004,
    halo: [[1.3, 0.3], [2.7, 0.085], [5.6, 0.024], [11.5, 0.0066], [23, 0.0017]],
  },
  camera: {
    edge: 0.75, core: 4.6, coreWidth: 0.42,
    whiteFrom: 0.8, whiteFull: 3.4, whiteMax: 1, glare: 0.014,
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

/**
 * Which part of a tube's profile the blade shows: from its brightest line to
 * its edge, as [start, range]. A tube shows all of it, a flat blade is more even
 * from side to side. A cover hides the strip, and with it the brightest part.
 */
export const faceSpread = (flat?: FlatBlade): [number, number] => (!flat ? [0, 1] : [flat.cover === 'none' ? 0 : 0.32, 0.45]);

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
 * The outline of a round blade `beyond` px past where its tip starts: the upper
 * and the lower edge, in tube radii from the middle. Null past the end.
 */
export function tipEdges(beyond: number, radius: number, tip: TipId | undefined): [number, number] | null {
  if (beyond <= 0) return [-1, 1];
  const { length, profile } = bladeTip(tip);
  const t = beyond / tipLength(radius, tip);
  if (t >= 1) return null;
  return length > 0 ? [-profile(t), profile(t)] : null;
}

/** From where a round blade starts to narrow to its end, in px. */
export const tipLength = (radius: number, tip: TipId | undefined): number => bladeTip(tip).length * radius * 2;

/** The outline of any blade `at` px from the hilt, as `tipEdges`. */
export function bladeEdges(at: number, { length, radius, tip, flat }: Pick<BladeLightOptions, 'length' | 'radius' | 'tip' | 'flat'>): readonly [number, number] | null {
  return flat ? flatEdges(at / radius, length / radius, flat.outline) : tipEdges(at - length + tipLength(radius, tip), radius, tip);
}

type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;
type AnyCtx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export interface BladeLightOptions {
  look?: BladeLook;
  /** Where the LED strip starts, in canvas px. The blade runs to the right. */
  startX: number;
  length: number;
  centerY: number;
  /** Radius of the tube. */
  radius: number;
  tip?: TipId;
  /** The outline and cover of a flat blade. Unset for a round one. */
  flat?: FlatBlade;
  /** The LEDs along the back of a flat blade, when they aren't those along its edge. */
  back?: LedBufferLike;
  /** Draw the cover where the blade is dark too, over the glow of the lit part. */
  showCover?: boolean;
  /** The area that may be drawn on, from 0,0. */
  width: number;
  height: number;
  /** Multiplies the LED colors. */
  brightness?: number;
  /**
   * How far the LEDs are from the plastic that spreads their light, in steps
   * from one LED to the next (6.9 mm on the usual strip). An LED shines to all
   * sides, so on plastic `reach` away its light falls off along the blade as
   * 1 / (1 + (x / reach)²)²: a soft spot with a long, faint edge. In a 7/8"
   * tube that distance is about 7.5 mm, and no single LED shows. Much closer,
   * and the LEDs become dots.
   */
  reach?: number;
  /** Multiplies the halo (0.4 for the "reduce bloom" setting). */
  haloScale?: number;
  /** Spots the halo is worked out for. Fewer are faster. */
  haloSpots?: number;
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

/** In a tube with the usual diffusion. */
export const USUAL_REACH = 1.2;

/** Area under the light of one LED from its middle to `u` reaches away. */
const lightWithin = (u: number): number => (u / (1 + u * u) + Math.atan(u)) / 2;

/**
 * The light on the plastic at `at` LEDs from the first one: what each LED near
 * by throws there. `out` gets red, green and blue. Even light stays as bright as
 * it was, also at the ends of the strip.
 */
export function lightAt(colors: Float32Array, at: number, reach: number, out: Float32Array): void {
  const count = colors.length / 3;
  const from = Math.max(0, Math.ceil(at - reach * 4));
  const to = Math.min(count - 1, Math.floor(at + reach * 4));
  let r = 0, g = 0, b = 0;
  for (let i = from; i <= to; i++) {
    const x = (i - at) / reach;
    const w = 1 / (1 + x * x) ** 2;
    r += colors[i * 3]! * w;
    g += colors[i * 3 + 1]! * w;
    b += colors[i * 3 + 2]! * w;
  }
  const all = reach * (lightWithin(Math.min(4, (count - 0.5 - at) / reach)) + lightWithin(Math.min(4, (at + 0.5) / reach)));
  out[0] = r / all;
  out[1] = g / all;
  out[2] = b / all;
}

/** The light of the LEDs, three numbers each. `back` only when the back of a flat blade has its own. */
interface Colors {
  edge: Float32Array;
  back?: Float32Array;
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
    const read = (from: LedBufferLike) => this.readLeds(from, options.brightness ?? 1);
    const [edge, back] = [read(leds), options.back && options.back.count === leds.count ? read(options.back) : null];
    if (!edge && !back) return null;
    const dark = new Float32Array(leds.count * 3);
    const colors: Colors = { edge: edge ?? dark, back: options.back ? back ?? dark : undefined };
    const { flat } = options;
    const raster = flat ? flatRaster({ startX, length, centerY, radius, flat }) : null;

    const ambient = this.paintHalo(colors, options, raster, width, height);
    ctx.save();
    ctx.globalCompositeOperation = options.composite ?? 'lighter';
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.halo as CanvasImageSource, 0, 0, width, height);
    ctx.restore();

    const x = Math.max(0, Math.floor(startX));
    const y = Math.max(0, flat ? flatBox({ startX, length, centerY, radius, flat }).y : Math.floor(centerY - radius - 1));
    const w = Math.min(width, Math.ceil(startX + length) + 1) - x;
    const h = Math.min(height, Math.ceil(centerY + radius + 1)) - y;
    if (w > 0 && h > 0) {
      this.paintTube(colors, options, raster, x, y, w, h);
      ctx.drawImage(this.tube as CanvasImageSource, x, y);
    }
    return { halo: this.halo, tube: this.tube, ambient };
  }

  private readLeds(leds: LedBufferLike, brightness: number): Float32Array | null {
    const colors = new Float32Array(leds.count * 3);
    let lit = false;
    // Over 1 (several strips) keeps growing, so it reads as brighter.
    const linear = (v: number): number => (v * brightness) / 255;
    for (let i = 0; i < leds.count; i++) {
      const r = (colors[i * 3] = linear(leds.getR(i)));
      const g = (colors[i * 3 + 1] = linear(leds.getG(i)));
      const b = (colors[i * 3 + 2] = linear(leds.getB(i)));
      if (r + g + b > 0.0005) lit = true;
    }
    return lit ? colors : null;
  }

  private paintTube({ edge, back }: Colors, o: BladeLightOptions, raster: FlatRaster | null, x0: number, y0: number, w: number, h: number): void {
    const look = o.look ?? DEFAULT_BLADE_LOOK;
    const { startX, length, centerY, radius, flat } = o;
    const canvas = this.tube;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d') as AnyCtx | null;
    if (!ctx) return;
    const image = ctx.createImageData(w, h);
    const data = image.data;
    const count = edge.length / 3;
    const reach = Math.max(0.2, o.reach ?? USUAL_REACH);
    const front = new Float32Array(3);
    const behind = new Float32Array(3);
    const tipStart = flat ? Infinity : startX + length - tipLength(radius, o.tip);
    const [middlest, spread] = faceSpread(flat);
    const profile = Float32Array.from({ length: 257 }, (_, i) => tubeLight(look, middlest + (spread * i) / 256));
    const edgesAt = (px: number) => bladeEdges(px - startX, o);
    const room = flat && raster ? coverLight(flat, raster) : () => 0;
    // What the cover gives back of the light next to it, which is as bright as the blade's.
    const reflects = flat ? coverColor(flat.coverColor).reflects * profile[0]! : 0;
    const { glare } = BLADE_LOOKS[look];

    for (let x = 0; x < w; x++) {
      const px = x0 + x + 0.5;
      const edges = edgesAt(px);
      if (!edges) continue;
      const at = Math.min(1, Math.max(0, (px - startX) / length)) * count - 0.5;
      lightAt(edge, at, reach, front);
      if (back) lightAt(back, at, reach, behind);
      const [er, eg, eb] = front as unknown as [number, number, number];
      const [br, bg, bb] = (back ? behind : front) as unknown as [number, number, number];
      const lit = Math.min(1, Math.max(er, eg, eb, br, bg, bb) * 60);
      const dark = lit < 0.004;
      if (dark && !(raster && o.showCover)) continue;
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
      const column = raster ? Math.min(raster.w - 1, Math.max(0, x0 + x - raster.x)) : 0;
      const veil = raster ? glare * (raster.openHalves[0][column]! + raster.openHalves[1][column]!) : 0;
      for (let y = 0; y < h; y++) {
        const dy = y0 + y + 0.5 - centerY;
        const cover = Math.min((dy - top) * steepTop, (bottom - dy) * steepBottom) + 0.5;
        if (cover <= 0) continue;
        // Light from the two edges meets in the middle.
        const side = back ? Math.min(1, Math.max(0, 0.5 + (dy - middle) / half)) : 1;
        const r = br + (er - br) * side;
        const g = bg + (eg - bg) * side;
        const b = bb + (eb - bb) * side;
        const spot = raster ? (y0 + y - raster.y) * raster.w + column : 0;
        const covered = raster ? raster.covered[spot]! : 0;
        if (dark && covered === 0) continue;
        const open = raster ? raster.open[spot]! : 0;
        // Next to a cover a strip of open blade is brightest in its own middle.
        const nr = raster ? Math.max(0, 1 - open * 1.6) : Math.min(1, Math.abs(dy - middle) / glow);
        const p = profile[(nr * 256) | 0]! * dim;
        let [sr, sg, sb] = covered < 1 ? showLight(look, r * p, g * p, b * p) : [0, 0, 0];
        if (covered > 0) {
          const given = open * reflects + veil;
          const [cr, cg, cb] = showLight(look, room(spot, 0) + r * given, room(spot, 1) + g * given, room(spot, 2) + b * given);
          sr += (cr - sr) * covered;
          sg += (cg - sg) * covered;
          sb += (cb - sb) * covered;
        }
        const k = (y * w + x) * 4;
        data[k] = sr;
        data[k + 1] = sg;
        data[k + 2] = sb;
        data[k + 3] = (cover < 1 ? cover : 1) * (o.showCover ? lit + (1 - lit) * covered : lit) * 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  }

  private paintHalo(colors: Colors, o: BladeLightOptions, raster: FlatRaster | null, width: number, height: number): number {
    const look = o.look ?? DEFAULT_BLADE_LOOK;
    const { startX, length, centerY, radius, flat } = o;
    const scale = o.haloScale ?? 1;
    // Fine enough for the smallest Gaussian, coarse enough to stay cheap.
    const step = Math.max(1, radius / 2.5, Math.sqrt((width * height) / (o.haloSpots ?? 40000)));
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
    const count = colors.edge.length / 3;
    const samples = Math.max(count, Math.ceil(length / cellW) * 2);
    const share = length / samples / cellW;
    const giveOff = (from: Float32Array, open?: Float32Array): Float32Array => {
      const line = new Float32Array(nx * 3);
      for (let s = 0; s < samples; s++) {
        const at = (s + 0.5) / samples;
        const cell = Math.floor((startX + at * length) / cellW);
        if (cell < 0 || cell >= nx) continue;
        const i = Math.min(count - 1, (at * count) | 0) * 3;
        // A narrow strip of light glares more than its width alone would say.
        const amount = open ? share * 0.5 * open[Math.min(open.length - 1, Math.floor(startX + at * length - raster!.x))]! ** 0.7 : share;
        line[cell * 3] += from[i]! * amount;
        line[cell * 3 + 1] += from[i + 1]! * amount;
        line[cell * 3 + 2] += from[i + 2]! * amount;
      }
      return line;
    };
    /** Where a line of light is above or below the hilt's line, for each cell. */
    const placed = (at: (px: number) => number) => Float32Array.from({ length: nx }, (_, x) => at(Math.min(length - 1, Math.max(0, (x + 0.5) * cellW - startX))));
    const bend = (px: number) => (flat ? bendAt(px, length, flat.outline) * radius : 0);
    const lines: Array<{ light: Float32Array; at?: Float32Array }> = [];
    if (raster) {
      [colors.back ?? colors.edge, colors.edge].forEach((from, side) => {
        const middles = raster.middles[side]!;
        lines.push({
          light: giveOff(from, raster.openHalves[side]),
          at: placed((px) => middles[Math.min(raster.w - 1, Math.max(0, Math.floor(startX + px - raster.x)))]!),
        });
      });
    } else if (colors.back) {
      const half = (from: Float32Array) => giveOff(from).map((v) => v / 2);
      lines.push({ light: half(colors.back), at: placed((px) => bend(px) - radius / 2) }, { light: half(colors.edge), at: placed((px) => bend(px) + radius / 2) });
    } else {
      lines.push({ light: giveOff(colors.edge), ...(bend(length) !== 0 && { at: placed(bend) }) });
    }
    const parts = lines.flatMap(({ light, at }) => BLADE_LOOKS[look].halo.map(([sigma, strength]) => ({
      along: blur(light, (sigma * radius) / cellW),
      falloff: -0.5 / (sigma * radius) ** 2,
      strength: strength * scale,
      at,
      // For a line that isn't straight: the falloff at every quarter of a cell.
      table: at && Float32Array.from({ length: ny * 8 + 2 }, (_, i) => strength * scale * Math.exp(-0.5 * ((i * cellH) / 4 / (sigma * radius)) ** 2)),
    })));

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
          const { along, at, table } = parts[k]!;
          let weight = weights[k]!;
          if (at && table) {
            const steps = Math.min(table.length - 2, (Math.abs(dy - at[x]!) * 4) / cellH);
            const below = steps | 0;
            weight = table[below]! + (table[below + 1]! - table[below]!) * (steps - below);
          }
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
