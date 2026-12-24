/**
 * Turns a hilt into the few flat shapes and gradients that make it look round.
 * No filters: there can be hundreds of hilts on a page. A small hilt leaves
 * out what is finer than a pixel and gets heavier lines instead.
 *
 * The hilt stands upright with the blade end at the top and its middle at x 0.
 */

import { composeHilt, emitterWidth, guardOf } from './composer';
import { crystalBehind, type Crystal } from './crystal';
import { USUAL_ACCENT, USUAL_WRAP, finishOf, shade, shadeStops, type Finish } from './finishes';
import { TONES, TONES_BELOW, TONE_ORDER, overlayPaint, type OverlayName, type Paint, type Tone } from './paints';
import { across, around, band, blob, chance, ellipse, n, pill, polygon, rad, rect, wound } from './paths';
import { UNITS_PER_INCH, type ComposedHilt, type Fitting, type HiltDesign, type HiltSize, type PartPlacement, type Section, type Surface } from './types';

/** `@name` points at one of the drawing's paints; anything else is a color. */
export interface Layer {
  d: string;
  fill?: string;
  line?: string;
  width?: number;
  opacity?: number;
}

export interface HiltDrawing {
  /** A straight hilt is one group. A curved one has a group for every bit that points another way. */
  groups: Array<{ transform?: string; layers: Layer[]; crystals: Crystal[] }>;
  paints: Array<[name: string, paint: Paint]>;
  /** From the blade end to the other end. */
  height: number;
  /** From the middle to the outermost point. */
  reach: number;
}

/** One stretch that points in one direction. Collects shapes by paint, so there are few of them. */
class Stretch {
  private bodies = new Map<string, string>();
  private tones: Partial<Record<Tone, string>> = {};
  readonly behind: Layer[] = [];
  readonly over: Layer[] = [];
  readonly front: Layer[] = [];
  readonly crystals: Crystal[] = [];
  outline = '';
  /** How far the drawing has come. */
  at = 0;

  constructor(readonly x: number, readonly y: number, readonly angle: number) {}

  /** Shapes in the same metal and equally wide share one gradient, and so one path. */
  body(paint: string, r: number, d: string) {
    const key = `${paint}|${n(r)}`;
    this.bodies.set(key, (this.bodies.get(key) ?? '') + d);
  }

  tone(tone: Tone, d: string) {
    this.tones[tone] = (this.tones[tone] ?? '') + d;
  }

  layers(marks: (paint: string) => string | undefined): Layer[] {
    const toned = (below: boolean) =>
      TONE_ORDER.flatMap((t) => (this.tones[t] && TONES_BELOW.has(t) === below ? [{ d: this.tones[t], ...TONES[t] }] : []));
    const metal = [...this.bodies].flatMap(([key, d]) => {
      const fill = key.split('|')[0]!;
      const mark = marks(fill);
      return mark ? [{ d, fill }, { d, fill: mark }] : [{ d, fill }];
    });
    return [...this.behind, { d: this.outline, fill: '#0b0c0e' }, ...metal, ...toned(true), ...this.over, ...toned(false), ...this.front];
  }
}

class Drafter {
  private paints = new Map<string, Paint>();
  private marked = new Map<string, Finish['marks']>();
  private stretches = [new Stretch(0, 0, 0)];
  private last: { r: number; part: PartPlacement; on: Surface } | null = null;
  private reach = 0;
  private bottom = 0;
  /** Worth drawing what is about a unit in size. */
  private fine: boolean;
  /** So small that every line would only add noise. */
  private tiny: boolean;
  /** The thinnest line that still shows. */
  private hair: number;
  private wide: number;

  constructor(private design: HiltDesign, private hilt: ComposedHilt, private px: number, private accent?: string) {
    this.fine = px >= 0.6;
    this.tiny = px < 0.34;
    this.hair = Math.min(2.2, Math.max(0.6, 0.75 / px));
    this.wide = hilt.widthFactor;
  }

  private get now() {
    return this.stretches[this.stretches.length - 1]!;
  }

  drawing(): HiltDrawing {
    for (const p of this.hilt.placements) this.part(p);
    const marks = (paint: string) => (this.fine && this.marked.get(paint) === 'brushed' ? this.overlay('brushed') : undefined);
    const groups = this.stretches.map((s) => ({
      transform: s.x || s.y || s.angle ? `translate(${n(s.x)} ${n(s.y)}) rotate(${n(s.angle)})` : undefined,
      layers: s.layers(marks),
      crystals: s.crystals,
    }));
    if (groups.some((g) => g.layers.some((l) => l.fill === '@glint'))) this.overlay('glint');
    return { groups, paints: [...this.paints], height: this.bottom, reach: this.reach };
  }

  // ─── Paint ───

  private overlay(name: OverlayName): string {
    this.paints.set(name, overlayPaint(name));
    return `@${name}`;
  }

  /** The color and shine of a surface on this part. */
  private surface(on: Surface, p: PartPlacement): Pick<Finish, 'color' | 'sheen' | 'marks'> {
    switch (on) {
      case 'bright': return finishOf('steel');
      case 'dark': return { color: '#1b1d20', sheen: 'satin' };
      case 'wrap': return { color: this.design.wrap ?? USUAL_WRAP, sheen: 'matte' };
      case 'accent': return { color: this.accent ?? p.accentColor ?? this.design.accent ?? USUAL_ACCENT, sheen: 'polished' };
      case 'body': return finishOf(p.finish ?? this.design.finish);
    }
  }

  private metal(on: Surface, p: PartPlacement, kind: 'across' | 'along' = 'across'): string {
    const { color, sheen, marks } = this.surface(on, p);
    const name = `${kind}-${sheen}-${color.replace(/\W/g, '')}`;
    this.paints.set(name, { kind, stops: shadeStops(color, sheen) });
    this.marked.set(`@${name}`, marks);
    return `@${name}`;
  }

  // ─── Sections ───

  private part(p: PartPlacement) {
    const top = this.now.at;
    for (const s of p.part.sections) {
      if (s.bend) this.curve(s, s.bend, p);
      else this.section(s, p);
    }
    for (const f of p.part.fittings) this.fitting(f, p, top + f.at);
  }

  /** A curve is made of short pieces, each turned a little further. */
  private curve(s: Section, bend: number, p: PartPlacement) {
    const ribs = s.cut?.kind === 'ribs' ? s.cut : undefined;
    // Ribs closer together than a few pixels would only turn gray.
    const pieces = Math.max(3, Math.round(s.h / Math.max(ribs?.every ?? 5, 3.6 / this.px)));
    const h = s.h / pieces;
    for (let i = 0; i < pieces; i++) {
      const { x, y, angle, at } = this.now;
      this.stretches.push(new Stretch(x - Math.sin(rad(angle)) * at, y + Math.cos(rad(angle)) * at, angle + bend / pieces));
      if (ribs) {
        this.section({ h: h * 0.72, r: s.r, on: s.on }, p);
        this.section({ h: h * 0.28, r: s.r - ribs.depth, on: s.on === 'dark' ? 'accent' : 'dark' }, p);
      } else {
        // A little longer than it is, so no gap opens on the outside of the curve.
        this.section({ h: h + 1.4, r: s.r, on: s.on }, p);
        this.now.at -= 1.4;
      }
    }
  }

  private section(s: Section, p: PartPlacement) {
    const out = this.now;
    const { fine, hair, last } = this;
    const y = out.at;
    const [r, r2] = [s.r * this.wide, (s.r2 ?? s.r) * this.wide];
    const on = s.on ?? 'body';
    const fill = this.metal(on, p);
    const shape = outline(s, y, r, r2);
    out.outline += shape;

    if (s.cut?.kind === 'ribs') this.ribs(s.cut.every, s.cut.depth, s, y, r, fill);
    else out.body(fill, Math.max(r, r2), shape);
    if (s.form) out.over.push({ d: shape, fill: this.overlay(FORM[s.form]) });
    else if (Math.abs(r2 - r) > 0.2) out.tone(r2 < r ? 'facingDown' : 'facingUp', shape);
    if (s.cut) this.texture(s, y, r, p);
    if (fine && s.h > 3 && this.marked.get(fill) === 'worn') this.wear(s.h, y, Math.min(r, r2), p.y + y);

    const step = last ? last.r - r : 0;
    if (this.tiny) {
      // The outline and the metals tell a hilt this small apart.
      if (last && last.part !== p) out.tone('seam', band(Math.min(r, last.r), y, hair));
    } else if (last && step > 0.3) {
      out.over.push({ d: band(r, y, Math.min(s.h, 1.4 + step * 1.3, 8)), fill: this.overlay('under') });
      if (y > 0) out.tone('seam', band(last.r, y - hair * 0.7, hair * 0.7));
    } else if (last && step < -0.3) {
      out.tone('glint', band(r, y, hair));
      if (y > 0) out.tone('seam', band(last.r, y - hair, hair));
    } else if (last && last.part !== p) {
      out.tone('seam', band(r, y, hair));
      out.tone('glint', band(r, y + hair, hair * 0.7));
    } else if (last && last.on !== on) {
      out.tone('seam', band(r, y, hair * 0.7));
    }

    this.last = { r: r2, part: p, on };
    this.seen(r, y);
    out.at += s.h;
    this.seen(r2, out.at);
  }

  /** Makes room for a point on both sides of the middle. */
  private seen(x: number, at: number) {
    const { x: x0, y: y0, angle } = this.now;
    const [sin, cos] = [Math.sin(rad(angle)), Math.cos(rad(angle))];
    for (const side of [-x, x]) {
      this.reach = Math.max(this.reach, Math.abs(x0 + side * cos - at * sin));
      this.bottom = Math.max(this.bottom, y0 + side * sin + at * cos);
    }
  }

  private ribs(every: number, depth: number, s: Section, y: number, r: number, fill: string) {
    const out = this.now;
    const count = Math.max(1, Math.round(s.h / every));
    const pitch = s.h / count;
    out.body(fill, r - depth, band(r - depth, y, s.h));
    for (let i = 0; i < count; i++) {
      const top = y + i * pitch;
      out.body(fill, r, pill(-r, top, 2 * r, pitch * 0.64, 0.8));
      out.tone('seam', band(r - depth, top + pitch * 0.64, pitch * 0.36));
      if (this.fine) out.tone('glint', band(r, top, this.hair * 0.8));
    }
  }

  private texture(s: Section, y: number, r: number, p: PartPlacement) {
    const out = this.now;
    const { fine, hair } = this;
    const c = s.cut!;
    const end = y + s.h;
    switch (c.kind) {
      case 'ribs': return;
      case 'rings': {
        const count = Math.max(1, Math.round(s.h / c.every));
        for (let i = 0; i < count; i++) {
          const at = y + ((i + 0.5) * s.h) / count;
          out.tone('seam', band(r, at - hair / 2, hair));
          if (fine) out.tone('glint', band(r, at + hair / 2, hair * 0.7));
        }
        return;
      }
      case 'knurl': {
        if (!fine) {
          out.tone('shade', band(r, y, s.h));
          return;
        }
        const gap = Math.max(2.8, 3 * hair);
        const lean = rad(r);
        for (let m = y - r * 1.6; m < end + r * 1.6; m += gap) {
          out.tone('crease', wound(r, y, end, hair * 1.2, (a) => m + a * lean) + wound(r, y, end, hair * 1.2, (a) => m - a * lean));
          out.tone('ridge', wound(r, y, end, hair * 0.7, (a) => m + a * lean + hair * 1.2));
        }
        return;
      }
      case 'flutes': {
        const half = (360 / c.count) * 0.29;
        const inset = Math.min(2, s.h * 0.08);
        for (const a of around(c.count)) {
          const [left, middle, right] = [across(r, a - half), across(r, a + half * 0.45), across(r, a + half)];
          out.tone('hole', pill(left, y + inset, right - left, s.h - 2 * inset, (right - left) / 2));
          if (fine) out.tone('lip', pill(middle, y + inset * 1.6, right - middle, s.h - 3.2 * inset, (right - middle) / 2));
        }
        return;
      }
      case 'tracks': {
        const raised = r + 1.1;
        const half = Math.min(11, (360 / c.count) * 0.24);
        const [from, h] = [y + Math.min(2.4, s.h * 0.06), s.h - 2 * Math.min(2.4, s.h * 0.06)];
        for (const a of around(c.count, 100)) {
          const [left, right] = [across(raised, a - half), across(raised, a + half)];
          if (right - left < 0.5) continue;
          out.tone('trackShadow', pill(left + 0.9, from + 0.6, right - left, h, 1.2));
          out.tone(a < -20 ? 'trackLit' : a < 25 ? 'track' : 'trackDim', pill(left, from, right - left, h, 1.2));
          if (fine) out.tone('trackEdge', pill(left + 0.4, from + 0.8, Math.max(0.5, hair * 0.7), h - 1.6, 0.3));
        }
        this.seen(raised, y);
        return;
      }
      case 'strap': {
        const turns = Math.max(2, Math.round(s.h / c.every));
        const pitch = s.h / turns;
        for (let i = -1; i <= turns; i++) {
          const seam = (a: number) => y + (i + 0.5) * pitch + (a / 180) * pitch;
          if (fine) out.tone('fold', wound(r, y, end, pitch * 0.42, (a) => seam(a) + pitch * 0.2));
          out.tone('crease', wound(r, y, end, hair * 1.3, seam));
          if (fine) out.tone('ridge', wound(r, y, end, hair, (a) => seam(a) - hair * 1.3));
        }
        return;
      }
      case 'cross': {
        const crossings = Math.max(2, Math.round(s.h / c.every));
        const pitch = s.h / crossings;
        const strap = this.metal('wrap', p);
        for (const lean of [1, -1]) {
          const straps = (thickness: number) =>
            Array.from({ length: crossings + 3 }, (_, i) =>
              wound(r + 0.4, y, end, thickness, (a) => y + (i - 1) * pitch + (lean * a * pitch) / 180)).join('');
          out.over.push({ d: straps(pitch * 0.5 + 2 * hair), fill: '#000', opacity: 0.6 }, { d: straps(pitch * 0.5), fill: strap });
        }
        return;
      }
      case 'slots': {
        const rows = c.rows ?? 1;
        const pitch = s.h / rows;
        const inset = Math.min(2.6, pitch * 0.14);
        for (let row = 0; row < rows; row++) {
          for (const a of around(c.count, 78)) {
            const w = (c.width ?? 5) * this.wide * Math.cos(rad(a));
            const [x, top, h] = [across(r, a) - w / 2, y + row * pitch + inset, pitch - 2 * inset];
            out.tone('hole', pill(x, top, w, h, w / 2));
            if (fine) out.tone('rim', pill(x + hair * 0.8, top + hair * 0.6, w, h, w / 2));
          }
        }
        return;
      }
      case 'holes': {
        const pitch = s.h / c.rows;
        for (let row = 0; row < c.rows; row++) {
          const turn = row % 2 ? 180 / c.count : 0;
          for (const a of around(c.count, 200).map((v) => v + turn).filter((v) => Math.abs(v) < 76)) {
            const [rx, cx, cy] = [c.size * Math.cos(rad(a)), across(r, a), y + (row + 0.5) * pitch];
            out.tone('hole', ellipse(cx, cy, rx, c.size));
            if (fine) out.tone('rim', ellipse(cx + hair * 0.6, cy + hair * 0.6, rx, c.size));
          }
        }
      }
    }
  }

  /** Stains, scratches and an edge that lost its paint. */
  private wear(h: number, y: number, r: number, seed: number) {
    const next = chance(Math.round(seed * 7));
    const end = y + h;
    for (let i = 0; i < h / 1.5; i++) {
      const kind = i % 5;
      const [at, from] = [y + next() * h, -86 + next() * 150];
      const size = kind === 0 ? 12 + next() * 40 : 3 + next() * 18;
      const lean = kind === 0 ? 0.02 : (next() - 0.5) * 0.28;
      const point = (part: number, off: number) =>
        [across(r, from + size * part), Math.min(end, Math.max(y, at + size * part * lean + off))] as const;
      if (kind === 0) {
        const deep = 0.4 + next() * 1.1;
        this.now.tone('stain', blob([0, 0.18, 0.4, 0.62, 0.85, 1, 0.8, 0.55, 0.3].map((part, k) => point(part, k === 0 || k === 5 ? 0 : (k < 5 ? -1 : 1) * deep * (0.35 + next())))));
      } else if (kind === 1) {
        this.now.tone('stain', ellipse(across(r, from), at, 0.3 + next() * 0.5, 0.3 + next() * 0.5));
      } else {
        const thin = 0.12 + next() * 0.24;
        this.now.tone('scratch', polygon([point(0, 0), point(0.5, -thin), point(1, 0), point(0.5, thin)]));
      }
    }
  }

  // ─── Fittings ───

  private fitting(f: Fitting, p: PartPlacement, y: number) {
    if (this.tiny && (f.kind === 'loop' || f.kind === 'knob')) return;
    const out = this.now;
    const r = this.radiusAt(p, f.at);
    switch (f.kind) {
      case 'button':
      case 'screw':
      case 'light': {
        const [cx, squash] = [across(r, f.angle ?? 0), Math.cos(rad(f.angle ?? 0))];
        const spot = (size: number, off = 0) => ellipse(cx + off, y + off, size * squash, size);
        if (f.kind === 'screw') {
          if (!this.fine) return;
          out.front.push(
            { d: spot(1.9, 0.3), fill: '#000', opacity: 0.6 },
            { d: spot(1.6), fill: this.metal('bright', p, 'along') },
            { d: rect(cx - 1.2 * squash, y - 0.3, 2.4 * squash, 0.6), fill: '#0b0c0e', opacity: 0.8 },
          );
          return;
        }
        const [size, color] = f.kind === 'light' ? [1.4, f.color] : [f.size, f.color ?? this.surface(f.on ?? 'accent', p).color];
        out.front.push({ d: spot(size + (f.kind === 'light' ? 0.6 : 1.6), 0.4), fill: '#000', opacity: 0.55 });
        if (f.kind === 'button') out.front.push({ d: spot(size + 1.1), fill: this.metal('bright', p, 'along') });
        out.front.push({ d: spot(size), fill: color }, { d: spot(size), fill: this.overlay('dome') });
        return;
      }
      case 'box': {
        const w = f.w * this.wide;
        const [x, top] = [-w / 2, y - f.h / 2];
        const d = pill(x, top, w, f.h, 1.6);
        out.front.push(
          { d: pill(x + 0.6, top + 0.8, w + 0.9, f.h + 0.6, 1.8), fill: '#000', opacity: 0.55 },
          { d, fill: shade(this.surface(f.on ?? 'body', p).color, 0.05) },
          { d, fill: this.overlay('plate') },
          { d: rect(x, top + 1.4, this.hair * 0.8, f.h - 2.8), fill: '#fff', opacity: 0.5 },
          { d: rect(x + w - this.hair * 0.8, top + 1.4, this.hair * 0.8, f.h - 2.8), fill: '#000', opacity: 0.5 },
        );
        return;
      }
      case 'lever':
        out.behind.push({ d: pill(f.side === 1 ? r - 1 : -r - f.out, y - f.h / 2, f.out + 1, f.h, 1.4), fill: this.metal(f.on ?? 'body', p, 'along') });
        this.seen(r + f.out, y);
        return;
      case 'knob': {
        const from = (near: number, far: number) => (f.side === 1 ? r + near : -r - far);
        const steel = this.metal('bright', p, 'along');
        out.behind.push({ d: rect(from(-1, 3.4), y - 2.4, 4.4, 4.8), fill: steel }, { d: pill(from(2.6, 5.8), y - 5.6, 3.2, 11.2, 1), fill: steel });
        this.seen(r + 5.8, y);
        return;
      }
      case 'loop': {
        const reach = f.side * 8;
        const d = `M${n(f.side * (r - 0.5))} ${n(y - 4.6)}q${reach} 0.6 ${reach} 4.6t${-reach} 4.6`;
        out.behind.push({ d, line: '#2b3036', width: 2.8 }, { d, line: '#aeb6be', width: 1.5 });
        this.seen(r + 7, y);
        return;
      }
      case 'fins': {
        const [near, far] = [r - 1, r + f.out];
        const d = [1, -1].map((s) => polygon([[s * near, y - f.h / 2], [s * far, y - f.h * 0.3], [s * far, y + f.h * 0.22], [s * near, y + f.h / 2]])).join('');
        out.behind.push({ d, fill: this.metal(f.on ?? 'body', p, 'along') });
        this.seen(far, y);
        return;
      }
      case 'guard': {
        const end = f.reach * this.wide;
        const arm = this.metal('body', p, 'along');
        const both = (from: number, to: number, half: number, corner = 0.6) =>
          pill(from, y - half, to - from, 2 * half, corner) + pill(-to, y - half, to - from, 2 * half, corner);
        out.behind.push(
          { d: both(r - 2, end - 1, f.r - 1), fill: '#0b0c0e' },
          { d: both(r - 2, r + 5, f.r + 1.6), fill: arm },
          { d: both(r + 6.2, end - 7.2, f.r), fill: arm },
          { d: both(end - 6.2, end, f.r + 1.2), fill: this.metal('bright', p, 'along') },
          { d: both(end - 3.6, end - 2.8, f.r + 1.2, 0), fill: '#000', opacity: 0.55 },
          { d: both(r + 9, end - 10, f.r * 0.32, 9), fill: '#08090b' },
        );
        this.seen(end, y);
        return;
      }
      case 'window': {
        const half = f.style === 'cage' ? r - 1 : Math.min((f.w * this.wide) / 2, r - 2);
        const { layers, crystal } = crystalBehind({ style: f.style, y, h: f.h, half, frame: this.metal('accent', p), plate: this.overlay('plate') });
        out.front.push(...layers);
        out.crystals.push(crystal);
      }
    }
  }

  private radiusAt(p: PartPlacement, at: number): number {
    let y = 0;
    for (const s of p.part.sections) {
      if (at <= y + s.h) return (s.r + ((s.r2 ?? s.r) - s.r) * ((at - y) / s.h)) * this.wide;
      y += s.h;
    }
    return 15 * this.wide;
  }
}

const FORM = { bead: 'round', cove: 'hollow', dome: 'end' } as const;

function outline(s: Section, y: number, r: number, r2: number): string {
  const end = n(y + s.h);
  if (s.form === 'bead') {
    const e = Math.min(s.h / 2, 2.8);
    const arc = `A${n(e)} ${n(s.h / 2)} 0 0 1`;
    return `M${n(e - r)} ${n(y)}H${n(r - e)}${arc} ${n(r - e)} ${end}H${n(e - r)}${arc} ${n(e - r)} ${n(y)}z`;
  }
  if (s.form === 'cove') {
    const waist = Math.min(r, r2) - Math.min(s.h * 0.35, 5);
    return `M${n(-r)} ${n(y)}H${n(r)}Q${n(waist)} ${n(y + s.h / 2)} ${n(r2)} ${end}H${n(-r2)}Q${n(-waist)} ${n(y + s.h / 2)} ${n(-r)} ${n(y)}z`;
  }
  if (s.form === 'dome') {
    const [side, near] = [n(y + s.h * 0.55), r2 + (r - r2) * 0.6];
    return `M${n(-r)} ${n(y)}H${n(r)}C${n(r)} ${side} ${n(near)} ${end} ${n(r2)} ${end}H${n(-r2)}C${n(-near)} ${end} ${n(-r)} ${side} ${n(-r)} ${n(y)}z`;
  }
  return polygon([[-r, y], [r, y], [r2, y + s.h], [-r2, y + s.h]]);
}

const known = new WeakMap<HiltDesign, { hilt: ComposedHilt | null; drawings: Map<string, HiltDrawing> }>();

function remembered(design: HiltDesign) {
  let of = known.get(design);
  if (!of) known.set(design, (of = { hilt: composeHilt(design), drawings: new Map() }));
  return of;
}

/**
 * The drawing of a hilt that is `length` CSS pixels long. Kept for each design
 * object, so a page full of the same hilt works it out once.
 */
export function drawHilt(design: HiltDesign, length: number, accent?: string): HiltDrawing | null {
  const { hilt, drawings } = remembered(design);
  if (!hilt) return null;
  // Rounded, so hilts of nearly the same size share a drawing.
  const px = 2 ** (Math.round(Math.log2(Math.max(length / hilt.totalHeight, 0.05)) * 2) / 2);
  const key = `${px}|${accent ?? ''}`;
  let drawing = drawings.get(key);
  if (!drawing) drawings.set(key, (drawing = new Drafter(design, hilt, px, accent).drawing()));
  return drawing;
}

/** Across, a picture has two inches of room, and more when the hilt has arms or a bend. */
export const pictureWidth = (drawing: HiltDrawing): number => Math.max(2 * UNITS_PER_INCH, 2 * Math.ceil(drawing.reach));

/** How big the hilt is in real life. Null when none of its parts exist. */
export function hiltSize(design: HiltDesign): HiltSize | null {
  const { hilt } = remembered(design);
  const drawing = drawHilt(design, 300);
  if (!hilt || !drawing) return null;
  return {
    length: drawing.height / UNITS_PER_INCH,
    picture: pictureWidth(drawing) / UNITS_PER_INCH,
    widest: (2 * drawing.reach) / UNITS_PER_INCH,
    emitter: emitterWidth(hilt),
    guard: guardOf(hilt),
  };
}
