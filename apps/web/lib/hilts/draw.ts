/**
 * Turns a hilt into the few flat shapes and gradients that make it look round.
 * No filters: there can be hundreds of hilts on a page. A small hilt leaves
 * out what is finer than a pixel and gets heavier lines instead.
 *
 * The hilt stands upright with the blade end at the top and its middle at x 0.
 */

import { composeHilt, emitterWidth, guardOf } from './composer';
import { crystalBehind, type Crystal } from './crystal';
import { USUAL_ACCENT, USUAL_WRAP, facetStops, finishOf, shade, shadeStops, type Finish } from './finishes';
import {
  RIB_SHARE, SCREEN_BARS, TRACK_OUT, beadRound, chainLinks, clawAt, coveWaist, domeEdge, facetEdges, facing, fluteHalf, fluteInset, round360, slotInset, steps, trackHalf,
  trackInset, zigzag,
} from './forms';
import { TONES, TONES_BELOW, TONE_ORDER, overlayPaint, type OverlayName, type Paint, type Tone } from './paints';
import { across, band, blob, chance, ellipse, line, n, oval, pill, polygon, rad, rect, wound } from './paths';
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
  /** Between two pieces of a smooth curve, where a dark edge would show. */
  private smooth = false;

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
    const at = (i: number) => s.r + (((s.r2 ?? s.r) - s.r) * i) / pieces;
    for (let i = 0; i < pieces; i++) {
      const { x, y, angle, at: done } = this.now;
      this.stretches.push(new Stretch(x - Math.sin(rad(angle)) * done, y + Math.cos(rad(angle)) * done, angle + bend / pieces));
      if (ribs) {
        this.section({ h: h * RIB_SHARE, r: at(i), on: s.on }, p);
        this.section({ h: h * (1 - RIB_SHARE), r: at(i) - ribs.depth, on: s.on === 'dark' ? 'accent' : 'dark' }, p);
      } else {
        // A little longer than it is, so no gap opens on the outside of the curve.
        this.section({ h: h + 1.4, r: at(i), r2: at(i + 1), on: s.on, cut: s.cut }, p);
        this.now.at -= 1.4;
        this.smooth = true;
      }
    }
    this.smooth = false;
  }

  private section(s: Section, p: PartPlacement) {
    const out = this.now;
    const { fine, hair, last } = this;
    const y = out.at;
    const [r, r2] = [s.r * this.wide, (s.r2 ?? s.r) * this.wide];
    const on = s.on ?? 'body';
    const c = s.cut;
    const fill = c?.kind === 'facets' ? this.facets(on, p, c.count) : this.metal(on, p);
    const shape = c?.kind === 'facets' ? band(facetEdges(c.count).at(-1)! * r, y, s.h) : outline(s, y, r, r2);
    if (c?.kind !== 'bars' && c?.kind !== 'slant' && !this.smooth) out.outline += shape;

    if (c?.kind === 'ribs') this.ribs(c, s.h, y, r, fill);
    else if (c?.kind === 'bars') this.bars(c, s.h, y, r, fill);
    else if (c?.kind === 'slant') this.slant(s.h, y, r, fill);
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

  private ribs({ every, depth, share = RIB_SHARE }: CutOf<'ribs'>, h: number, y: number, r: number, fill: string) {
    const out = this.now;
    const { count, pitch } = steps(h, every);
    out.body(fill, r - depth, band(r - depth, y, h));
    for (let i = 0; i < count; i++) {
      const top = y + i * pitch;
      out.body(fill, r, pill(-r, top, 2 * r, pitch * share, 0.8));
      out.tone('seam', band(r - depth, top + pitch * share, pitch * (1 - share)));
      if (this.fine) out.tone('glint', band(r, top, this.hair * 0.8));
    }
  }

  /** Flat sides: each has one shade, and the edge between two of them catches the light. */
  private facets(on: Surface, p: PartPlacement, count: number): string {
    const { color, sheen } = this.surface(on, p);
    const name = `facets${count}-${sheen}-${color.replace(/\W/g, '')}`;
    this.paints.set(name, { kind: 'across', stops: facetStops(color, sheen, count) });
    return `@${name}`;
  }

  private bars(c: CutOf<'bars'>, h: number, y: number, r: number, fill: string) {
    const out = this.now;
    const [core, half] = [c.core * this.wide, (c.width * this.wide) / 2];
    out.outline += band(core, y, h);
    out.body('#141619', core, band(core, y, h));
    out.over.push({ d: band(core, y, h), fill: this.overlay('hollow') });
    for (const a of round360(c.count)) {
      const x = (r - half) * Math.sin(rad(a));
      const d = pill(x - half, y - 0.4, 2 * half, h + 0.8, 0.5);
      if (Math.abs(a) > 91) out.behind.push({ d, fill: '#33383e' });
      else out.over.push({ d: pill(x - half + 0.8, y, 2 * half + 0.4, h, 0.5), fill: '#000', opacity: 0.5 }, { d, fill });
    }
  }

  private slant(h: number, y: number, r: number, fill: string) {
    const out = this.now;
    const inner = Math.min(r - 2.4, 13 * this.wide);
    const shape = polygon([[-r, y], [r, y + h], [-r, y + h]]);
    out.outline += band(inner, y, h) + shape;
    this.paints.set('inside', { kind: 'across', stops: shadeStops('#1a1c20', 'matte') });
    out.body('@inside', inner, band(inner, y, h));
    // The gradient has to be as wide as the hilt, and it is: the shape touches both sides.
    out.over.push({ d: polygon([[-r, y], [r, y + h], [r, y + h], [-r, y - 0.8]]), fill: '#000', opacity: 0.5 }, { d: shape, fill });
    if (!this.tiny) out.over.push({ d: line([[0.6 - r, y + 0.6], [r - 0.6, y + h - 0.6]]), line: '#eef2f5', width: Math.max(0.9, this.hair), opacity: 0.8 });
  }


  private texture(s: Section, y: number, r: number, p: PartPlacement) {
    const out = this.now;
    const { fine, hair } = this;
    const c = s.cut!;
    const end = y + s.h;
    switch (c.kind) {
      case 'ribs': return;
      case 'rings': {
        const { count, pitch } = steps(s.h, c.every);
        for (let i = 0; i < count; i++) {
          const at = y + (i + 0.5) * pitch;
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
        const [half, inset] = [fluteHalf(c.count), fluteInset(s.h)];
        for (const a of facing(c.count, 84)) {
          const [left, middle, right] = [across(r, a - half), across(r, a + half * 0.45), across(r, a + half)];
          out.tone('hole', pill(left, y + inset, right - left, s.h - 2 * inset, (right - left) / 2));
          if (fine) out.tone('lip', pill(middle, y + inset * 1.6, right - middle, s.h - 3.2 * inset, (right - middle) / 2));
        }
        return;
      }
      case 'tracks': {
        const [raised, half, inset] = [r + TRACK_OUT, trackHalf(c.count), trackInset(s.h)];
        const [from, h] = [y + inset, s.h - 2 * inset];
        for (const a of facing(c.count, 100)) {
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
        const { count: turns, pitch } = steps(s.h, c.every, 2);
        for (let i = -1; i <= turns; i++) {
          const seam = (a: number) => y + (i + 0.5) * pitch + (a / 180) * pitch;
          if (fine) out.tone('fold', wound(r, y, end, pitch * 0.42, (a) => seam(a) + pitch * 0.2));
          out.tone('crease', wound(r, y, end, hair * 1.3, seam));
          if (fine) out.tone('ridge', wound(r, y, end, hair, (a) => seam(a) - hair * 1.3));
        }
        return;
      }
      case 'cross': {
        const { count: crossings, pitch } = steps(s.h, c.every, 2);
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
        const inset = slotInset(pitch);
        const lean = Math.tan(rad(c.lean ?? 0));
        let [holes, rims] = ['', ''];
        for (let row = 0; row < rows; row++) {
          for (const a of facing(c.count, 78)) {
            const [top, h] = [y + row * pitch + inset, pitch - 2 * inset];
            if (lean) {
              // Follows the round of the hilt, so it leans less at the sides.
              const [half, middle] = [((c.width ?? 5) * this.wide) / 2, top + h / 2];
              const at = (off: number, down: number) => across(r, a + ((off + lean * (down - middle)) / r) * (180 / Math.PI));
              const slot = (k: number) => polygon([[-1, half], [-0.5, half * 0.3], [0.5, half * 0.3], [1, half], [1, h - half], [0.5, h - half * 0.3], [-0.5, h - half * 0.3], [-1, h - half]]
                .map(([side, down]) => [at(side! * half, top + down!) + k, top + down! + k] as const));
              holes += slot(0);
              rims += slot(hair * 0.7);
            } else {
              const w = (c.width ?? 5) * this.wide * Math.cos(rad(a));
              const x = across(r, a) - w / 2;
              holes += pill(x, top, w, h, w / 2);
              rims += pill(x + hair * 0.8, top + hair * 0.6, w, h, w / 2);
            }
          }
        }
        this.holes(holes, rims, c.core, p);
        return;
      }
      case 'holes': {
        const pitch = s.h / c.rows;
        let [holes, rims] = ['', ''];
        for (let row = 0; row < c.rows; row++) {
          for (const a of facing(c.count, 76, row % 2 === 1)) {
            const [rx, cx, cy] = [c.size * Math.cos(rad(a)), across(r, a), y + (row + 0.5) * pitch];
            holes += ellipse(cx, cy, rx, c.size);
            rims += ellipse(cx + hair * 0.6, cy + hair * 0.6, rx, c.size);
          }
        }
        this.holes(holes, rims, c.core, p);
        return;
      }
      case 'spiral': {
        const every = c.lead / c.count;
        for (let i = -Math.ceil((c.lead / 4) / every) - 1; i * every < s.h + c.lead / 4; i++) {
          const middle = (off: number) => (a: number) => y + (i + off) * every + (a / 360) * c.lead;
          out.tone('crease', wound(r, y, end, every * 0.5, middle(0.71)));
          if (this.tiny) continue;
          out.tone('seam', wound(r, y, end, every * 0.24, middle(0.68)));
          if (fine) out.tone('ridge', wound(r, y, end, every * 0.12, middle(0.94)));
        }
        return;
      }
      case 'zigzag': {
        if (this.tiny) return;
        const { count, pitch } = steps(s.h, c.every);
        const step = 180 / c.count;
        const corners = Array.from({ length: 2 * c.count + 1 }, (_, i) => -180 + i * step).filter((a) => Math.abs(a) < 90);
        const angles = [-90, ...corners, 90];
        for (let i = -2; i <= count; i++) {
          const middle = (a: number) => y + (i + 0.85) * pitch + zigzag(a, c.count, c.every);
          out.tone('seam', wound(r, y, end, Math.max(hair, pitch * 0.24), middle, angles));
          if (fine) out.tone('ridge', wound(r, y, end, hair * 0.9, (a) => middle(a) + pitch * 0.12 + hair * 0.45, angles));
        }
        return;
      }
      case 'stack': {
        const { count, pitch } = steps(s.h, c.every);
        if (pitch * this.px < 1.4) {
          out.tone('shade', band(r, y, s.h));
          return;
        }
        for (let i = 0; i < count; i++) {
          const ring = band(r, y + i * pitch, pitch);
          for (const tone of STACK[i % STACK.length]!) out.tone(tone, ring);
          out.tone('seam', band(r, y + i * pitch - hair / 2, hair));
          if (fine) out.tone('ridge', band(r, y + (i + 0.3) * pitch, pitch * 0.2));
        }
        return;
      }
      case 'studs': {
        if (!fine) {
          out.tone('shade', band(r, y, s.h));
          return;
        }
        const pitch = s.h / c.rows;
        let [under, studs] = ['', ''];
        for (let row = 0; row < c.rows; row++) {
          for (const a of facing(c.count, 88, row % 2 === 1)) {
            const [squash, cy] = [Math.max(0.2, Math.cos(rad(a))), y + (row + 0.5) * pitch];
            const spot = (size: number, dx: number, dy: number) => ellipse(across(r + 0.5, a) + dx, cy + dy, size * squash, size);
            under += spot(c.size + 0.3, 0.45, 0.35);
            studs += spot(c.size, 0, 0);
            out.tone('rim', spot(c.size * 0.36, -c.size * 0.34 * squash, -c.size * 0.3));
          }
        }
        out.body('#08090b', r + 0.5, under);
        out.body(this.metal(s.on ?? 'body', p), r + 0.51, studs);
        return;
      }
      case 'facets':
        if (this.tiny) return;
        for (const x of facetEdges(c.count).slice(1, -1)) out.tone('lip', rect(x * r - hair * 0.6, y, hair * 1.2, s.h));
        return;
      case 'wood':
      case 'carbon':
        if (fine) out.over.push({ d: band(r, y, s.h), fill: this.overlay(c.kind) });
        else if (c.kind === 'carbon') out.tone('shade', band(r, y, s.h));
    }
  }

  /** Openings: dark inside, or with another metal behind them. */
  private holes(d: string, rims: string, core: Surface | undefined, p: PartPlacement) {
    if (!core) {
      if (this.fine) this.now.tone('rim', rims);
      this.now.tone('hole', d);
      return;
    }
    if (this.fine) this.now.over.push({ d: rims, ...TONES.rim });
    this.now.over.push({ d, fill: shade(this.surface(core, p).color, -0.3) }, { d, fill: this.overlay('under') });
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
        const d = [1, -1].map((side) => polygon([[side * near, y - f.h / 2], [side * far, y - f.h * 0.3], [side * far, y + f.h * 0.22], [side * near, y + f.h / 2]])).join('');
        out.behind.push({ d, fill: this.metal(f.on ?? 'body', p, 'along') });
        this.seen(far, y);
        return;
      }
      case 'guard': {
        const end = f.reach * this.wide;
        const r2 = f.r2 ?? f.r;
        const arm = this.metal('body', p, 'along');
        const both = (from: number, to: number, half: number, corner = 0.6) =>
          pill(from, y - half, to - from, 2 * half, corner) + pill(-to, y - half, to - from, 2 * half, corner);
        const [near, far] = [r + 6.2, end - 7.2];
        out.behind.push(
          { d: both(r - 2, end - 1, Math.min(f.r, r2) - 1), fill: '#0b0c0e' },
          { d: both(r - 2, r + 5, f.r + 1.6), fill: arm },
          { d: r2 === f.r ? both(near, far, f.r) : [1, -1].map((s) => polygon([[s * near, y - f.r], [s * far, y - r2], [s * far, y + r2], [s * near, y + f.r]])).join(''), fill: arm },
          { d: both(end - 6.2, end, r2 + 1.2), fill: this.metal('bright', p, 'along') },
          { d: both(end - 3.6, end - 2.8, r2 + 1.2, 0), fill: '#000', opacity: 0.55 },
        );
        if (r2 === f.r) out.behind.push({ d: both(r + 9, end - 10, f.r * 0.32, 9), fill: '#08090b' });
        this.seen(end, y);
        return;
      }
      case 'claws': {
        const at = [0, 0.12, 0.3, 0.6, 1].map((t) => clawAt(f, r, t));
        const prong = (a: number) => polygon([
          ...at.map((c) => [Math.min(across(c.r, a - c.half), a > 0 ? across(c.r - c.thick, a - c.half) : 99), y + c.down] as const),
          ...[...at].reverse().map((c) => [Math.max(across(c.r, a + c.half), a < 0 ? across(c.r - c.thick, a + c.half) : -99), y + c.down] as const),
        ]);
        const [front, back] = [round360(f.count).filter((a) => Math.abs(a) <= 91), round360(f.count).filter((a) => Math.abs(a) > 91)];
        const d = front.map(prong).join('');
        const fill = this.metal(f.on ?? 'body', p);
        // From behind you only see the edges that stick out.
        if (back.length > 0) out.behind.push({ d: back.map((a) => prong(Math.sign(a) * (180 - Math.abs(a)))).join(''), fill: '#2b2f34' });
        out.front.push({ d, fill: '#000', opacity: 0.6, line: '#000', width: 1.6 }, { d, fill });
        if (this.fine) out.front.push({ d: front.map((a) => line(at.map((c) => [across(c.r, a), y + c.down]))).join(''), line: '#fff', width: this.hair * 0.7, opacity: 0.4 });
        this.seen(r + f.out, y);
        return;
      }
      case 'toggle': {
        const x = (out: number) => f.side * (r + out);
        const stick = line([[x(0.8), y], [x(3), y - 1.2], [x(6), y - 2.8]]);
        out.behind.push(
          { d: rect(Math.min(x(-1), x(1.6)), y - 3.6, 2.6, 7.2), fill: this.metal('dark', p, 'along') },
          { d: stick, line: '#2b3036', width: 3.1 }, { d: stick, line: '#bcc4cc', width: 1.8 },
        );
        this.seen(r + 7, y);
        return;
      }
      case 'dial': {
        const s = f.size;
        const teeth = Array.from({ length: 48 }, (_, i) => { const [a, size] = [rad(i * 7.5), s - (i % 2) * 0.4]; return [size * Math.cos(a), y + size * Math.sin(a)] as const; });
        out.front.push(
          { d: ellipse(0.5, y + 0.6, s + 2, s + 2), fill: '#000', opacity: 0.5 },
          { d: ellipse(0, y, s + 1.7, s + 1.7), fill: this.metal('dark', p, 'along') },
          { d: this.fine ? polygon(teeth) : ellipse(0, y, s, s), fill: this.metal(f.on ?? 'accent', p, 'along') },
          { d: ellipse(0, y, s * 0.78, s * 0.78), fill: '#000', opacity: 0.35 },
          { d: ellipse(0, y, s * 0.74, s * 0.74), fill: this.metal(f.on ?? 'accent', p) },
          { d: rect(-0.35, y - s * 0.68, 0.7, s * 0.6), fill: '#e8ecf0' },
        );
        return;
      }
      case 'screen': {
        const [w, h] = [f.w * this.wide, f.h];
        const step = (h - 3) / SCREEN_BARS.length;
        const bars = SCREEN_BARS.map((long, i) => {
          const reach = (w / 2 - 1.4) * long;
          return rect(-reach, y + (i - (SCREEN_BARS.length - 1) / 2) * step - step * 0.28, 2 * reach, step * 0.56);
        });
        out.front.push(
          { d: pill(-w / 2 - 0.8, y - h / 2 - 0.6, w + 2.6, h + 2.8, 2), fill: '#000', opacity: 0.5 },
          { d: pill(-w / 2 - 1.4, y - h / 2 - 1.4, w + 2.8, h + 2.8, 1.8), fill: '#23262a' },
          { d: pill(-w / 2 - 1.4, y - h / 2 - 1.4, w + 2.8, h + 2.8, 1.8), fill: this.overlay('plate') },
          { d: pill(-w / 2, y - h / 2, w, h, 0.8), fill: '#07080b' },
          { d: bars.join(''), fill: f.color, opacity: 0.95 },
          { d: polygon([[-w / 2, y - h / 2], [-w / 2 + w * 0.42, y - h / 2], [-w / 2 + w * 0.2, y + h / 2], [-w / 2, y + h / 2]]), fill: '#fff', opacity: 0.1 },
        );
        return;
      }
      case 'lights': {
        const half = ((f.count - 1) * f.gap) / 2;
        const spots = (size: number, off = 0) => Array.from({ length: f.count }, (_, i) => ellipse(off, y - half + i * f.gap + off, size, size));
        const plate = (more: number) => pill(-2.6 - more, y - half - 2.6 - more, 5.2 + 2 * more, 2 * half + 5.2 + 2 * more, 2.4 + more);
        out.front.push({ d: plate(0.5), fill: '#000', opacity: 0.45 }, { d: plate(0), fill: '#1b1d20' }, { d: plate(0), fill: this.overlay('plate') });
        out.front.push({ d: spots(1.4).join(''), fill: f.color });
        if (this.fine) out.front.push(...spots(1.4).map((d) => ({ d, fill: this.overlay('dome') })));
        return;
      }
      case 'chain': {
        const d = chainLinks(f.h).map((link) => {
          const [cx, cy] = [f.side * (r + link.out), y + link.down];
          const lean = f.side * link.lean;
          const [sin, cos] = [2.8 * Math.sin(rad(lean)), 2.8 * Math.cos(rad(lean))];
          return link.flat ? line([[cx - sin, cy - cos], [cx + sin, cy + cos]]) : oval(cx, cy, 1.7, 2.8, -lean);
        }).join('');
        out.behind.push({ d, line: '#20242a', width: 2.2 }, { d, line: '#aeb6be', width: 1.1 });
        this.seen(r + 9.5, y);
        return;
      }
      case 'pipe': {
        const back = Math.abs(f.angle) > 91;
        const a = back ? Math.sign(f.angle) * 180 - f.angle : f.angle;
        const x = across(r + 0.9, a);
        const to = back ? out.behind : out.front;
        to.push({ d: pill(x - 0.7, y + 0.6, 3, f.h - 0.4, 1.3), fill: '#000', opacity: 0.55 }, { d: pill(x - 1.3, y, 2.6, f.h, 1.3), fill: this.metal(f.on ?? 'bright', p) });
        for (const t of [0.16, 0.84]) {
          const [from, end] = [Math.min(across(r + 2.7, a - 9), x - 1.6), Math.max(across(r + 2.7, a + 9), x + 1.6)];
          to.push({ d: pill(from, y + f.h * t - 1.4, end - from, 2.8, 0.5), fill: this.metal('dark', p, 'along') });
        }
        this.seen(r + 2.7, y);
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

type CutOf<K> = Extract<Section['cut'], { kind: K }>;

/** Leather from different hides: no two rings next to each other look the same. */
const STACK: ReadonlyArray<readonly Tone[]> = [[], ['stain', 'shade'], ['fold'], ['shade', 'fold']];

const FORM = { bead: 'round', cove: 'hollow', dome: 'end' } as const;

function outline(s: Section, y: number, r: number, r2: number): string {
  const end = n(y + s.h);
  if (s.form === 'bead') {
    const e = beadRound(s.h);
    const arc = `A${n(e)} ${n(s.h / 2)} 0 0 1`;
    return `M${n(e - r)} ${n(y)}H${n(r - e)}${arc} ${n(r - e)} ${end}H${n(e - r)}${arc} ${n(e - r)} ${n(y)}z`;
  }
  if (s.form === 'cove') {
    const waist = coveWaist(s.h, r, r2);
    return `M${n(-r)} ${n(y)}H${n(r)}Q${n(waist)} ${n(y + s.h / 2)} ${n(r2)} ${end}H${n(-r2)}Q${n(-waist)} ${n(y + s.h / 2)} ${n(-r)} ${n(y)}z`;
  }
  if (s.form === 'dome') {
    const [side, near] = [n(y + s.h * domeEdge.at), r2 + (r - r2) * domeEdge.near];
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
