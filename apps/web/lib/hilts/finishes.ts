/**
 * What metal, leather and rubber look like on something round: how light each
 * strip is from one side to the other. The light comes from the left of an
 * upright hilt, which is the top of one that lies down.
 */

import { facetEdges } from './forms';

export type FinishId =
  | 'steel' | 'brushed' | 'gunmetal' | 'black' | 'brass' | 'copper' | 'gold' | 'white' | 'weathered';

/** Position 0-1 across, and how much white (above 0) or black (below 0) is mixed in. */
type Curve = ReadonlyArray<readonly [at: number, tone: number]>;

const CURVES = {
  /** Mirror-like: a sharp highlight next to a dark reflection, and light from behind on the far edge. */
  polished: [
    [0, -0.8], [0.035, -0.45], [0.08, 0.1], [0.13, -0.22], [0.2, 0.18], [0.265, 0.9], [0.315, 0.96], [0.36, 0.5],
    [0.46, 0.06], [0.58, -0.4], [0.7, -0.68], [0.8, -0.74], [0.88, -0.42], [0.94, -0.2], [0.975, -0.5], [1, -0.82],
  ],
  brushed: [
    [0, -0.72], [0.06, -0.4], [0.17, 0.02], [0.27, 0.48], [0.33, 0.52], [0.42, 0.22], [0.56, -0.12], [0.72, -0.46],
    [0.86, -0.58], [0.94, -0.42], [1, -0.76],
  ],
  satin: [
    [0, -0.55], [0.05, -0.1], [0.14, 0.04], [0.25, 0.34], [0.31, 0.38], [0.4, 0.16], [0.56, -0.1], [0.74, -0.42],
    [0.86, -0.46], [0.94, 0.02], [0.975, -0.05], [1, -0.6],
  ],
  /** Old steel: the shine is gone in patches. */
  worn: [
    [0, -0.78], [0.06, -0.42], [0.13, -0.18], [0.22, 0.16], [0.28, 0.5], [0.32, 0.42], [0.38, 0.12], [0.46, 0.04], [0.52, -0.16],
    [0.66, -0.46], [0.8, -0.66], [0.92, -0.4], [1, -0.8],
  ],
  /** White paint: mostly light, with a soft gray shade. */
  coat: [
    [0, -0.52], [0.07, -0.24], [0.18, 0.1], [0.28, 0.75], [0.34, 0.75], [0.46, 0.1], [0.62, -0.12], [0.78, -0.34],
    [0.9, -0.44], [0.96, -0.32], [1, -0.58],
  ],
  /** Leather and rubber: no shine. */
  matte: [
    [0, -0.68], [0.1, -0.3], [0.24, 0.07], [0.32, 0.11], [0.45, 0], [0.65, -0.28], [0.85, -0.56], [1, -0.76],
  ],
} satisfies Record<string, Curve>;

export type Sheen = keyof typeof CURVES;

export interface Finish {
  id: FinishId;
  label: string;
  color: string;
  sheen: Sheen;
  /** Fine lines round the hilt, or scratches and stains. Only drawn large. */
  marks?: 'brushed' | 'worn';
}

export const FINISHES: readonly Finish[] = [
  { id: 'steel', label: 'Polished steel', color: '#a9b1b9', sheen: 'polished' },
  { id: 'brushed', label: 'Brushed aluminum', color: '#a3a8ad', sheen: 'brushed', marks: 'brushed' },
  { id: 'gunmetal', label: 'Gunmetal', color: '#545c66', sheen: 'polished' },
  { id: 'black', label: 'Black', color: '#2a2e33', sheen: 'satin' },
  { id: 'white', label: 'White', color: '#d6d9dc', sheen: 'coat' },
  { id: 'weathered', label: 'Weathered', color: '#7f7a72', sheen: 'worn', marks: 'worn' },
  { id: 'brass', label: 'Brass', color: '#b08d45', sheen: 'polished' },
  { id: 'copper', label: 'Copper', color: '#ae6440', sheen: 'polished' },
  { id: 'gold', label: 'Gold', color: '#d3a02f', sheen: 'polished' },
];

export const finishOf = (id: string | undefined): Finish => FINISHES.find((f) => f.id === id) ?? FINISHES[0]!;

/** Metals and anodized colors for clamps, bands and buttons. */
export const ACCENTS: ReadonlyArray<{ color: string; label: string }> = [
  { color: '#b08d45', label: 'Brass' },
  { color: '#d3a02f', label: 'Gold' },
  { color: '#ae6440', label: 'Copper' },
  { color: '#a9b1b9', label: 'Steel' },
  { color: '#2a2d31', label: 'Black' },
  { color: '#9e2028', label: 'Red' },
  { color: '#23549c', label: 'Blue' },
  { color: '#2b7a4b', label: 'Green' },
  { color: '#6a3a9a', label: 'Purple' },
];

export const WRAPS: ReadonlyArray<{ color: string; label: string }> = [
  { color: '#232427', label: 'Black' },
  { color: '#4a3220', label: 'Dark brown' },
  { color: '#8a5a33', label: 'Tan' },
  { color: '#5f6469', label: 'Gray' },
  { color: '#c9bfa9', label: 'Cream' },
  { color: '#6e1f22', label: 'Dark red' },
  { color: '#253a5c', label: 'Navy' },
  { color: '#3a4a33', label: 'Olive' },
];

export const USUAL_ACCENT = ACCENTS[0]!.color;
export const USUAL_WRAP = WRAPS[0]!.color;

export const isHexColor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

/** `tone` above 0 mixes in white, below 0 black. Takes `#rrggbb` and `rgb(r, g, b)`. */
export function shade(color: string, tone: number): string {
  const parts = color.startsWith('#')
    ? [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))
    : (color.match(/\d+/g) ?? ['128', '128', '128']).slice(0, 3).map(Number);
  const to = tone > 0 ? 255 : 0;
  return `#${parts.map((c) => Math.round(c + (to - c) * Math.abs(tone)).toString(16).padStart(2, '0')).join('')}`;
}

export const shadeStops = (color: string, sheen: Sheen): Array<[at: number, color: string]> =>
  CURVES[sheen].map(([at, tone]) => [at, shade(color, tone)]);

/** The same metal with flat sides: each has about one shade, from where it faces. */
export function facetStops(color: string, sheen: Sheen, count: number): Array<[at: number, color: string]> {
  const curve = CURVES[sheen];
  const tone = (at: number) => {
    const i = Math.max(1, curve.findIndex(([x]) => x >= at));
    const [[x0, t0], [x1, t1]] = [curve[i - 1]!, curve[i]!];
    return t0 + ((t1 - t0) * (at - x0)) / (x1 - x0);
  };
  const edges = facetEdges(count);
  const [wide, step] = [edges.at(-1)!, Math.PI / count];
  return edges.slice(1).flatMap((to, i) => {
    const from = edges[i]!;
    const faces = (Math.asin(from) + Math.asin(to)) / 2;
    // What a flat side mirrors is the middle of what a round one would there.
    const near = [-0.5, 0, 0.5].map((k) => tone((1 + Math.sin(faces + k * step)) / 2));
    const middle = near.reduce((sum, t) => sum + t, 0) / near.length - 0.24 * Math.sin(faces);
    const at = (x: number) => (1 + x / wide) / 2;
    return [[at(from), shade(color, Math.min(0.9, middle + 0.1))], [at(to), shade(color, Math.max(-0.9, middle - 0.08))]] as Array<[number, string]>;
  });
}
