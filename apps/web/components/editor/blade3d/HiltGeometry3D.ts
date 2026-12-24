// The hilt as solids, from the same sections and fittings as the drawing in
// `lib/hilts/draw.ts`, on the blade's scale. Its middle is the Y axis, the
// blade comes out at 0 and the hilt goes down from there. The side with the
// buttons looks at +Z.

import * as THREE from 'three';
import { INCH_3D } from './BladeGeometry';
import { composeHilt } from '@/lib/hilts';
import { USUAL_ACCENT, USUAL_WRAP, finishOf, type Sheen } from '@/lib/hilts/finishes';
import { UNITS_PER_INCH, type Fitting, type HiltDesign, type PartPlacement, type Section, type Surface } from '@/lib/hilts/types';

const UNIT = INCH_3D / UNITS_PER_INCH;
const AROUND = 48;

/** What light does on each kind of surface. */
const SHINE: Record<Sheen, { metalness: number; roughness: number }> = {
  polished: { metalness: 0.95, roughness: 0.2 },
  brushed: { metalness: 0.9, roughness: 0.38 },
  satin: { metalness: 0.65, roughness: 0.42 },
  worn: { metalness: 0.8, roughness: 0.55 },
  coat: { metalness: 0.05, roughness: 0.35 },
  matte: { metalness: 0, roughness: 0.85 },
};

export interface HiltSolid {
  geometry: THREE.BufferGeometry;
  /** Solids with the same name can share a material. */
  material: string;
  color: string;
  metalness: number;
  roughness: number;
  /** `crystal` shines in the color of the crystal chamber, `light` in its own. */
  glow?: 'crystal' | 'light';
}

const rad = (degrees: number) => (degrees * Math.PI) / 180;

/** Half the width of a section, `t` of the way down it. Same outlines as the drawing. */
function radiusAlong(s: Section, r: number, r2: number, t: number): number {
  const straight = r + (r2 - r) * t;
  if (s.form === 'bead') {
    const round = Math.min(s.h / 2, 2.8);
    return r - round + round * Math.sqrt(1 - (2 * t - 1) ** 2);
  }
  if (s.form === 'cove') return straight - 2 * t * (1 - t) * Math.min(s.h * 0.35, 5);
  if (s.form === 'dome') return r2 + (r - r2) * Math.sqrt(1 - t * t);
  return straight;
}

class Builder {
  readonly solids: HiltSolid[] = [];
  /** Where the next section starts, and which way it goes. */
  private place = new THREE.Matrix4();
  private wide: number;

  constructor(private design: HiltDesign, widthFactor: number) {
    this.wide = widthFactor;
  }

  part(p: PartPlacement) {
    const starts: Array<{ from: number; h: number; r: number; r2: number; place: THREE.Matrix4 }> = [];
    let from = 0;
    for (const s of p.part.sections) {
      starts.push({ from, h: s.h, r: s.r * this.wide, r2: (s.r2 ?? s.r) * this.wide, place: this.place.clone() });
      if (s.bend) this.curve(s, s.bend, p);
      else this.section(s, p);
      from += s.h;
    }
    for (const f of p.part.fittings) {
      const on = starts.find((s) => f.at <= s.from + s.h) ?? starts[starts.length - 1];
      if (on) this.fitting(f, p, on.place, f.at - on.from, on.r + (on.r2 - on.r) * Math.min(1, (f.at - on.from) / on.h));
    }
  }

  private surface(on: Surface, p: PartPlacement): Pick<HiltSolid, 'color' | 'metalness' | 'roughness'> {
    const look = (color: string, sheen: Sheen) => ({ color, ...SHINE[sheen] });
    switch (on) {
      case 'bright': return look(finishOf('steel').color, 'polished');
      case 'dark': return look('#141619', 'satin');
      case 'wrap': return look(this.design.wrap ?? USUAL_WRAP, 'matte');
      case 'accent': return look(p.accentColor ?? this.design.accent ?? USUAL_ACCENT, 'polished');
      case 'body': {
        const finish = finishOf(p.finish ?? this.design.finish);
        return look(finish.color, finish.sheen);
      }
    }
  }

  private add(geometry: THREE.BufferGeometry, place: THREE.Matrix4, look: Pick<HiltSolid, 'color' | 'metalness' | 'roughness'>, glow?: HiltSolid['glow']) {
    geometry.applyMatrix4(place).scale(UNIT, UNIT, UNIT);
    this.solids.push({ geometry, ...look, glow, material: `${look.color} ${look.metalness} ${look.roughness} ${glow ?? ''}` });
  }

  private down(h: number, bend = 0) {
    // Turning left or right on the screen is turning about the axis that looks at us.
    this.place.multiply(new THREE.Matrix4().makeTranslation(0, -h, 0)).multiply(new THREE.Matrix4().makeRotationZ(-rad(bend)));
  }

  private curve(s: Section, bend: number, p: PartPlacement) {
    const pieces = Math.max(4, Math.round(s.h / 5));
    this.down(0, bend / pieces / 2);
    for (let i = 0; i < pieces; i++) {
      // A little longer than it is, so no gap opens on the outside of the curve.
      this.turned({ ...s, h: s.h / pieces + 1.4 }, p);
      this.down(s.h / pieces, i < pieces - 1 ? bend / pieces : bend / pieces / 2);
    }
  }

  private section(s: Section, p: PartPlacement) {
    this.turned(s, p);
    this.texture(s, p);
    this.down(s.h);
  }

  /** The section itself, closed at both ends. */
  private turned(s: Section, p: PartPlacement) {
    const [r, r2] = [s.r * this.wide, (s.r2 ?? s.r) * this.wide];
    const points: THREE.Vector2[] = [new THREE.Vector2(0, 0)];
    if (s.cut?.kind === 'ribs') {
      const count = Math.max(1, Math.round(s.h / s.cut.every));
      const pitch = s.h / count;
      for (let i = 0; i < count; i++) {
        const inner = r - s.cut.depth;
        const [a, b, c] = [-i * pitch, -(i + 0.64) * pitch, -(i + 1) * pitch];
        points.push(new THREE.Vector2(r, a), new THREE.Vector2(r, b), new THREE.Vector2(inner, b), new THREE.Vector2(inner, c));
      }
    } else {
      const steps = s.form ? 8 : 1;
      for (let i = 0; i <= steps; i++) points.push(new THREE.Vector2(radiusAlong(s, r, r2, i / steps), (-s.h * i) / steps));
    }
    points.push(new THREE.Vector2(0, -s.h));
    // From the bottom up, or the lathe turns its faces inward. Flat faces keep the edges crisp.
    const flat = new THREE.LatheGeometry(points.reverse(), AROUND).toNonIndexed();
    this.add(roundNormals(flat), this.place, this.surface(s.on ?? 'body', p));
  }

  /** Something small on the outside, `angle` degrees round from the front. */
  private outside(geometry: THREE.BufferGeometry, place: THREE.Matrix4, y: number, r: number, angle: number, look: Pick<HiltSolid, 'color' | 'metalness' | 'roughness'>, glow?: HiltSolid['glow']) {
    const at = place.clone()
      .multiply(new THREE.Matrix4().makeRotationY(rad(angle)))
      .multiply(new THREE.Matrix4().makeTranslation(0, -y, r));
    this.add(geometry, at, look, glow);
  }

  private texture(s: Section, p: PartPlacement) {
    const c = s.cut;
    if (!c) return;
    const r = s.r * this.wide;
    const dark = this.surface('dark', p);
    const each = (count: number, make: (angle: number) => void) => {
      for (let i = 0; i < count; i++) make((360 * i) / count);
    };
    switch (c.kind) {
      case 'rings':
      case 'strap': {
        const count = Math.max(1, Math.round(s.h / c.every));
        for (let i = 0; i < count; i++) {
          const line = new THREE.CylinderGeometry(r + 0.06, r + 0.06, 0.7, AROUND, 1, true);
          this.outside(line, this.place, ((i + 0.5) * s.h) / count, 0, 0, dark);
        }
        return;
      }
      case 'tracks':
        each(c.count, (a) => this.outside(new THREE.BoxGeometry(2 * r * Math.sin(rad(Math.min(11, 86 / c.count))), s.h * 0.88, 2.4), this.place, s.h / 2, r, a, this.surface('wrap', p)));
        return;
      case 'flutes':
        each(c.count, (a) => this.outside(new THREE.BoxGeometry(2 * r * Math.sin(rad(104 / c.count)), s.h * 0.84, 0.5), this.place, s.h / 2, r - 0.1, a, dark));
        return;
      case 'slots': {
        const rows = c.rows ?? 1;
        const pitch = s.h / rows;
        for (let row = 0; row < rows; row++) {
          each(c.count, (a) => this.outside(new THREE.BoxGeometry((c.width ?? 5) * this.wide, pitch * 0.72, 0.6), this.place, (row + 0.5) * pitch, r - 0.1, a, dark));
        }
        return;
      }
      case 'holes':
        for (let row = 0; row < c.rows; row++) {
          each(c.count, (a) => this.outside(new THREE.CylinderGeometry(c.size, c.size, 0.6, 16).rotateX(Math.PI / 2), this.place, ((row + 0.5) * s.h) / c.rows, r - 0.1, a + (row % 2 ? 180 / c.count : 0), dark));
        }
        return;
      case 'cross':
      case 'knurl':
      case 'ribs':
        // Too fine to build. Ribs are in the outline already.
    }
  }

  private fitting(f: Fitting, p: PartPlacement, place: THREE.Matrix4, y: number, r: number) {
    const disc = (size: number, h: number) => new THREE.CylinderGeometry(size, size, h, 24).rotateX(Math.PI / 2);
    const bright = this.surface('bright', p);
    /** Sticks out at one side: `out` further than the hilt. */
    const side = (geometry: THREE.BufferGeometry, which: number, out: number, on: Surface) =>
      this.add(geometry, place.clone().multiply(new THREE.Matrix4().makeTranslation(which * out, -y, 0)), this.surface(on, p));
    switch (f.kind) {
      case 'button':
        this.outside(disc(f.size + 1.1, 2), place, y, r, f.angle ?? 0, bright);
        this.outside(disc(f.size, 3.4), place, y, r, f.angle ?? 0, { ...this.surface(f.on ?? 'accent', p), ...(f.color && { color: f.color }) });
        return;
      case 'screw':
        this.outside(disc(1.6, 1), place, y, r, f.angle, bright);
        return;
      case 'light':
        this.outside(disc(1.4, 1.6), place, y, r, f.angle ?? 0, { color: f.color, metalness: 0, roughness: 0.5 }, 'light');
        return;
      case 'box':
        this.outside(new THREE.BoxGeometry(f.w * this.wide, f.h, 5), place, y, r - 0.5, 0, this.surface(f.on ?? 'body', p));
        return;
      case 'lever':
        side(new THREE.BoxGeometry(f.out + 2, f.h, 7), f.side, r + f.out / 2 - 1, f.on ?? 'body');
        return;
      case 'knob':
        side(new THREE.CylinderGeometry(2.4, 2.4, 4.4, 20).rotateZ(Math.PI / 2), f.side, r + 1.2, 'bright');
        side(new THREE.CylinderGeometry(5.6, 5.6, 3.2, 28).rotateZ(Math.PI / 2), f.side, r + 4.2, 'bright');
        return;
      case 'loop':
        side(new THREE.TorusGeometry(4.6, 0.8, 10, 28), f.side, r + 2.6, 'bright');
        return;
      case 'fins':
        for (const which of [-1, 1]) side(new THREE.BoxGeometry(f.out + 2, f.h * 0.7, 3), which, r + f.out / 2 - 1, f.on ?? 'body');
        return;
      case 'guard': {
        const end = f.reach * this.wide;
        for (const which of [-1, 1]) {
          const arm = (from: number, to: number, size: number, on: Surface) =>
            side(new THREE.CylinderGeometry(size, size, to - from, 32).rotateZ(Math.PI / 2), which, (from + to) / 2, on);
          arm(r - 2, end - 1, f.r - 1, 'dark');
          arm(r - 2, r + 5, f.r + 1.6, 'body');
          arm(r + 6.2, end - 7.2, f.r, 'body');
          arm(end - 6.2, end, f.r + 1.2, 'bright');
        }
        return;
      }
      case 'window': {
        const w = Math.min(f.w * this.wide, 2 * r - 4);
        this.outside(new THREE.BoxGeometry(w + 3, f.h + 3, 2), place, y, r - 0.8, 0, this.surface('accent', p));
        this.outside(new THREE.CapsuleGeometry(w * 0.32, Math.max(1, f.h - w * 0.9), 6, 16), place, y, r - w * 0.1, 0, { color: '#ffffff', metalness: 0, roughness: 0.3 }, 'crystal');
      }
    }
  }
}

/** Smooth round the hilt, sharp where one ring meets the next. */
function roundNormals(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  geometry.computeVertexNormals();
  const at = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  for (let i = 0; i < at.count; i++) {
    const [x, z] = [at.getX(i), at.getZ(i)];
    const from = Math.hypot(x, z);
    if (from < 1e-6) continue;
    // Keep how far the face leans, but point it straight away from the middle at every corner.
    const out = Math.hypot(normal.getX(i), normal.getZ(i)) * Math.sign(normal.getX(i) * x + normal.getZ(i) * z || 1);
    normal.setXYZ(i, (x / from) * out, normal.getY(i), (z / from) * out);
  }
  return geometry;
}

export function buildHilt3D(design: HiltDesign): HiltSolid[] {
  const hilt = composeHilt(design);
  if (!hilt) return [];
  const builder = new Builder(design, hilt.widthFactor);
  for (const p of hilt.placements) builder.part(p);
  return builder.solids;
}
