/** The gradients and see-through tones hilts are shaded with. */

export type Stop = readonly [at: number, color: string, opacity?: number];

export type PatternKind = 'lines' | 'grain' | 'weave';

export interface Paint {
  /** Across the hilt, along it, like a dome, or a pattern that repeats: fine lines round the hilt, wood, carbon fiber. */
  kind: 'across' | 'along' | 'dome' | PatternKind;
  stops: ReadonlyArray<Stop>;
}

const OVERLAYS = {
  /** On something that bulges, like a ring. */
  round: { kind: 'along', stops: [[0, '#000', 0.4], [0.16, '#fff', 0.1], [0.34, '#fff', 0.4], [0.52, '#fff', 0], [0.72, '#000', 0.24], [1, '#000', 0.66]] },
  /** On something that curves inward. */
  hollow: { kind: 'along', stops: [[0, '#000', 0.5], [0.35, '#000', 0.26], [0.62, '#fff', 0], [0.86, '#fff', 0.28], [1, '#fff', 0.08]] },
  /** On an end that is rounded off. */
  end: { kind: 'along', stops: [[0, '#fff', 0], [0.3, '#fff', 0.14], [0.55, '#fff', 0], [0.8, '#000', 0.3], [1, '#000', 0.66]] },
  /** The shadow a wider part throws on the next. */
  under: { kind: 'along', stops: [[0, '#000', 0.72], [0.4, '#000', 0.34], [1, '#000', 0]] },
  /** An edge that catches the light. */
  glint: { kind: 'across', stops: [[0, '#fff', 0.06], [0.16, '#fff', 0.3], [0.3, '#fff', 0.95], [0.44, '#fff', 0.34], [0.68, '#fff', 0.08], [0.9, '#fff', 0.26], [1, '#fff', 0.04]] },
  dome: { kind: 'dome', stops: [[0, '#fff', 0.8], [0.22, '#fff', 0.28], [0.5, '#fff', 0], [0.78, '#000', 0.28], [1, '#000', 0.62]] },
  plate: { kind: 'along', stops: [[0, '#fff', 0.42], [0.12, '#fff', 0.16], [0.55, '#000', 0.04], [1, '#000', 0.34]] },
  brushed: { kind: 'lines', stops: [] },
  wood: { kind: 'grain', stops: [] },
  carbon: { kind: 'weave', stops: [] },
} satisfies Record<string, Paint>;

export type OverlayName = keyof typeof OVERLAYS;
export const overlayPaint = (name: OverlayName): Paint => OVERLAYS[name];

/**
 * Flat tones laid over the metal, in the order they are drawn. Everything in
 * one tone is one path, which keeps a hilt cheap.
 */
export const TONES = {
  facingDown: { fill: '#000', opacity: 0.26 },
  facingUp: { fill: '#fff', opacity: 0.13 },
  shade: { fill: '#000', opacity: 0.2 },
  stain: { fill: '#1a120a', opacity: 0.2 },
  scratch: { fill: '#f4efe6', opacity: 0.34 },
  fold: { fill: '#000', opacity: 0.16 },
  crease: { fill: '#000', opacity: 0.5 },
  ridge: { fill: '#fff', opacity: 0.2 },
  trackShadow: { fill: '#000', opacity: 0.45 },
  trackLit: { fill: '#3a3d42' },
  track: { fill: '#26282c' },
  trackDim: { fill: '#111214' },
  trackEdge: { fill: '#fff', opacity: 0.26 },
  rim: { fill: '#fff', opacity: 0.55 },
  hole: { fill: '#08090b', opacity: 0.93 },
  lip: { fill: '#fff', opacity: 0.22 },
  seam: { fill: '#000', opacity: 0.6 },
  glint: { fill: '@glint', opacity: 0.75 },
} satisfies Record<string, { fill: string; opacity?: number }>;

export type Tone = keyof typeof TONES;
export const TONE_ORDER = Object.keys(TONES) as Tone[];
/** These go under rings and straps; the rest goes over them. */
export const TONES_BELOW: ReadonlySet<Tone> = new Set<Tone>(['facingDown', 'facingUp', 'shade']);
