// What is too fine to build in 3D: knurling, leather, wood grain. Each is a
// small tile that repeats, worked out in code the first time it is needed: a
// map of bumps, and one of color where the color changes too.

import * as THREE from 'three';
import { chance } from '@/lib/hilts/paths';

export type PatternId = 'knurl' | 'leather' | 'brushed' | 'worn' | 'carbon' | 'wood';

interface Pattern {
  /** One side of the tile, in units (24 to the inch). */
  tile: number;
  /** Points along one side. */
  size: number;
  /** How strong the bumps look. */
  strength: number;
  /** How high the surface is (0-1) at a place on the tile (0-1). Has to repeat. */
  height: (u: number, v: number) => number;
  /** How much of the material's color is left there (0-1). Left out, all of it. */
  color?: (u: number, v: number) => number;
}

const part = (v: number) => v - Math.floor(v);
const ridge = (v: number) => 1 - Math.abs(2 * part(v) - 1);
const wave = (v: number) => Math.sin(2 * Math.PI * v);
const smooth = (from: number, to: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Random numbers on a grid of `n` by `m`, smoothly joined, that repeat. */
function noise(n: number, m: number, seed: number): (u: number, v: number) => number {
  const next = chance(seed);
  const grid = Array.from({ length: n * m }, next);
  return (u, v) => {
    const [x, y] = [part(u) * n, part(v) * m];
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const at = (a: number, b: number) => grid[(b % m) * n + (a % n)]!;
    const [s, t] = [smooth(0, 1, x - i), smooth(0, 1, y - j)];
    return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t;
  };
}

/** How far the nearest of `n * n` scattered points is: the little plates of leather. */
function cells(n: number, seed: number): (u: number, v: number) => number {
  const next = chance(seed);
  const points = Array.from({ length: n * n }, () => [next(), next()] as const);
  return (u, v) => {
    const [x, y] = [part(u) * n, part(v) * n];
    const [i, j] = [Math.floor(x), Math.floor(y)];
    let [first, second] = [9, 9];
    for (let b = j - 1; b <= j + 1; b++) {
      for (let a = i - 1; a <= i + 1; a++) {
        const [px, py] = points[((b + n) % n) * n + ((a + n) % n)]!;
        const far = Math.hypot(a + px - x, b + py - y);
        if (far < first) [first, second] = [far, first];
        else if (far < second) second = far;
      }
    }
    return second - first;
  };
}

const hide = cells(9, 3);
const soft = noise(5, 5, 8);
/** Scratches round the hilt, and fibers along it. */
const [scratches, fibers] = [noise(4, 64, 21), noise(64, 3, 22)];
const coarse = noise(9, 9, 5);
const [patches, specks] = [noise(6, 6, 11), noise(40, 40, 17)];
const [bend, tint] = [noise(4, 2, 31), noise(7, 3, 41)];

/** Two threads over, two under, and each row one further. */
function weave(u: number, v: number): { over: boolean; across: number; along: number } {
  const [x, y] = [part(u) * 4, part(v) * 4];
  const over = (Math.floor(x) + Math.floor(y)) % 4 < 2;
  return over ? { over, across: part(x), along: y } : { over, across: part(y), along: x };
}

export const PATTERNS: Record<PatternId, Pattern> = {
  // Diamonds with flat tops, as large as in the drawing.
  knurl: { tile: 5.6, size: 64, strength: 1.05, height: (u, v) => Math.min(0.62, ridge(2 * (u + v)), ridge(2 * (u - v))) / 0.62, color: (u, v) => 0.5 + 0.5 * smooth(0.05, 0.4, Math.min(ridge(2 * (u + v)), ridge(2 * (u - v)))) },
  leather: { tile: 13, size: 128, strength: 0.4, height: (u, v) => 0.75 * smooth(0, 0.28, hide(u, v)) + 0.4 * soft(u, v), color: (u, v) => 0.72 + 0.2 * smooth(0, 0.2, hide(u, v)) + 0.16 * soft(u, v) },
  // Lines round the hilt.
  brushed: { tile: 24, size: 128, strength: 0.05, height: (u, v) => 0.7 * scratches(u, v) + 0.3 * scratches(u + 0.4, 2 * v) },
  worn: {
    tile: 46, size: 128, strength: 0.035,
    height: (u, v) => 0.5 * specks(u, v) + 0.5 * coarse(u, v) - 0.5 * smooth(0.75, 0.9, specks(v, u)),
    color: (u, v) => 1 - 0.42 * smooth(0.5, 0.85, patches(u, v) * 0.7 + specks(u, v) * 0.3) - 0.2 * smooth(0.7, 0.95, specks(v, u)),
  },
  carbon: {
    tile: 8, size: 64, strength: 0.3,
    height: (u, v) => { const t = weave(u, v); return 0.6 * Math.sin(Math.PI * t.across) + 0.4 * Math.sin((Math.PI * part(t.along / 2 + (t.over ? 0 : 0.5)))); },
    color: (u, v) => { const t = weave(u, v); return (t.over ? 1 : 0.3) * (0.6 + 0.4 * Math.sin(Math.PI * t.across)); },
  },
  wood: {
    tile: 47, size: 128, strength: 0.12,
    height: (u, v) => 0.25 * wave(12 * u + 0.5 * bend(u, v)) + 0.3 * fibers(u, v),
    color: (u, v) => 0.5 + 0.12 * wave(5 * u + 0.6 * bend(u, v)) * (0.5 + 0.5 * tint(u, v)) + 0.08 * wave(14 * u + 0.9 * bend(u, v)) - 0.18 * smooth(0.55, 0.9, fibers(u, v)),
  },
};

const worked = new Map<PatternId, { bumps: Uint8Array; color?: Uint8Array }>();

function work(id: PatternId): { bumps: Uint8Array; color?: Uint8Array } {
  let made = worked.get(id);
  if (made) return made;
  const { size, strength, height, color } = PATTERNS[id];
  const heights = new Float32Array(size * size);
  for (let i = 0; i < heights.length; i++) heights[i] = height((i % size) / size, Math.floor(i / size) / size);
  const at = (x: number, y: number) => heights[((y + size) % size) * size + ((x + size) % size)]!;
  const bumps = new Uint8Array(size * size * 4);
  const tones = color && new Uint8Array(size * size * 4);
  const steep = (strength * size) / 16;
  for (let i = 0; i < heights.length; i++) {
    const [x, y] = [i % size, Math.floor(i / size)];
    const [dx, dy] = [(at(x - 1, y) - at(x + 1, y)) * steep, (at(x, y - 1) - at(x, y + 1)) * steep];
    const long = Math.hypot(dx, dy, 1);
    bumps.set([127.5 + (127.5 * dx) / long, 127.5 + (127.5 * dy) / long, 127.5 + 127.5 / long, 255], i * 4);
    if (color) {
      const tone = 255 * Math.min(1, Math.max(0, color(x / size, y / size)));
      tones!.set([tone, tone, tone, 255], i * 4);
    }
  }
  worked.set(id, (made = { bumps, color: tones }));
  return made;
}

/** Fresh textures of a pattern. Whoever asks disposes of them. */
export function patternTextures(id: PatternId, sharpness: number): { normalMap: THREE.Texture; map: THREE.Texture | null } {
  const { size } = PATTERNS[id];
  const { bumps, color } = work(id);
  const texture = (data: Uint8Array) => {
    const made = new THREE.DataTexture(data, size, size);
    made.wrapS = made.wrapT = THREE.RepeatWrapping;
    made.magFilter = THREE.LinearFilter;
    made.minFilter = THREE.LinearMipmapLinearFilter;
    made.generateMipmaps = true;
    made.anisotropy = sharpness;
    made.needsUpdate = true;
    return made;
  };
  return { normalMap: texture(bumps), map: color ? texture(color) : null };
}
