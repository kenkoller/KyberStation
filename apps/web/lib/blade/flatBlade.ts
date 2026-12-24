// What a flat blade looks like: its outline, and the cover on its sides that
// keeps the light in. What is sold and built, with sources, is in
// docs/research/BLADES_ON_THE_MARKET.md, "Covers on flat blades".
//
// Sizes are in half widths of the blade: `u` along it from the hilt, `v`
// across it, from -1 (its back) to 1 (its cutting edge). The 2D picture, the
// 3D plates and the small pictures in the settings are all made from this.

export type OutlineId = 'slant' | 'straight' | 'curved' | 'point';
export type CoverId = 'none' | 'middle' | 'edge' | 'lightning' | 'back' | 'cutouts' | 'base';
export type CoverColorId = 'black' | 'dark' | 'silver' | 'white';

export interface FlatBlade {
  outline: OutlineId;
  cover: CoverId;
  /** How much of the blade is covered, 0-1. What it measures depends on the cover. */
  coverAmount: number;
  coverColor: CoverColorId;
}

type Edges = readonly [back: number, edge: number];
export type Point = readonly [u: number, v: number];

// ─── Outlines ───

export interface FlatOutline {
  id: OutlineId;
  label: string;
  /** From where the blade starts to narrow to its end. */
  taper: number;
  /** Its two edges, `t` of the way from there to the end (0-1). */
  edges: (t: number) => Edges;
  /** How far the end stands above the hilt's line. */
  rise: number;
}

/** Where the slanted end turns into the short cut at the very end. */
const CUT = 0.94;
const swordEnd = (t: number): Edges => [-1, 2 * Math.max(0, 1 - t * t) ** 0.8 - 1];

// Shops publish no measurements of these ends: the shapes are read off their photos.
export const FLAT_OUTLINES: readonly FlatOutline[] = [
  { id: 'slant', label: 'Straight, slanted end', taper: 7, rise: 0, edges: (t) => [-1, t < CUT ? 1 - (1.1 * t) / CUT : -0.1 - (0.9 * (t - CUT)) / (1 - CUT)] },
  { id: 'straight', label: 'Straight, sword tip', taper: 3.2, rise: 0, edges: swordEnd },
  { id: 'curved', label: 'Curved, like a katana', taper: 3.2, rise: 2.4, edges: swordEnd },
  { id: 'point', label: 'Two edges and a point', taper: 4.5, rise: 0, edges: (t) => [t ** 1.4 - 1, 1 - t ** 1.4] },
];

export const flatOutline = (id: OutlineId): FlatOutline => FLAT_OUTLINES.find((o) => o.id === id) ?? FLAT_OUTLINES[0]!;

/** How far the blade has left the hilt's line at `u`. Up is negative, as across the blade. */
export const bendAt = (u: number, length: number, outline: OutlineId): number =>
  -flatOutline(outline).rise * Math.max(0, u / length) ** 2;

/** Both edges at `u`. Null past the end. */
export function flatEdges(u: number, length: number, outline: OutlineId): Edges | null {
  if (u >= length) return null;
  const { taper, edges } = flatOutline(outline);
  const reach = Math.min(taper, length);
  const t = (u - length + reach) / reach;
  const [back, edge] = t > 0 ? edges(t) : [-1, 1];
  const bend = bendAt(u, length, outline);
  return [back + bend, edge + bend];
}

/** Places along the blade to draw its outline from: closer together where it narrows. */
export function flatSteps(length: number, outline: OutlineId): number[] {
  const reach = Math.min(flatOutline(outline).taper, length);
  const body = Math.max(1, Math.ceil((length - reach) / 0.5));
  const end = 48;
  return [
    ...Array.from({ length: body }, (_, i) => ((length - reach) * i) / body),
    ...Array.from({ length: end }, (_, i) => length - reach + (reach * i) / end),
    length - reach * 1e-3,
  ];
}

// ─── Covers ───

export interface FlatCover {
  id: CoverId;
  label: string;
  about: string;
  /** It goes round an edge of the blade too, instead of lying on its two sides. */
  wraps?: true;
  amount?: { label: string; min: number; max: number; usual: number };
}

const width = (usual: number) => ({ label: 'How much of the width is covered', min: 0.3, max: 0.9, usual });

export const FLAT_COVERS: readonly FlatCover[] = [
  { id: 'none', label: 'No cover', about: 'The whole blade glows' },
  { id: 'middle', label: 'Covered middle', about: 'An even line of light all around', amount: width(0.8) },
  { id: 'edge', label: 'Wide edge', about: 'A thin line along the back, a wide one along the edge', amount: width(0.72) },
  { id: 'lightning', label: 'Lightning', about: 'Light branches into the covered middle', amount: width(0.72) },
  { id: 'back', label: 'Covered back', about: 'Only the cutting edge glows', wraps: true, amount: width(0.65) },
  { id: 'cutouts', label: 'Cut-outs', about: 'Light comes only through the openings', wraps: true, amount: { label: 'How much of the width is covered', min: 0.3, max: 0.85, usual: 0.6 } },
  { id: 'base', label: 'Covered near the hilt', about: 'The rest of the blade glows', wraps: true, amount: { label: 'How far up the blade it goes', min: 0.05, max: 0.5, usual: 0.15 } },
];

export const flatCover = (id: CoverId): FlatCover => FLAT_COVERS.find((c) => c.id === id) ?? FLAT_COVERS[0]!;

export interface CoverColor {
  id: CoverColorId;
  label: string;
  /** Its color in a lit room, sRGB. */
  rgb: readonly [number, number, number];
  /** How much of the blade's own light it gives back. */
  reflects: number;
  metal: boolean;
}

export const COVER_COLORS: readonly CoverColor[] = [
  { id: 'black', label: 'Black', rgb: [24, 25, 28], reflects: 0.05, metal: false },
  { id: 'dark', label: 'Dark metal', rgb: [74, 78, 85], reflects: 0.14, metal: true },
  { id: 'silver', label: 'Silver', rgb: [168, 173, 181], reflects: 0.4, metal: true },
  { id: 'white', label: 'White', rgb: [212, 213, 215], reflects: 0.55, metal: false },
];

export const coverColor = (id: CoverColorId): CoverColor => COVER_COLORS.find((c) => c.id === id) ?? COVER_COLORS[0]!;

export const USUAL_FLAT: FlatBlade = { outline: 'slant', cover: 'none', coverAmount: 0.8, coverColor: 'black' };

/** Another cover starts at its own usual size. */
export const pickCover = (cover: CoverId): Pick<FlatBlade, 'cover' | 'coverAmount'> =>
  ({ cover, coverAmount: flatCover(cover).amount?.usual ?? USUAL_FLAT.coverAmount });

/** Saved choices, with anything missing or no longer offered set to the usual. */
export function readFlatBlade(saved: Partial<Record<keyof FlatBlade, unknown>>): FlatBlade {
  const pick = <T>(list: ReadonlyArray<{ id: T }>, id: unknown, usual: T): T => list.find((x) => x.id === id)?.id ?? usual;
  const cover = pick(FLAT_COVERS, saved.cover, USUAL_FLAT.cover);
  const { min, max, usual } = flatCover(cover).amount ?? { min: 0, max: 1, usual: USUAL_FLAT.coverAmount };
  const amount = saved.coverAmount;
  return {
    outline: pick(FLAT_OUTLINES, saved.outline, USUAL_FLAT.outline),
    cover,
    coverAmount: typeof amount === 'number' && Number.isFinite(amount) ? Math.min(max, Math.max(min, amount)) : usual,
    coverColor: pick(COVER_COLORS, saved.coverColor, USUAL_FLAT.coverColor),
  };
}

// ─── Where the cover is ───

export interface CoverShape {
  outer: Point[];
  /** Openings in it. */
  holes: Point[][];
}

/** How far a cover that wraps an edge stands out over it. */
export const COVER_THICKNESS = 0.06;

/** Always the same numbers, so the lightning doesn't move. */
const scatter = (i: number): number => {
  const x = Math.sin(i * 127.1 + 3.7) * 43758.5453;
  return x - Math.floor(x);
};

/** The cover on a blade of this length, or null without one. */
export function coverShape({ outline, cover, coverAmount }: FlatBlade, length: number): CoverShape | null {
  const steps = flatSteps(length, outline);
  const edges = steps.map((u) => flatEdges(u, length, outline)!);
  const over = COVER_THICKNESS;

  if (cover === 'none') return null;

  if (cover === 'base') {
    // Cut off at a slant, like the collar the blade is held in.
    const end = length * coverAmount;
    const at = (u: number) => flatEdges(u, length, outline)!;
    const long = Math.min(end + 0.7, length * 0.95);
    const short = Math.max(0.2, end - 0.7);
    const back = steps.filter((u) => u < long);
    const edge = steps.filter((u) => u < short).reverse();
    return {
      outer: [
        ...back.map((u): Point => [u, at(u)[0] - over]), [long, at(long)[0] - over],
        [short, at(short)[1] + over], ...edge.map((u): Point => [u, at(u)[1] + over]),
      ],
      holes: [],
    };
  }

  if (cover === 'cutouts') {
    const outer: Point[] = [
      ...edges.map(([back], i): Point => [steps[i]!, back - over]),
      ...edges.map(([, edge], i): Point => [steps[i]!, edge + over]).reverse(),
    ];
    const half = 1 - coverAmount;
    const middle = (u: number) => {
      const [back, edge] = flatEdges(u, length, outline)!;
      return (back + edge) / 2;
    };
    const holes: Point[][] = [];
    // A long opening and a small one, in turns, as far as the blade is wide enough.
    for (let u = 1.6, i = 0; ; i++) {
      const long = i % 2 === 0 ? 1.4 : 0.4;
      const high = long > 1 ? half : half * 0.75;
      const shoulder = long > 1 ? long - high * 0.8 : 0;
      const end = flatEdges(u + 2 * long + 0.3, length, outline);
      if (!end || (end[1] - end[0]) / 2 < high + 0.15) break;
      const at = u + long;
      const corners: Point[] = shoulder > 0
        ? [[-long, 0], [-shoulder, -high], [shoulder, -high], [long, 0], [shoulder, high], [-shoulder, high]]
        : [[-long, 0], [0, -high], [long, 0], [0, high]];
      holes.push(corners.map(([du, dv]): Point => [at + du, middle(at + du) + dv]));
      u += 2 * long + 0.45;
    }
    return { outer, holes };
  }

  // What stays open along the back and along the cutting edge.
  const open = 2 * (1 - coverAmount);
  const alongBack = cover === 'back' ? 0 : open * (cover === 'middle' ? 0.5 : 0.2);
  const alongEdge = open - alongBack;
  /** The line at a fixed distance inside an edge, measured straight across it. */
  const inside = (side: 0 | 1, distance: number, u: number, i: number): number => {
    if (distance === 0) return edges[i]![side] - over;
    const inward = side === 0 ? 1 : -1;
    let line = -Infinity;
    edges.forEach((edge, j) => {
      const away = steps[j]! - u;
      if (Math.abs(away) < distance) line = Math.max(line, inward * edge[side] + Math.sqrt(distance ** 2 - away ** 2));
    });
    return inward * line;
  };
  const top: Point[] = [];
  const bottom: Point[] = [];
  for (let i = 0; i < steps.length; i++) {
    const u = steps[i]!;
    const from = inside(0, alongBack, u, i);
    const to = inside(1, alongEdge, u, i);
    if (to - from < 0.02) break;
    top.push([u, from]);
    bottom.push([u, to]);
  }
  if (top.length < 2) return null;
  return { outer: [...top, ...(cover === 'lightning' ? withLightning(top, bottom) : bottom).reverse()], holes: [] };
}

/** The lower side of a cover with bolts of light cut into it. Each runs toward the tip in a zigzag and has a branch. */
function withLightning(top: readonly Point[], bottom: readonly Point[]): Point[] {
  const at = (line: readonly Point[], u: number): number => {
    const i = Math.max(1, line.findIndex((p) => p[0] >= u));
    const [a, b] = [line[i - 1]!, line[i]!];
    return a[1] + ((b[1] - a[1]) * (u - a[0])) / Math.max(1e-6, b[0] - a[0]);
  };
  const last = bottom[bottom.length - 1]![0];
  const line: Point[] = [];
  let next = 0;
  let u = 1;
  for (let i = 0; ; i++) {
    const wanted = 0.62 + 0.75 * scatter(i);
    const long = wanted * (0.95 + 0.6 * scatter(i + 90));
    const end = u + long * 1.3;
    if (end > last) break;
    const high = Math.min(wanted, (at(bottom, end) - at(top, end)) * 0.88);
    if (high < 0.3) break;
    const foot = 0.13;
    while (next < bottom.length && bottom[next]![0] < u - foot) line.push(bottom[next++]!);
    while (next < bottom.length && bottom[next]![0] <= u + foot) next++;
    // Along the bolt and up it, as shares of its size, then half its thickness there.
    const bolt = (along: number, up: number, du = 0, dv = 0): Point => [u + long * along + du, at(bottom, u + long * along) - high * up + dv];
    line.push(
      bolt(0, 0, -foot), bolt(0.4, 0.36, -0.05, -0.05), bolt(0.33, 0.55, -0.04, -0.02), bolt(1, 1),
      bolt(0.33, 0.55, 0.06, 0.05), bolt(0.4, 0.36, 0.07, 0),
      // The branch.
      bolt(0.85, 0.42, 0, -0.03), bolt(1.25, 0.7), bolt(0.85, 0.42, 0.02, 0.04), bolt(0.4, 0.36, 0.05, 0.07), bolt(0, 0, foot),
    );
    u += long + 0.35 + 0.7 * scatter(i + 130);
  }
  return [...line, ...bottom.slice(next)];
}
