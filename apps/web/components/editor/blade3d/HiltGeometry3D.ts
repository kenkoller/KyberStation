// The hilt as solids, from the same sections and fittings as the drawing in
// `lib/hilts/draw.ts`, on the blade's scale. Its middle is the Y axis, the
// blade comes out at 0 and the hilt goes down from there. The side with the
// buttons looks at +Z. Seen from there, both show the same.

import * as THREE from 'three';
import { INCH_3D } from './BladeGeometry';
import { Skin, after, outside, type Frame, type Point } from './hiltMesh';
import { PATTERNS, type PatternId } from './hiltPatterns';
import { composeHilt } from '@/lib/hilts/composer';
import { USUAL_ACCENT, USUAL_WRAP, finishOf, type Sheen } from '@/lib/hilts/finishes';
import {
  RIB_SHARE, SCREEN_BARS, TRACK_OUT, chainLinks, clawAt, fluteHalf, fluteInset, outlineAt, round360, slotInset, steps, trackHalf, trackInset, zigzag,
} from '@/lib/hilts/forms';
import { UNITS_PER_INCH, type Fitting, type HiltDesign, type PartPlacement, type Section, type Surface } from '@/lib/hilts/types';

const UNIT = INCH_3D / UNITS_PER_INCH;
/** Faces round a plain section. */
const AROUND = 56;

/** What light does on each kind of surface. */
const SHINE: Record<Sheen, { metalness: number; roughness: number }> = {
  polished: { metalness: 0.95, roughness: 0.2 },
  brushed: { metalness: 0.9, roughness: 0.36 },
  satin: { metalness: 0.65, roughness: 0.42 },
  worn: { metalness: 0.8, roughness: 0.5 },
  coat: { metalness: 0.05, roughness: 0.35 },
  matte: { metalness: 0, roughness: 0.8 },
};

export interface Look {
  color: string;
  metalness: number;
  roughness: number;
  /** Too fine to build: a picture of bumps, and of color where it has any. */
  pattern?: PatternId;
  /** `crystal` shines in the color of the crystal chamber, `light` in its own. */
  glow?: 'crystal' | 'light';
}

export interface HiltSolid extends Look {
  geometry: THREE.BufferGeometry;
  /** No two solids of a hilt have the same. */
  material: string;
}

const look = (color: string, sheen: Sheen, more: Partial<Look> = {}): Look => ({ color, ...SHINE[sheen], ...more });

/** Metal takes its light from the room, and most of that is dark. A dark metal gets more color to look as it does flat. */
function lit(color: string): string {
  const parts = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const more = 1 + 0.7 * (1 - Math.max(...parts) / 255);
  return `#${parts.map((c) => Math.min(255, Math.round(c * more)).toString(16).padStart(2, '0')).join('')}`;
}
const DARK = look('#17191c', 'satin');
/** Reflects next to nothing: the inside of an opening. */
const HOLLOW = look('#0c0d0f', 'matte', { metalness: 1, roughness: 1 });
const RUBBER = look('#26282c', 'matte');
const GLASS = look('#07080b', 'coat', { roughness: 0.08 });
const CRYSTAL = look('#3c454e', 'coat', { roughness: 0.14, glow: 'crystal' });
/** The walls round a crystal, which it shines on. */
const LIT_WALL: Look = { ...HOLLOW, glow: 'crystal' };

const rad = (degrees: number) => (degrees * Math.PI) / 180;
const deg = (radians: number) => (radians * 180) / Math.PI;
const between = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Half the width of the opening the blade goes in. A 1 inch blade just fits. */
const BORE = 12.2;
const BORE_DEPTH = 12;

/** A corner of a turned shape: how far from the middle, how far down (or out), how dark. */
type Corner = readonly [r: number, at: number, shade?: number];

/** What a section meets at one end. */
interface End {
  /** Half the width of the neighbor there. */
  r: number;
  /** Something else begins: another part, another metal. */
  seam?: boolean;
  /** A blade goes in here, this deep. */
  open?: number;
}

interface Placed {
  s: Section;
  p: PartPlacement;
  windows: Array<Extract<Fitting, { kind: 'window' }>>;
}

/** The narrowest a section is at one of its ends. Anything wider next to it shows its edge. */
function endRadius({ s, windows }: Placed, wide: number, end: 'top' | 'bottom'): number {
  if (windows.some((w) => w.style === 'cage')) return 0;
  const r = (end === 'top' ? s.r : s.r2 ?? s.r) * wide;
  if (s.form === 'bead') return outlineAt(s, r, r, 0)[0];
  switch (s.cut?.kind) {
    case 'facets': return r * Math.cos(Math.PI / s.cut.count);
    case 'ribs': return end === 'bottom' ? r - s.cut.depth : r;
    case 'bars': return s.cut.core * wide;
    default: return r;
  }
}

/** The opening goes in as far as the hilt is wide enough to hide it. */
function boreDepth(from: Placed[], wide: number): number {
  let deep = 0;
  for (const placed of from) {
    if (deep >= BORE_DEPTH || Math.min(endRadius(placed, wide, 'top'), endRadius(placed, wide, 'bottom')) < BORE * wide * 0.9) break;
    deep += placed.s.h;
  }
  return between(deep, 1, BORE_DEPTH);
}

class Builder {
  private skins = new Map<string, { skin: Skin; look: Look }>();
  /** Where the next section starts, and which way it goes. */
  private place = new THREE.Matrix4();

  constructor(private design: HiltDesign, private wide: number) {}

  solids(): HiltSolid[] {
    return [...this.skins].map(([material, { skin, look }]) => ({ ...look, material, geometry: skin.geometry() }));
  }

  hilt(placements: PartPlacement[]) {
    const all: Placed[] = placements.flatMap((p) => {
      let from = 0;
      return p.part.sections.map((s) => {
        const windows = p.part.fittings.flatMap((f) => (f.kind === 'window' && f.at > from && f.at <= from + s.h ? [{ ...f, at: f.at - from }] : []));
        from += s.h;
        return { s, p, windows };
      });
    });
    const starts = this.run(all, this.wide, { r: 0, open: boreDepth(all, this.wide) },
      { r: 0, open: all.at(-1)?.s.open && boreDepth([...all].reverse(), this.wide) });
    let i = 0;
    for (const p of placements) {
      const mine = p.part.sections.map((s) => ({ s, place: starts[i++]! }));
      for (const f of p.part.fittings) this.onPart(f, p, mine);
    }
  }

  // ─── Surfaces ───

  private surface(on: Surface, p: PartPlacement): Look {
    switch (on) {
      case 'bright': return look(finishOf('steel').color, 'polished');
      case 'dark': return DARK;
      case 'wrap': return look(this.design.wrap ?? USUAL_WRAP, 'matte', { pattern: 'leather' });
      case 'accent': return look(p.accentColor ?? this.design.accent ?? USUAL_ACCENT, 'polished');
      case 'body': {
        const { color, sheen, marks } = finishOf(p.finish ?? this.design.finish);
        return look(lit(color), sheen, { pattern: marks });
      }
    }
  }

  private skin(of: Look): Skin {
    const name = `${of.color} ${of.metalness} ${of.roughness} ${of.pattern ?? ''} ${of.glow ?? ''}`;
    let known = this.skins.get(name);
    if (!known) this.skins.set(name, (known = { skin: new Skin(UNIT), look: of }));
    return known.skin;
  }

  // ─── Turned shapes ───

  /** Turned about the Y axis, from the first corner down to the last. */
  private turned(of: Look, frame: Frame, r: number, corners: readonly Corner[], cols = AROUND) {
    const tile = of.pattern && PATTERNS[of.pattern].tile;
    const times = tile ? Math.max(1, Math.round((2 * Math.PI * r) / tile)) : 0;
    this.skin(of).sheet(frame, {
      cols, rows: corners.length - 1, closed: true, round: true,
      point: (c, row, out) => {
        const [radius, down, shade = 1] = corners[row]!;
        const a = (2 * Math.PI * c) / cols - Math.PI;
        out.x = c === cols ? 0 : radius * Math.sin(a);
        out.z = radius * (c === cols ? -1 : Math.cos(a));
        out.y = -down;
        out.shade = shade;
        if (tile) {
          out.u = (c / cols) * times;
          out.v = down / tile;
        }
      },
    });
  }

  /** Turned about the Z axis of a frame: buttons, knobs, screws. From the middle of its top outward and down. */
  private knob(of: Look, frame: Frame, corners: readonly Corner[], cols = 20, teeth = 0) {
    this.skin(of).sheet(frame, {
      cols, rows: corners.length - 1, closed: true,
      point: (c, row, out) => {
        const [radius, z, shade = 1] = corners[row]!;
        const a = (2 * Math.PI * (c % cols)) / cols;
        const r = teeth && row > 1 && c % 2 ? radius - teeth : radius;
        out.x = r * Math.cos(a);
        out.y = r * Math.sin(a);
        out.z = z;
        out.shade = shade;
      },
    });
  }

  /** A flat shape with this outline (counterclockwise, seen from +Z), as thick as from `z0` to `z1`, with its edges broken. */
  private slab(of: Look, frame: Frame, outline: ReadonlyArray<readonly [x: number, y: number]>, z0: number, z1: number, edge = 0.4, shade = 1) {
    const middle = outline.reduce((sum, [x, y]) => [sum[0]! + x / outline.length, sum[1]! + y / outline.length], [0, 0]);
    const [w, h] = [0, 1].map((k) => Math.max(...outline.map((q) => Math.abs(q[k]! - middle[k]!)))) as [number, number];
    // How far each row is from the middle, and at what height.
    const rows: Array<[grow: number, z: number]> = [[0, z1], [-edge, z1], [0, z1 - edge], [0, z0 + edge], [-edge, z0], [0, z0]];
    this.skin(of).sheet(frame, {
      cols: outline.length, rows: 5, closed: true,
      point: (c, row, out) => {
        const [x, y] = outline[c % outline.length]!;
        const [grow, z] = rows[row]!;
        const flat = row === 0 || row === 5;
        out.x = flat ? middle[0]! : middle[0]! + (x - middle[0]!) * (1 + grow / w);
        out.y = flat ? middle[1]! : middle[1]! + (y - middle[1]!) * (1 + grow / h);
        out.z = z;
        out.shade = shade;
      },
    });
  }

  /** A round rod through these points. */
  private rod(of: Look, frame: Frame, points: ReadonlyArray<readonly [x: number, y: number, z: number]>, r: number, { closed = false, cols = 8 } = {}) {
    const n = points.length;
    const at = points.map((p) => new THREE.Vector3(...p));
    const ways = at.map((_, i) => {
      const [a, b] = closed ? [at[(i + n - 1) % n]!, at[(i + 1) % n]!] : [at[Math.max(0, i - 1)]!, at[Math.min(n - 1, i + 1)]!];
      return b.clone().sub(a).normalize();
    });
    // Rounded ends: two smaller rings before the first and after the last point.
    const ends = closed ? [] : [[0, 0.9], [0.7, 0.6]];
    const rings: Array<{ i: number; r: number; on: number }> = [
      ...ends.map(([size, on]) => ({ i: 0, r: r * size!, on: -r * on! })),
      ...at.map((_, i) => ({ i, r, on: 0 })),
      ...(closed ? [{ i: 0, r, on: 0 }] : ends.map(([size, on]) => ({ i: n - 1, r: r * size!, on: r * on! })).reverse()),
    ];
    const [side, up, across] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 0, 1)];
    this.skin(of).sheet(frame, {
      cols, rows: rings.length - 1, closed: true,
      point: (c, row, out) => {
        const ring = rings[row]!;
        const way = ways[ring.i]!;
        side.copy(across).addScaledVector(way, -across.dot(way));
        if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
        side.normalize();
        up.crossVectors(side, way);
        const a = (2 * Math.PI * (c % cols)) / cols;
        const [cos, sin] = [Math.cos(a) * ring.r, Math.sin(a) * ring.r];
        const p = at[ring.i]!;
        out.x = p.x + side.x * cos + up.x * sin + way.x * ring.on;
        out.y = p.y + side.y * cos + up.y * sin + way.y * ring.on;
        out.z = p.z + side.z * cos + up.z * sin + way.z * ring.on;
      },
    });
  }

  // ─── Sections ───

  /** Sections one after the other. Says where each of them starts. */
  private run(all: Placed[], wide: number, top: End, bottom: End): Frame[] {
    return all.map((now, i) => {
      const { s, p } = now;
      const [before, next] = [all[i - 1], all[i + 1]];
      const seam = (other: Placed) => other.p !== p || (other.s.on ?? 'body') !== (s.on ?? 'body');
      const frame: Frame = { place: this.place.clone(), bend: s.bend ? { turn: rad(s.bend), h: s.h } : undefined };
      this.section(now, wide, frame,
        before ? { r: endRadius(before, wide, 'bottom'), seam: seam(before) } : top,
        next ? { r: endRadius(next, wide, 'top'), seam: seam(next) } : bottom);
      this.place = after(frame, s.h);
      return frame;
    });
  }

  private section(now: Placed, wide: number, frame: Frame, top: End, bottom: End) {
    const { s, p, windows } = now;
    const [r, r2] = [s.r * wide, (s.r2 ?? s.r) * wide];
    const own = this.surface(s.on ?? 'body', p);
    const c = s.cut;
    const at = (t: number) => r + (r2 - r) * t;

    if (windows.length > 0) return this.windows(windows, own, p, frame, s.h, r, top, bottom);
    switch (c?.kind) {
      case 'rings': {
        const { count, pitch } = steps(s.h, c.every);
        const lines = Array.from({ length: count }, (_, i): Corner[] => {
          const [y, outer] = [(i + 0.5) * pitch, at((i + 0.5) / count)];
          return [[outer, y - 0.5], [outer - 0.7, y - 0.15, 0.2], [outer - 0.7, y + 0.15, 0.2], [outer, y + 0.5]];
        });
        return this.turned(own, frame, r, this.profile(s, r, r2, top, bottom, lines.flat()));
      }
      case 'ribs':
        return this.ribs(s, own, p, frame, r, top, bottom);
      case 'stack': {
        const { count, pitch } = steps(s.h, c.every);
        // Leather from different hides: no two rings next to each other look the same.
        const rings = Array.from({ length: count }, (_, i): Corner[] => {
          const tone = [1, 0.62, 0.84, 0.7][i % 4]!;
          return [[r - 0.7, i * pitch, tone * 0.3], [r - 0.12, i * pitch + 0.35, tone], [r, (i + 0.5) * pitch, tone], [r - 0.12, (i + 1) * pitch - 0.35, tone], [r - 0.7, (i + 1) * pitch, tone * 0.3]];
        });
        return this.turned(own, frame, r, [...this.cap(r - 0.7, top), ...rings.flat(), ...this.cap(r - 0.7, bottom, s.h)]);
      }
      case 'strap': {
        const { pitch } = steps(s.h, c.every, 2);
        return this.wound(own, frame, s.h, r, top, bottom, { every: pitch, shift: (a) => pitch * (0.5 + a / 180), cols: AROUND },
          [[0, 0, 0.3], [0.14, 0.45, 0.85], [0.55, 0.8, 1], [0.86, 1.1, 1], [1, 0.75, 0.6]]);
      }
      case 'spiral':
        return this.wound(own, frame, s.h, r, top, bottom, { every: c.lead / c.count, shift: (a) => (a / 360) * c.lead, cols: AROUND },
          [[0, 0], [0.42, 0], [0.5, -0.9, 0.7], [0.62, -1.9, 0.28], [0.8, -1.9, 0.28], [0.92, -0.9, 0.7], [1, 0]]);
      case 'zigzag':
        return this.wound(own, frame, s.h, r, top, bottom, { every: steps(s.h, c.every).pitch, shift: (a) => zigzag(a, c.count, c.every), cols: c.count * 4 },
          [[0, 0], [0.7, 0], [0.78, -0.8, 0.2], [0.92, -0.8, 0.2], [1, 0]]);
      case 'facets':
        return this.facets(own, frame, s, c.count, r, top, bottom);
      case 'flutes':
        return this.flutes(own, frame, s.h, c.count, r, top, bottom);
      case 'slots':
      case 'holes':
        return this.openings(c, own, c.core ? this.surface(c.core, p) : HOLLOW, frame, s.h, r, wide, top, bottom);
      case 'bars': {
        this.turned(DARK, frame, c.core * wide, [[c.core * wide, 0, 0.35], [c.core * wide, 4, 0.8], [c.core * wide, s.h - 4, 0.8], [c.core * wide, s.h, 0.35]]);
        const half = (c.width * wide) / 2;
        for (const a of round360(c.count)) {
          const [x, z] = [Math.sin(rad(a)) * (r - half), Math.cos(rad(a)) * (r - half)];
          this.rod(own, frame, [[x, 0.4, z], [x, -s.h - 0.4, z]], half, { cols: 12 });
        }
        return;
      }
      case 'slant':
        return this.slant(own, frame, s.h, r, wide, bottom);
      default: {
        this.turned(this.patterned(own, c), frame, r, this.profile(s, r, r2, top, bottom));
        if (c?.kind === 'tracks') this.tracks(s.h, c.count, frame, r);
        if (c?.kind === 'cross') this.straps(this.surface('wrap', p), frame, s.h, c.every, r);
        if (c?.kind === 'studs') {
          const { count, pitch } = steps(s.h, s.h / c.rows);
          for (let row = 0; row < count; row++) {
            for (const a of round360(c.count, row % 2 === 1)) {
              this.knob(own, outside(frame.place, a, (row + 0.5) * pitch, r), [[0, 1.1], [c.size * 0.55, 0.85], [c.size, 0, 0.7], [c.size + 0.4, -0.3, 0.35]], 10);
            }
          }
        }
      }
    }
  }

  private patterned(own: Look, c: Section['cut']): Look {
    switch (c?.kind) {
      case 'knurl': return { ...own, pattern: 'knurl', roughness: own.roughness + 0.08 };
      case 'wood': return { ...own, pattern: 'wood', roughness: 0.55 };
      case 'carbon': return { ...own, pattern: 'carbon', color: '#3c4046', metalness: 0.3, roughness: 0.4 };
      default: return own;
    }
  }

  /** From the middle, or the neighbor, to the edge at one end. Given in the order it is turned. */
  private cap(r: number, end: End, h?: number): Corner[] {
    const down = h ?? 0;
    const corners: Corner[] = [];
    if (end.open) {
      const [bore, deep] = [Math.min(BORE, r - 1.4), h === undefined ? end.open : h - end.open];
      corners.push([0, deep, 0.04], [bore, deep, 0.05], [bore, down, 0.5]);
    } else if (end.r < r - 0.05) {
      corners.push([Math.max(0, end.r - 1), down, 0.4], [Math.min(r - 0.1, end.r + 0.6), down, 0.75]);
    }
    return h === undefined ? corners : corners.reverse();
  }

  /** The outline of a section from one end to the other, with broken edges, and shade where something wider stands next to it. */
  private profile(s: Section, r: number, r2: number, top: End, bottom: End, middle?: Corner[]): Corner[] {
    const parts = s.form ? 10 : s.bend ? Math.ceil(s.h / 5) : 1;
    const line = middle ?? Array.from({ length: parts - 1 }, (_, i) => outlineAt(s, r, r2, (i + 1) / parts));
    const edge = (end: End, t: 0 | 1): Corner[] => {
      const [radius, down] = outlineAt(s, r, r2, t);
      const inward = t === 0 ? 1 : -1;
      const step = end.r - radius;
      if (s.form === 'bead') return [[radius, down, step > 0.3 ? 0.5 : 1]];
      if (step > 0.3) return [[radius, down, 0.38], [radius, down + inward * Math.min(1 + step * 1.4, s.h * 0.45), 1]];
      const wide = step < -0.05 ? Math.min(0.5, s.h * 0.2) : end.seam ? Math.min(0.35, s.h * 0.2) : 0;
      if (wide === 0) return [[radius, down]];
      return [[radius - wide, down, step < -0.05 ? 1 : 0.3], [radius, down + inward * wide]];
    };
    const [first, last] = [edge(top, 0), edge(bottom, 1).reverse()];
    return [...this.cap(first[0]![0], top), ...first, ...line, ...last, ...this.cap(last.at(-1)![0], bottom, s.h)];
  }

  private ribs(s: Section, own: Look, p: PartPlacement, frame: Frame, r: number, top: End, bottom: End) {
    const c = s.cut as Extract<Section['cut'], { kind: 'ribs' }>;
    const { count, pitch } = steps(s.h, c.every);
    const [low, rib] = [r - c.depth, pitch * (c.share ?? RIB_SHARE)];
    const edge = Math.min(0.45, rib * 0.2, c.depth * 0.5);
    const corners = Array.from({ length: count }, (_, i): Corner[] => {
      const y = i * pitch;
      return [[low, y, 0.3], [r - edge, y, 0.8], [r, y + edge], [r, y + rib - edge], [r - edge, y + rib, 0.8], [low, y + rib, 0.3], [low, y + pitch, 0.3]];
    });
    // A curved grip shows another metal between its ribs.
    const gap = s.bend ? this.surface(s.on === 'dark' ? 'accent' : 'dark', p) : null;
    if (!gap) return this.turned(own, frame, r, [...this.cap(r - edge, top), ...corners.flat(), ...this.cap(low, bottom, s.h)]);
    this.turned(own, frame, r, this.cap(r - edge, top).concat(corners[0]!.slice(1, 6)));
    for (const [i, one] of corners.entries()) {
      if (i > 0) this.turned(own, frame, r, one.slice(0, 6));
      this.turned(gap, frame, low, [[low, (i + 1) * pitch - (pitch - rib), 0.4], [low, (i + 1) * pitch, 0.4]]);
    }
  }

  /** A surface whose rows go round the hilt slantwise: straps, twisted grooves, zigzag lines. */
  private wound(own: Look, frame: Frame, h: number, r: number, top: End, bottom: End,
    { every, shift, cols }: { every: number; shift: (angle: number) => number; cols: number }, line: ReadonlyArray<Corner>) {
    const angles = Array.from({ length: cols + 1 }, (_, i) => -180 + (360 * i) / cols);
    const shifts = angles.map(shift);
    const [low, high] = [Math.min(...shifts), Math.max(...shifts)];
    const first = -Math.ceil(high / every) - 1;
    const lines = Math.ceil((h - low) / every) - first + 1;
    const n = line.length - 1;
    const tile = own.pattern ? PATTERNS[own.pattern].tile : 0;
    const times = tile && Math.round((2 * Math.PI * r) / tile);
    const place = (col: number, row: number, out: Point) => {
      const [s, off, shade = 1] = line[row === lines * n ? n : row % n]!;
      const k = first + Math.min(lines - 1, Math.floor(row / n));
      const down = (k + s) * every + shifts[col]!;
      const [sin, cos] = [Math.sin(rad(angles[col]!)), Math.cos(rad(angles[col]!))];
      // What would stick out past the ends falls together into nothing.
      const radius = down < 0 || down > h ? r : r + off;
      out.x = radius * sin;
      out.z = radius * cos;
      out.y = -between(down, 0, h);
      out.shade = shade;
      if (tile) {
        out.u = (col / cols) * times;
        out.v = down / tile;
      }
    };
    this.skin(own).sheet(frame, { cols, rows: lines * n, closed: false, round: true, point: place });
    const lowest = r + Math.min(0, ...line.map((l) => l[1]));
    this.turned(own, frame, r, [...this.cap(r, top), [lowest, 0, 0.5]]);
    this.turned(own, frame, r, [[lowest, h, 0.5], ...this.cap(r, bottom, h)]);
  }

  private facets(own: Look, frame: Frame, s: Section, count: number, r: number, top: End, bottom: End) {
    const flat = r * Math.cos(Math.PI / count);
    const step = 360 / count;
    const corners = this.profile(s, r, r, { ...top, seam: true }, { ...bottom, seam: true });
    const tile = own.pattern ? PATTERNS[own.pattern].tile : 0;
    // Two columns for each side: the flat, and its broken corner.
    this.skin(own).sheet(frame, {
      cols: count * 2, rows: corners.length - 1, closed: true,
      point: (c, row, out) => {
        const [radius, down, shade = 1] = corners[row]!;
        const a = (Math.floor(c / 2) + (c % 2 ? 0.47 : -0.47)) * step;
        // Rounded inside, so it meets a round neighbor.
        const inside = radius < flat - 0.6;
        const reach = inside ? radius : (Math.min(radius, r) / r) * (flat / Math.cos(rad(0.47 * step)));
        out.x = reach * Math.sin(rad(a));
        out.z = reach * Math.cos(rad(a));
        out.y = -down;
        out.shade = shade;
        if (tile) {
          out.u = ((a / 360) * 2 * Math.PI * r) / tile;
          out.v = down / tile;
        }
      },
    });
  }

  private flutes(own: Look, frame: Frame, h: number, count: number, r: number, top: End, bottom: End) {
    const [half, inset] = [fluteHalf(count), fluteInset(h)];
    const wide = rad(half) * r;
    const deep = Math.min(2.2, wide * 1.1);
    // Across one groove, and along it: the ends run out like those of a round cutter.
    const over = [[-1, 0], [-0.86, 0.6], [-0.4, 1], [0.4, 1], [0.86, 0.6], [1, 0]] as const;
    const round = Math.min(wide, h * 0.2);
    const along = [[0, 0], [inset, 0], [inset + round * 0.3, 0.7], [inset + round, 1], [h - inset - round, 1], [h - inset - round * 0.3, 0.7], [h - inset, 0], [h, 0]] as const;
    const angles = round360(count).sort((a, b) => a - b);
    this.skin(own).sheet(frame, {
      cols: count * 6, rows: along.length - 1, closed: true, round: true,
      point: (c, row, out) => {
        const [off, depth] = over[c % 6]!;
        const [down, cut] = along[row]!;
        const a = rad(angles[Math.floor(c / 6) % count]! + off * half * (cut === 0.7 ? 0.8 : 1));
        const radius = r - deep * depth * cut;
        out.x = radius * Math.sin(a);
        out.z = radius * Math.cos(a);
        out.y = -down;
        out.shade = 1 - 0.9 * depth * cut;
      },
    });
    this.turned(own, frame, r, [...this.cap(r, top), [r, 0]]);
    this.turned(own, frame, r, [[r, h], ...this.cap(r, bottom, h)]);
  }

  /** Rubber strips, bent round the hilt. */
  private tracks(h: number, count: number, frame: Frame, r: number) {
    const inset = trackInset(h);
    for (const a of round360(count)) this.pad(RUBBER, frame, r, a, trackHalf(count), inset, h - inset, TRACK_OUT);
  }

  /** A flat piece that follows the hilt: from `a - half` to `a + half` degrees, `out` thick. */
  private pad(of: Look, frame: Frame, r: number, a: number, half: number, from: number, to: number, out: number) {
    const edge = Math.min(0.5, out * 0.5);
    const slim = deg(edge / r);
    const over = [[-half, 0], [-half, out - edge], [-half + slim, out], [0, out], [half - slim, out], [half, out - edge], [half, 0]] as const;
    const parts = frame.bend ? Math.ceil((to - from) / 6) : 1;
    const along = [[from, 0], [from, out - edge], [from + edge, out], ...Array.from({ length: parts - 1 }, (_, i) => [from + ((i + 1) * (to - from)) / parts, out] as const),
      [to - edge, out], [to, out - edge], [to, 0]] as const;
    this.skin(of).sheet(frame, {
      cols: over.length - 1, rows: along.length - 1,
      point: (col, row, q) => {
        const [off, high] = over[col]!;
        const [down, top] = along[row]!;
        const radius = r + Math.min(high, top) - 0.05;
        q.x = radius * Math.sin(rad(a + off));
        q.z = radius * Math.cos(rad(a + off));
        q.y = -down;
        q.shade = Math.min(high, top) === 0 ? 0.4 : 1;
      },
    });
  }

  /** Two straps that cross and leave diamonds. */
  private straps(of: Look, frame: Frame, h: number, every: number, r: number) {
    const { count, pitch } = steps(h, every, 2);
    const tile = of.pattern ? PATTERNS[of.pattern].tile : 1;
    const cols = 40;
    const over = [[-0.25, 0], [-0.21, 0.75], [0, 1], [0.21, 0.75], [0.25, 0]] as const;
    for (const [lean, lift] of [[1, 0.1], [-1, 0.55]] as const) {
      for (let i = -3; i <= count + 2; i++) {
        this.skin(of).sheet(frame, {
          cols, rows: over.length - 1, round: true,
          point: (c, row, out) => {
            const a = -180 + (360 * c) / cols;
            const [off, high] = over[row]!;
            const middle = i * pitch + (lean * a * pitch) / 180;
            const down = middle + off * pitch;
            const past = middle < -pitch * 0.3 || middle > h + pitch * 0.3;
            const radius = past ? r - 0.2 : r + (high ? high * 0.8 + lift : -0.1);
            out.x = radius * Math.sin(rad(a));
            out.z = radius * Math.cos(rad(a));
            out.y = -between(down, 0, h);
            out.shade = high === 0 ? 0.3 : high < 1 ? 0.85 : 1;
            out.u = (a / 360) * Math.round((2 * Math.PI * r) / tile);
            out.v = down / tile;
          },
        });
      }
    }
  }

  // ─── Openings ───

  /** Slots or holes all round, with walls you can look at and something behind them. */
  private openings(c: Extract<Section['cut'], { kind: 'slots' | 'holes' }>, own: Look, core: Look, frame: Frame, h: number, r: number, wide: number, top: End, bottom: End) {
    const rows = c.kind === 'holes' ? c.rows : c.rows ?? 1;
    const pitch = h / rows;
    const step = 360 / c.count;
    const deep = Math.min(2.8, r * 0.2);
    const half = c.kind === 'holes' ? c.size : ((c.width ?? 5) * wide) / 2;
    const tall = c.kind === 'holes' ? c.size : pitch / 2 - slotInset(pitch);
    const lean = c.kind === 'slots' ? Math.tan(rad(c.lean ?? 0)) : 0;
    for (let row = 0; row < rows; row++) {
      for (const a of round360(c.count, c.kind === 'holes' && row % 2 === 1)) {
        this.opening(own, frame, r, { middle: [rad(a) * r, (row + 0.5) * pitch], half, tall, room: [(rad(step) * r) / 2, pitch / 2], lean },
          [[1, 0.35, 0], [1, 0, 0.4], [0.05, 0, 0.41], [0.02, 0, deep]]);
      }
    }
    this.turned(core, frame, r, [[r - deep, 0, 0.4], [r - deep, h, 0.4]]);
    this.turned(own, frame, r, [...this.cap(r, top), [r, 0]]);
    this.turned(own, frame, r, [[r, h], ...this.cap(r, bottom, h)]);
  }

  /**
   * One opening in a round wall, and the wall round it up to `room` from its
   * middle. The last rows go down the hole: how dark, how much larger than the
   * hole, how deep.
   */
  private opening(own: Look, frame: Frame, r: number,
    { middle: [mx, my], half, tall, room: [rx, ry], lean = 0, corners }: {
      middle: readonly [arc: number, down: number]; half: number; tall: number; room: readonly [arc: number, down: number]; lean?: number; corners?: Ring;
    },
    edge: ReadonlyArray<readonly [shade: number, larger: number, deep: number]>) {
    const ring = corners ?? holeRing(half, tall);
    // The wall goes from a rectangle to the outline of the hole, in steps small enough to look round.
    const walls = Math.max(1, Math.ceil((rx - half) / (r * 0.24)));
    const tile = own.pattern ? PATTERNS[own.pattern].tile : 0;
    this.skin(own).sheet(frame, {
      cols: ring.length, rows: walls + edge.length - 1, closed: true, round: true,
      point: (c, row, out) => {
        const { x, y, side } = ring[c % ring.length]!;
        const [shade, larger, deep] = edge[Math.max(0, row - walls)]!;
        let [px, py] = [x * (1 + larger / half), y * (1 + larger / tall)];
        if (row < walls) {
          const t = row / walls;
          const [ox, oy] = [side === 'right' ? rx : side === 'left' ? -rx : side === 'corner' ? Math.sign(x) * rx : px, side === 'top' ? -ry : side === 'bottom' ? ry : side === 'corner' ? Math.sign(y) * ry : py];
          px = ox + (px - ox) * t;
          py = oy + (py - oy) * t;
        }
        const arc = mx + px + lean * py;
        const a = arc / r;
        out.x = (r - deep) * Math.sin(a);
        out.z = (r - deep) * Math.cos(a);
        out.y = -(my + py);
        out.shade = shade;
        if (tile) {
          out.u = (a / (2 * Math.PI)) * Math.round((2 * Math.PI * r) / tile);
          out.v = (my + py) / tile;
        }
      },
    });
  }

  /** The front of a section with windows in it, and the crystals behind them. */
  private windows(windows: Placed['windows'], own: Look, p: PartPlacement, frame: Frame, h: number, r: number, top: End, bottom: End) {
    const frameOf = this.surface('accent', p);
    const cage = windows.find((w) => w.style === 'cage');
    if (cage) {
      const half = r - 1;
      const cup = cage.h * 0.12;
      for (const [from, to] of [[0, cup], [h - cup, h]] as const) {
        this.turned(frameOf, frame, r, [[0, from], [half * 0.6 - 0.4, from], [half * 0.6, from + 0.4], [half * 0.6, to - 0.4], [half * 0.6 - 0.4, to], [0, to]], 32);
      }
      const x = half * 0.84;
      const z = Math.sqrt(half * half - x * x);
      for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) this.rod(frameOf, frame, [[x * sx!, 0.3, z * sz!], [x * sx!, -h - 0.3, z * sz!]], 1.3, { cols: 10 });
      this.crystal(frame, cage.at, 0, Math.min(half * 0.6, 6), h * 0.37);
      return;
    }
    const sorted = [...windows].sort((a, b) => a.at - b.at);
    const cuts = [0, ...sorted.slice(1).map((w, i) => (w.at + sorted[i]!.at) / 2), h];
    /** How much of the wall goes with each window. The rest is one plain sheet. */
    const side = Math.min(1.5, Math.max(...sorted.map((w) => Math.asin(between((w.w * this.wide) / 2 / r, 0, 0.95)))) + 0.2);
    for (const [i, w] of sorted.entries()) {
      const [from, to] = [cuts[i]!, cuts[i + 1]!];
      const half = Math.min((w.w * this.wide) / 2, r - 2);
      const tall = w.h / 2;
      const ring = windowRing(w.style, half, tall);
      // The window is flat in the drawing: what is `x` from the middle there is `arc` round the hilt.
      const arc = (x: number) => r * Math.asin(between(x / r, -0.98, 0.98));
      const bent: Ring = ring.map((q) => ({ ...q, x: arc(q.x) }));
      const mid = (from + to) / 2;
      this.opening(own, frame, r, {
        middle: [0, mid], half: arc(half), tall, room: [side * r, (to - from) / 2],
        corners: bent.map((q) => ({ ...q, y: q.y + w.at - mid })),
      }, [[1, 0, 0]]);
      const spot = outside(frame.place, 0, w.at, 0);
      /** Rows of the same outline: `more` larger, at the surface plus `z`, or at a fixed depth. */
      const lofted = (of: Look, rows: ReadonlyArray<readonly [more: number, z: number, shade: number, fixed?: boolean]>) =>
        this.skin(of).sheet(spot, {
          cols: ring.length, rows: rows.length - 1, closed: true,
          point: (c, row, out) => {
            const q = ring[c % ring.length]!;
            const [more, z, shade, fixed] = rows[row]!;
            const [x, y] = [more <= -half ? 0 : q.x * (1 + more / half), more <= -half ? 0 : -q.y * (1 + more / tall)];
            out.x = x;
            out.y = y;
            out.z = fixed ? z : Math.sqrt(Math.max(0, r * r - x * x)) + z;
            out.shade = shade;
          },
        });
      lofted(frameOf, [[1.6, -0.2, 0.5], [1.5, 0.5, 1], [1.1, 0.8, 1], [0.3, 0.8, 1], [0, 0.4, 0.8], [0, -1.2, 0.3]]);
      const back = Math.max(1, r - half - 6);
      lofted(LIT_WALL, [[0, -1, 0.3], [0, back, 0.03, true], [-half, back, 0.07, true]]);
      const wide = w.style === 'gem' ? half * 0.62 : Math.min(half * 0.6, 6);
      this.crystal(frame, w.at, r - wide - 1.8, wide, w.h * (w.style === 'gem' ? 0.36 : 0.42));
      if (w.style === 'barred') {
        for (const t of [-0.25, 0, 0.25]) this.pad(frameOf, frame, r, 0, deg(Math.asin((half + 0.6) / r)), w.at + t * w.h - 0.8, w.at + t * w.h + 0.8, 0.7);
      }
    }
    const back: Corner[] = [[r, 0], [r, h]];
    const cols = Math.ceil((2 * Math.PI - 2 * side) / 0.14);
    this.skin(own).sheet(frame, {
      cols, rows: 1, round: true,
      point: (c, row, out) => {
        const a = side + ((2 * Math.PI - 2 * side) * c) / cols;
        out.x = r * Math.sin(a);
        out.z = r * Math.cos(a);
        out.y = -back[row]![1];
        const tile = own.pattern ? PATTERNS[own.pattern].tile : 0;
        if (tile) {
          out.u = (a / (2 * Math.PI)) * Math.round((2 * Math.PI * r) / tile);
          out.v = back[row]![1] / tile;
        }
      },
    });
    this.turned(own, frame, r, [...this.cap(r, top), [r, 0]]);
    this.turned(own, frame, r, [[r, h], ...this.cap(r, bottom, h)]);
  }

  /** Six sides and two points, `z` in front of the middle. One side looks to the front. */
  private crystal(frame: Frame, down: number, z: number, w: number, long: number) {
    const rows = [[0, -1], [1, -0.5], [0.96, 0.56], [0, 1]] as const;
    // Each side as bright as it likes, or a crystal that glows looks flat.
    for (const [side, bright] of [0.8, 0.22, 0.5, 0.75, 0.3, 0.42].entries()) {
      this.skin(CRYSTAL).sheet(frame, {
        cols: 1, rows: 3,
        point: (c, row, out) => {
          const [size, at] = rows[row]!;
          const a = (Math.PI / 3) * (side + c - 0.4);
          out.x = Math.sin(a) * size * w;
          out.z = z + Math.cos(a) * size * w;
          out.y = -down - (at + (size ? 0.06 * Math.sin(a) : 0)) * long;
          out.shade = size ? bright : bright * 0.6;
        },
      });
    }
  }

  /** Cut off at an angle: high on the left, low on the right, round a straight tube. */
  private slant(own: Look, frame: Frame, h: number, r: number, wide: number, bottom: End) {
    const cols = AROUND;
    const inner = Math.min(r - 2.4, 13 * wide);
    this.turned(DARK, frame, inner, [...this.cap(inner, { r: 0, open: BORE_DEPTH }), [inner - 0.4, 0], [inner, 0.4], [inner, h, 0.5]]);
    const rows = [[r - 2, 1, 0.2], [r - 2, 0, 0.7], [r - 0.4, 0, 1], [r, 0.02, 1], [r, 1, 1]] as const;
    this.skin(own).sheet(frame, {
      cols, rows: rows.length - 1, closed: true, round: true,
      point: (c, row, out) => {
        const a = (2 * Math.PI * (c % cols)) / cols - Math.PI;
        const [radius, t, shade] = rows[row]!;
        const top = (h * (1 + Math.sin(a))) / 2;
        out.x = radius * Math.sin(a);
        out.z = radius * Math.cos(a);
        out.y = -(top + (h - top) * t);
        out.shade = shade;
      },
    });
    this.turned(own, frame, r, this.cap(r, bottom, h));
  }

  // ─── Fittings ───

  private onPart(f: Fitting, p: PartPlacement, on: Array<{ s: Section; place: Frame }>) {
    if (f.kind === 'window') return;
    let from = 0;
    for (const [i, { s, place }] of on.entries()) {
      if (f.at <= from + s.h || i === on.length - 1) {
        const t = Math.min(1, (f.at - from) / s.h);
        const flat = s.cut?.kind === 'facets' ? Math.cos(Math.PI / s.cut.count) : 1;
        return this.fitting(f, p, place, f.at - from, (s.r + ((s.r2 ?? s.r) - s.r) * t) * this.wide * flat);
      }
      from += s.h;
    }
  }

  /** How far a plate under this fitting lifts it. */
  private lift(f: Fitting, p: PartPlacement): number {
    const angle = 'angle' in f ? f.angle ?? 0 : 0;
    const under = p.part.fittings.some((b) => b.kind === 'box' && Math.abs(b.at - f.at) < b.h / 2 && Math.abs(angle) < 24);
    return under ? PLATE : 0;
  }

  private fitting(f: Fitting, p: PartPlacement, frame: Frame, y: number, r: number) {
    const bright = this.surface('bright', p);
    const at = (angle: number, lift = 0) => outside(frame.place, angle, y, r + lift);
    switch (f.kind) {
      case 'button': {
        const spot = at(f.angle ?? 0, this.lift(f, p));
        const s = f.size;
        this.knob(bright, spot, [[s + 0.25, -0.4, 0.3], [s + 0.3, 0.7, 0.8], [s + 0.55, 1], [s + 0.95, 1], [s + 1.25, 0.6], [s + 1.25, -2.4, 0.5]], 28);
        this.knob({ ...this.surface(f.on ?? 'accent', p), ...(f.color && { color: f.color, metalness: 0.3, roughness: 0.25 }) }, spot,
          [[0, 1.9], [s * 0.4, 1.8], [s * 0.75, 1.45], [s * 0.93, 1.05], [s, 0.5, 0.8], [s, -0.4, 0.3]], 28);
        return;
      }
      case 'screw': {
        const spot = at(f.angle, this.lift(f, p));
        this.knob(bright, spot, [[0, 0.7], [1, 0.65], [1.45, 0.4], [1.6, 0], [1.6, -0.6, 0.4]], 14);
        this.slab(HOLLOW, spot, box(1.2, 0.3), 0, 0.74, 0.02);
        return;
      }
      case 'light':
        this.lamp(at(f.angle ?? 0, this.lift(f, p)), f.color);
        return;
      case 'lights': {
        const [w, h] = [2.6, (f.count - 1) * f.gap / 2 + 2.6];
        this.slab(DARK, at(0), pill(w, h, 2.4), -1.2, 0.9, 0.4);
        for (let i = 0; i < f.count; i++) this.lamp(outside(frame.place, 0, y + (i - (f.count - 1) / 2) * f.gap, r + 0.7), f.color);
        return;
      }
      case 'box': {
        const [w, h] = [(f.w * this.wide) / 2, f.h / 2];
        this.slab(this.surface(f.on ?? 'body', p), at(0), pill(w, h, 1.6), -Math.min(r, r - Math.sqrt(Math.max(0, r * r - w * w)) + 0.6), PLATE, 0.6);
        return;
      }
      case 'lever': {
        const side = f.side;
        this.slab(this.surface(f.on ?? 'body', p), { place: outside(frame.place, 0, y, 0).place }, moved(pill((f.out + 1) / 2, f.h / 2, 1.4), side * (r + (f.out - 1) / 2)), -4, 4, 0.7);
        return;
      }
      case 'knob':
        this.knob(bright, at(90 * f.side), [[0, 5.8], [4.7, 5.8], [5.6, 5], [5.6, 3.4], [4.8, 2.6], [2.4, 2.6, 0.5], [2.4, -1, 0.5]], 28);
        return;
      case 'loop': {
        const curve = Array.from({ length: 13 }, (_, i): [number, number, number] => {
          const t = i / 6;
          const [k, up] = t <= 1 ? [t, 1] : [2 - t, -1];
          // The two quarter curves of the drawing.
          return [f.side * (r - 0.5 + 16 * k * (1 - k) + 8 * k * k), up * (4.6 - (2 * k * (1 - k) * 0.6 + k * k * 4.6)), 0];
        });
        this.rod(bright, { place: outside(frame.place, 0, y, 0).place }, curve, 0.95);
        return;
      }
      case 'chain':
        for (const link of chainLinks(f.h)) {
          const spot = outside(frame.place, 0, y + link.down, 0).place
            .multiply(new THREE.Matrix4().makeTranslation(f.side * (r + link.out), 0, 0))
            .multiply(new THREE.Matrix4().makeRotationZ(rad(f.side * link.lean)));
          const ring = Array.from({ length: 12 }, (_, i): [number, number, number] => {
            const a = (Math.PI * i) / 6;
            const [x, long] = [1.7 * Math.cos(a), 2.8 * Math.sin(a)];
            return link.flat ? [0, long, x] : [x, long, 0];
          });
          this.rod(bright, { place: spot }, ring, 0.55, { closed: true, cols: 6 });
        }
        return;
      case 'fins': {
        const of = this.surface(f.on ?? 'body', p);
        const spot = { place: outside(frame.place, 0, y, 0).place };
        const [near, far] = [r - 1, r + f.out];
        const right: Array<[number, number]> = [[near, -f.h / 2], [far, -f.h * 0.22], [far, f.h * 0.3], [near, f.h / 2]];
        this.slab(of, spot, right, -2, 2, 0.4);
        this.slab(of, spot, right.map(([x, v]): [number, number] => [-x, v]).reverse(), -2, 2, 0.4);
        return;
      }
      case 'guard':
        return this.guard(f, p, frame, y, r);
      case 'claws': {
        const of = this.surface(f.on ?? 'body', p);
        const rows = 9;
        // Round one prong: the ridge in the middle, down over its sides to the back.
        const over = [[-1, 1], [-0.7, 0], [0, 0], [0.7, 0], [1, 1]] as const;
        for (const a of round360(f.count)) {
          this.skin(of).sheet(frame, {
            cols: 5, rows, closed: true,
            point: (c, row, out) => {
              const claw = clawAt(f, r, f.down ? 1 - row / rows : row / rows);
              const [off, inner] = over[c % 5]!;
              const angle = rad(a + off * claw.half);
              const radius = claw.r - inner * claw.thick - (off === 0 ? 0 : 0.35);
              out.x = radius * Math.sin(angle);
              out.z = radius * Math.cos(angle);
              out.y = -(y + claw.down);
              out.shade = inner ? 0.5 : 1;
            },
          });
        }
        return;
      }
      case 'toggle': {
        const spot = at(90 * f.side);
        this.knob(DARK, spot, [[0, 1.6], [2.4, 1.6], [3.6, 1.2], [4, 0.6], [4, -1.5, 0.5]], 6);
        this.rod(bright, spot, [[0, 0, 0.8], [0, 1.2, 3], [0, 2.8, 6]], 1.15, { cols: 10 });
        return;
      }
      case 'dial': {
        const s = f.size;
        const spot = at(0, this.lift(f, p));
        this.knob(DARK, spot, [[s + 0.4, 0.2, 0.3], [s + 1.4, 0.2], [s + 1.7, -0.2], [s + 1.7, -3, 0.5]], 28);
        this.knob(this.surface(f.on ?? 'accent', p), spot, [[0, 2.4], [s * 0.74, 2.4], [s * 0.8, 3], [s * 0.94, 3], [s, 2.6], [s, 0.2, 0.5]], 48, 0.4);
        this.slab(look('#e8ecf0', 'coat'), spot, moved(box(0.35, s * 0.3), 0, s * 0.38), 2.2, 2.6, 0.1);
        return;
      }
      case 'screen': {
        const [w, h] = [(f.w * this.wide) / 2, f.h / 2];
        const deep = r - Math.sqrt(Math.max(0, r * r - (w + 1.4) ** 2)) + 0.6;
        this.slab(DARK, at(0), pill(w + 1.4, h + 1.4, 1.8), -deep, 1.2, 0.5);
        this.slab(GLASS, at(0), pill(w, h, 0.8), 0, 1.3, 0.05);
        const n = SCREEN_BARS.length;
        const step = (2 * h - 3) / n;
        for (const [i, long] of SCREEN_BARS.entries()) {
          const reach = (w - 1.4) * long;
          this.slab(look(f.color, 'coat', { glow: 'light' }), outside(frame.place, 0, y + (i - (n - 1) / 2) * step, r + 1.2), box(reach, step * 0.28), 0, 0.2, 0.02);
        }
        return;
      }
      case 'pipe': {
        const of = this.surface(f.on ?? 'bright', p);
        const spot = outside(frame.place, f.angle, 0, r + 0.9);
        this.rod(of, spot, [[0, -y - 1.6, -1.6], [0, -y - 2.4, 0], [0, -(y + f.h) + 2.4, 0], [0, -(y + f.h) + 1.6, -1.6]], 1.3, { cols: 10 });
        for (const down of [y + f.h * 0.16, y + f.h * 0.84]) this.pad(DARK, frame, r, f.angle, 9, down - 1.4, down + 1.4, 2.7);
      }
    }
  }

  private lamp(spot: Frame, color: string) {
    this.knob(DARK, spot, [[1.35, 0.5, 0.4], [1.7, 0.55], [2, 0.3], [2, -1, 0.4]], 16);
    this.knob(look(color, 'coat', { glow: 'light' }), spot, [[0, 1.1], [0.8, 0.95], [1.3, 0.5], [1.35, -0.2]], 16);
  }

  /** Two arms, each a short hilt of its own with an opening at the end. */
  private guard(f: Extract<Fitting, { kind: 'guard' }>, p: PartPlacement, frame: Frame, y: number, r: number) {
    const [end, r2] = [f.reach * this.wide, f.r2 ?? f.r];
    const arm = end - 7.2 - (r + 6.2);
    const at = (t: number) => f.r + (r2 - f.r) * t;
    const slot = Math.min(2.8, arm / 5);
    const slotted: Section[] = r2 === f.r
      ? [{ h: slot, r: f.r }, { h: arm - 2 * slot, r: f.r, cut: { kind: 'slots', count: 3, width: f.r * 0.64 } }, { h: slot, r: f.r }]
      : [{ h: arm, r: f.r, r2 }];
    const sections: Section[] = [
      { h: 7, r: f.r + 1.6 }, { h: 1.2, r: f.r - 1, on: 'dark' }, ...slotted, { h: 1, r: at(1) - 1, on: 'dark' },
      { h: 2.6, r: r2 + 1.2, on: 'bright' }, { h: 0.8, r: r2 + 0.4, on: 'dark' }, { h: 2.8, r: r2 + 1.2, on: 'bright' },
    ];
    const back = this.place;
    for (const turn of [90, -90]) {
      this.place = frame.place.clone()
        .multiply(new THREE.Matrix4().makeTranslation(0, -y, 0))
        .multiply(new THREE.Matrix4().makeRotationZ(rad(turn)))
        .multiply(new THREE.Matrix4().makeTranslation(0, -(r - 2), 0));
      this.run(sections.map((s) => ({ s, p, windows: [] })), 1, { r: 99 }, { r: 0, open: 6 });
    }
    this.place = back;
  }
}

/** How far a plate with buttons stands off the hilt. */
const PLATE = 1.4;

type Outline = Array<[x: number, y: number]>;

const box = (w: number, h: number): Outline => [[w, -h], [w, h], [-w, h], [-w, -h]];
const moved = (outline: Outline, dx: number, dy = 0): Outline => outline.map(([x, y]) => [x + dx, y + dy]);

/** A rectangle of twice `w` by twice `h` with round corners. */
function pill(w: number, h: number, corner: number): Outline {
  const c = Math.min(corner, w, h);
  return [[1, -1, -90], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]].flatMap(([sx, sy, from]) =>
    [0, 30, 60, 90].map((a): [number, number] => [sx! * (w - c) + c * Math.cos(rad(from! + a)), sy! * (h - c) + c * Math.sin(rad(from! + a))]));
}

/** An outline that knows which side of the wall round it each point looks at. Clockwise from the top left; `y` goes down. */
type Ring = Array<{ x: number; y: number; side: 'top' | 'right' | 'bottom' | 'left' | 'corner' }>;

/** A hole with ends as round as they can be: a circle or oval when it is about as tall as it is wide. */
function holeRing(w: number, h: number, oval = false): Ring {
  const [cx, cy] = oval ? [w, h] : [Math.min(w, h), Math.min(w, h)];
  const sides = ['top', 'right', 'bottom', 'left'] as const;
  const ring: Ring = [];
  for (const [k, side] of sides.entries()) {
    // From one diagonal to the next, over the straight part between two corners.
    const from = -135 + k * 90;
    for (const a of [from, from + 22.5, from + 45, from + 45, from + 67.5]) {
      const [cos, sin] = [Math.cos(rad(a)), Math.sin(rad(a))];
      const second = ring.length % 5 > 2;
      const sx = k === 0 ? (second ? 1 : -1) : k === 2 ? (second ? -1 : 1) : k === 1 ? 1 : -1;
      const sy = k === 1 ? (second ? 1 : -1) : k === 3 ? (second ? -1 : 1) : k === 0 ? -1 : 1;
      ring.push({ x: sx * (w - cx) + cx * cos, y: sy * (h - cy) + cy * sin, side: a === from ? 'corner' : side });
    }
  }
  return ring;
}

function windowRing(style: string, w: number, h: number): Ring {
  if (style === 'gem') return holeRing(w, h, true);
  if (style !== 'hex') return holeRing(w, h);
  const [x, y] = [w, h * 0.62];
  // Halfway points, because the wall it is in is round.
  const over = (k: number) => -h + (h - y) * Math.abs(k);
  return [
    { x: -x, y: -y, side: 'corner' }, ...[-0.66, -0.33, 0, 0.33, 0.66].map((k) => ({ x: k * x, y: over(k), side: 'top' as const })), { x, y: -y, side: 'corner' }, { x, y: 0, side: 'right' },
    { x, y, side: 'corner' }, ...[0.66, 0.33, 0, -0.33, -0.66].map((k) => ({ x: k * x, y: -over(k), side: 'bottom' as const })), { x: -x, y, side: 'corner' }, { x: -x, y: 0, side: 'left' },
  ];
}

export function buildHilt3D(design: HiltDesign): HiltSolid[] {
  const hilt = composeHilt(design);
  if (!hilt) return [];
  const builder = new Builder(design, hilt.widthFactor);
  builder.hilt(hilt.placements);
  return builder.solids();
}
