// ─── The photo of one swing ──────────────────────────────────────────
//
// What a camera with a long exposure sees when a blade writes in the air. The
// design's own code runs through a swing, one frame of the saber at a time, and
// every frame leaves its light on the photo where the blade was. So the photo
// has the saber's dots, its angles and its steps, and a word that comes out
// too coarse here comes out too coarse on the saber.
//
// How the light looks is decided by `blade/light.ts`, like everywhere.

import { LEDArray, TemplateEvalBridge, type BladeConfig } from '@kyberstation/engine';
import { airOf, HANDS_TO_BLADE, isAirStyle, readyAir } from '@kyberstation/codegen';
import { BLADE_LOOKS, lightAt, showLight, USUAL_REACH, type BladeLook } from '@/lib/blade/light';
import { makeCanvas } from '@/lib/blade/flatRaster';
import { planEngineRender } from '@/lib/engineRenderMode';

/** Upright is 0. The camera sees the swing go from the left (below 0) to the right. */
export const SWING_REACH = 84;
/** A calm swing, in degrees a second, and how long the saber takes for a frame. */
const SWING_SPEED = 300;
const FRAME_MS = 4.6;
export const FRAME_DEGREES = (SWING_SPEED * FRAME_MS) / 1000;
/** What the engine calls full speed; see MotionSimulator. */
const FULL_SPEED = 500;

export interface SwingPhoto {
  /** Frames of the swing, each `FRAME_DEGREES` wide, from `-SWING_REACH` on. */
  frames: number;
  leds: number;
  /** The LEDs of every frame, hilt first, three numbers each. */
  colors: Uint8Array;
  /** What is lit: the angles, and the part of the blade from 0 to 1. Null when all is dark. */
  lit: { from: number; to: number; low: number; high: number } | null;
}

/** Whether this blade is dark until it swings, so that a picture of it at rest shows nothing. */
export const writesInTheAir = (config: BladeConfig): boolean => !config.importedRawCode && isAirStyle(config.style);

/** Whether something in it waits for the blast button. */
export const waitsForBlast = (config: BladeConfig): boolean =>
  [...(isAirStyle(config.style) ? [airOf(config)] : []), ...(config.layers ?? []).filter((l) => l.kind === 'air').map((l) => l.air)]
    .some((air) => readyAir(air).starts === 'blast');

/** Swings the design once. Null when its code can't be played here. */
export function takePhoto(config: BladeConfig): SwingPhoto | null {
  const plan = planEngineRender(config, { boardId: 'proffie-v3', hardwarePreview: true });
  const code = plan.previewTemplate ?? config.importedRawCode;
  const bridge = new TemplateEvalBridge();
  if (!code || !bridge.setTemplate(code)) return null;
  bridge.switchOn();

  const count = Math.max(1, Math.round(config.ledCount));
  const leds = new LEDArray(count);
  const frame = (swing: number, ms = FRAME_MS) => bridge.renderFrame(leds, ms, true, 1, swing, 0, 0, swing / 2, 1, 0);
  // Flames and the like need a moment before they burn.
  for (let i = 0; i < 80; i++) if (!frame(0)) return null;
  if (waitsForBlast(config)) {
    bridge.triggerEffect('blast');
    // A layer lies over a blade that flashes for a blast. The swing comes after that.
    for (let i = 0; i < 30; i++) frame(0, 50);
  }

  const frames = Math.round((2 * SWING_REACH) / FRAME_DEGREES);
  const colors = new Uint8Array(frames * count * 3);
  let [first, last, low, high] = [frames, -1, count, -1];
  for (let i = 0; i < frames; i++) {
    // The saber shows what belongs to the middle of the frame.
    bridge.swingAngle = -SWING_REACH + (i + 0.5) * FRAME_DEGREES;
    if (!frame(SWING_SPEED / FULL_SPEED)) return null;
    colors.set(leds.buffer, i * count * 3);
    for (let led = 0; led < count; led++) {
      if (leds.getR(led) + leds.getG(led) + leds.getB(led) < 12) continue;
      first = Math.min(first, i);
      last = i;
      low = Math.min(low, led);
      high = Math.max(high, led);
    }
  }
  const at = (i: number) => -SWING_REACH + i * FRAME_DEGREES;
  return { frames, leds: count, colors, lit: last < 0 ? null : { from: at(first), to: at(last + 1), low: low / count, high: (high + 1) / count } };
}

/** Where the swing is on a picture, in px: the point it turns around, and the length of the blade. */
export interface SwingView {
  x: number;
  y: number;
  blade: number;
  /** Along a straight line instead of around a point: what is in the middle of the picture. */
  straight?: { angle: number; along: number };
}

/** Fits a part of the swing into a box: angles in degrees, and the part of the blade from 0 to 1. */
export function fitSwing(width: number, height: number, part: { from: number; to: number; low: number; high: number }, margin = 0): SwingView {
  let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i <= 40; i++) {
    const angle = ((part.from + ((part.to - part.from) * i) / 40) * Math.PI) / 180;
    for (const along of [part.low, part.high]) {
      const r = HANDS_TO_BLADE + along;
      left = Math.min(left, r * Math.sin(angle));
      right = Math.max(right, r * Math.sin(angle));
      top = Math.min(top, -r * Math.cos(angle));
      bottom = Math.max(bottom, -r * Math.cos(angle));
    }
  }
  const blade = Math.min((width - 2 * margin) / (right - left), (height - 2 * margin) / (bottom - top));
  return { x: width / 2 - (blade * (left + right)) / 2, y: height / 2 - (blade * (top + bottom)) / 2, blade };
}

/** The word in one straight line, for places much wider than high. The letters keep the shape they have on the blade. */
export function fitStraight(width: number, height: number, part: { from: number; to: number; low: number; high: number }, margin = 0): SwingView {
  const [angle, along] = [(part.from + part.to) / 2, (part.low + part.high) / 2];
  const long = ((part.to - part.from) * Math.PI * (HANDS_TO_BLADE + along)) / 180;
  const blade = Math.max(1, Math.min((width - 2 * margin) / long, (height - 2 * margin) / (part.high - part.low)));
  return { x: width / 2, y: height / 2, blade, straight: { angle, along } };
}

export const WHOLE_SWING = { from: -SWING_REACH, to: SWING_REACH, low: 0, high: 1 };

export interface PhotoOptions {
  look: BladeLook;
  view: SwingView;
  width: number;
  height: number;
  /** Multiplies the glow, as for a blade. */
  haloScale?: number;
  /** Lets the glow end before the edge of the picture, so that you don't see where it is. */
  fadeAtEdges?: boolean;
}

/**
 * The length of the blade it is worked out at, in px. Smaller, and dots would
 * be lost; larger shows nothing more, because the light is soft.
 */
const WORKED_OUT_AT = { least: 170, most: 280 };
/** Radius of a 1" tube, in lengths of a 36" blade. */
const TUBE_RADIUS = 1 / 72;
/** How long the shutter was open, so to speak: lit parts come out this bright. */
const EXPOSURE: Readonly<Record<BladeLook, number>> = { eye: 0.85, camera: 0.95 };
/** The halos in light.ts are those of a line. This is what they are for an area. */
const HALO_OF_AREA = 0.45;

/** Spreads light evenly in all directions, close to a Gaussian of `sigma` cells: three box blurs each way. */
function soften(from: Float32Array, w: number, h: number, sigma: number): Float32Array {
  const box = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2));
  let source = from;
  const share = 1 / (2 * box + 1);
  const line = (target: Float32Array, start: number, step: number, count: number) => {
    let sum = 0;
    for (let i = -box; i < count; i++) {
      if (i + box < count) sum += source[start + (i + box) * step]!;
      if (i - box - 1 >= 0) sum -= source[start + (i - box - 1) * step]!;
      if (i >= 0) target[start + i * step] = sum * share;
    }
  };
  for (let pass = 0; pass < 3; pass++) {
    const across = new Float32Array(from.length);
    for (let y = 0; y < h; y++) for (let c = 0; c < 3; c++) line(across, y * w * 3 + c, 3, w);
    source = across;
    const down = new Float32Array(from.length);
    for (let x = 0; x < w * 3; x++) line(down, x, w * 3, h);
    source = down;
  }
  return source;
}

/** The photo as a picture with nothing around the light, to be put on something dark. */
export function developPhoto(photo: SwingPhoto, options: PhotoOptions): HTMLCanvasElement | OffscreenCanvas {
  const { look, view, haloScale = 1 } = options;
  const grow = Math.max(WORKED_OUT_AT.least, Math.min(WORKED_OUT_AT.most, view.blade)) / view.blade;
  const [w, h] = [Math.max(1, Math.round(options.width * grow)), Math.max(1, Math.round(options.height * grow))];
  const canvas = makeCanvas();
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | null;
  if (!ctx) return canvas;

  // The plastic spreads the light of each LED along the blade.
  const { frames, leds } = photo;
  const spread = new Float32Array(photo.colors.length);
  const own = new Float32Array(leds * 3);
  const out = new Float32Array(3);
  for (let i = 0; i < frames; i++) {
    const start = i * leds * 3;
    let dark = true;
    for (let k = 0; k < own.length; k++) {
      own[k] = photo.colors[start + k]! / 255;
      if (own[k]! > 0) dark = false;
    }
    if (dark) continue;
    for (let led = 0; led < leds; led++) {
      lightAt(own, led, USUAL_REACH, out);
      spread.set(out, start + led * 3);
    }
  }

  // Which LED passed here, and in which frame?
  const [cx, cy, blade] = [view.x * grow, view.y * grow, view.blade * grow];
  const { straight } = view;
  const sharp = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [dx, dy] = [x + 0.5 - cx, cy - y - 0.5];
      const along = (straight ? straight.along + dy / blade : Math.hypot(dx, dy) / blade - HANDS_TO_BLADE) * leds;
      if (along < 0 || along >= leds) continue;
      const angle = straight ? straight.angle + ((dx / blade / (HANDS_TO_BLADE + straight.along)) * 180) / Math.PI : (Math.atan2(dx, dy) * 180) / Math.PI;
      const i = Math.floor((angle + SWING_REACH) / FRAME_DEGREES);
      if (i < 0 || i >= frames) continue;
      const lower = Math.max(0, Math.min(leds - 1, Math.floor(along - 0.5)));
      const upper = Math.min(leds - 1, lower + 1);
      const part = Math.max(0, Math.min(1, along - 0.5 - lower));
      for (let c = 0; c < 3; c++) {
        const [a, b] = [spread[(i * leds + lower) * 3 + c]!, spread[(i * leds + upper) * 3 + c]!];
        sharp[(y * w + x) * 3 + c] = a + (b - a) * part;
      }
    }
  }

  // The tube is an inch wide, which takes the edge off every step.
  const radius = blade * TUBE_RADIUS;
  const lit = soften(sharp, w, h, Math.max(0.6, radius * 0.4));
  // The glow is soft, so a coarse grid is enough for it.
  const cell = Math.max(1, Math.floor(radius));
  const [gw, gh] = [Math.ceil(w / cell), Math.ceil(h / cell)];
  const coarse = new Float32Array(gw * gh * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const to = (Math.floor(y / cell) * gw + Math.floor(x / cell)) * 3;
      for (let c = 0; c < 3; c++) coarse[to + c]! += sharp[(y * w + x) * 3 + c]! / (cell * cell);
    }
  }
  const glow = new Float32Array(coarse.length);
  for (const [sigma, strength] of BLADE_LOOKS[look].halo) {
    const part = soften(coarse, gw, gh, (sigma * radius) / cell);
    const amount = strength * sigma * HALO_OF_AREA * haloScale;
    for (let k = 0; k < glow.length; k++) glow[k]! += part[k]! * amount;
  }

  const image = ctx.createImageData(w, h);
  const fade = options.fadeAtEdges ? Math.min(w, h) * 0.18 : 0;
  const inside = (at: number, size: number) => (fade ? Math.min(1, (at + 0.5) / fade, (size - at - 0.5) / fade) : 1);
  for (let y = 0; y < h; y++) {
    const gy = Math.max(0, Math.min(gh - 1.001, (y + 0.5) / cell - 0.5));
    const row = Math.floor(gy);
    const down = gh > 1 ? gy - row : 0;
    for (let x = 0; x < w; x++) {
      const gx = Math.max(0, Math.min(gw - 1.001, (x + 0.5) / cell - 0.5));
      const column = Math.floor(gx);
      const right = gw > 1 ? gx - column : 0;
      const k = (row * gw + column) * 3;
      const gain = EXPOSURE[look] * inside(x, w) * inside(y, h);
      const light = (c: number) => {
        const top = glow[k + c]! * (1 - right) + (glow[k + 3 + c] ?? 0) * right;
        const below = (glow[k + gw * 3 + c] ?? 0) * (1 - right) + (glow[k + gw * 3 + 3 + c] ?? 0) * right;
        return (lit[(y * w + x) * 3 + c]! + top * (1 - down) + below * down) * gain;
      };
      const [r, g, b] = showLight(look, light(0), light(1), light(2));
      const most = Math.max(r, g, b);
      if (most === 0) continue;
      const to = (y * w + x) * 4;
      image.data[to] = (r * 255) / most;
      image.data[to + 1] = (g * 255) / most;
      image.data[to + 2] = (b * 255) / most;
      image.data[to + 3] = most;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** The part of a swing around what it writes, with a little room, for small pictures. */
export function aroundTheWord(photo: SwingPhoto): typeof WHOLE_SWING {
  if (!photo.lit) return WHOLE_SWING;
  const { from, to, low, high } = photo.lit;
  return { from: from - 2, to: to + 2, low: Math.max(0, low - 0.03), high: Math.min(1.03, high + 0.03) };
}

const KEEP = 40;
const taken = new Map<string, SwingPhoto | null>();

/** `takePhoto`, remembered, because lists of blades ask for the same ones again. */
export function photoOf(config: BladeConfig): SwingPhoto | null {
  const { name: _name, ...rest } = config;
  const key = JSON.stringify(rest);
  if (!taken.has(key)) {
    if (taken.size >= KEEP) taken.delete(taken.keys().next().value as string);
    taken.set(key, takePhoto(config));
  }
  return taken.get(key)!;
}
