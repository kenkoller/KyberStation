// Builds the solids of a hilt out of sheets: grids of points bent into any
// shape. Everything made of the same stuff goes into one geometry, so a whole
// hilt takes a handful of draw calls.

import * as THREE from 'three';

/** One point of a sheet. `shade` darkens it, for corners the light doesn't reach. */
export interface Point {
  x: number;
  y: number;
  z: number;
  u: number;
  v: number;
  shade: number;
}

/**
 * A grid of `cols` by `rows` faces. Its outside is where (down the rows) x
 * (along the columns) points. Points in the same place give no face.
 */
export interface Sheet {
  cols: number;
  rows: number;
  point: (col: number, row: number, out: Point) => void;
  /** The last column is the first one again. */
  closed?: boolean;
  /** Goes round the Y axis: smooth all the way round, also across the edge of a sheet. */
  round?: boolean;
}

/** Where a sheet goes, and how much its length is bent on the way there. */
export interface Frame {
  place: THREE.Matrix4;
  /** Radians over this length, turned about Z. */
  bend?: { turn: number; h: number };
}

/** Corners sharper than this (about 35 degrees) stay sharp. */
const CREASE = 0.82;
const TINY = 1e-5;

class Numbers {
  private data = new Float32Array(6144);
  length = 0;

  add(a: number, b: number, c?: number) {
    if (this.length + 3 > this.data.length) {
      const larger = new Float32Array(this.data.length * 2);
      larger.set(this.data);
      this.data = larger;
    }
    this.data[this.length++] = a;
    this.data[this.length++] = b;
    if (c !== undefined) this.data[this.length++] = c;
  }

  /** Whether two points, given by where they start, are in the same place. */
  near(a: number, b: number) {
    const d = this.data;
    return Math.abs(d[a]! - d[b]!) + Math.abs(d[a + 1]! - d[b + 1]!) + Math.abs(d[a + 2]! - d[b + 2]!) < 3e-7;
  }

  attribute(size: number) {
    return new THREE.BufferAttribute(this.data.slice(0, this.length), size);
  }
}

let grid = new Float64Array(0);
let faces = new Float64Array(0);
/** The vertices made for each point of a sheet: up to four, one for each side of an edge. */
let corners = new Int32Array(0);
const corner = [0, 0, 0, 0];
const point: Point = { x: 0, y: 0, z: 0, u: 0, v: 0, shade: 1 };

/** Everything on a hilt that is made of the same stuff. */
export class Skin {
  private at = new Numbers();
  private normal = new Numbers();
  private uv = new Numbers();
  private color = new Numbers();
  private index: number[] = [];
  /** The normals again, before the frame turned them. */
  private flat: number[] = [];

  constructor(private scale: number) {}

  sheet(frame: Frame, { cols, rows, point: make, closed = false, round = false }: Sheet) {
    const across = cols + 1;
    if (grid.length < across * (rows + 1) * 6) grid = new Float64Array(across * (rows + 1) * 12);
    if (faces.length < cols * rows * 3) faces = new Float64Array(cols * rows * 6);
    if (corners.length < across * (rows + 1) * 4) corners = new Int32Array(across * (rows + 1) * 8);
    corners.fill(-1, 0, across * (rows + 1) * 4);
    for (let r = 0, i = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++, i += 6) {
        point.u = point.v = 0;
        point.shade = 1;
        make(c, r, point);
        grid[i] = point.x; grid[i + 1] = point.y; grid[i + 2] = point.z;
        grid[i + 3] = point.u; grid[i + 4] = point.v; grid[i + 5] = point.shade;
      }
    }

    // Which way each face looks, from its two diagonals. All zero when it has no area.
    for (let r = 0, f = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++, f += 3) {
        const a = (r * across + c) * 6;
        const b = a + 6;
        const d = a + across * 6;
        const e = d + 6;
        const px = grid[d]! - grid[b]!, py = grid[d + 1]! - grid[b + 1]!, pz = grid[d + 2]! - grid[b + 2]!;
        const qx = grid[e]! - grid[a]!, qy = grid[e + 1]! - grid[a + 1]!, qz = grid[e + 2]! - grid[a + 2]!;
        const nx = py * qz - pz * qy, ny = pz * qx - px * qz, nz = px * qy - py * qx;
        const size = Math.sqrt(nx * nx + ny * ny + nz * nz);
        const k = size > TINY ? 1 / size : 0;
        faces[f] = nx * k; faces[f + 1] = ny * k; faces[f + 2] = nz * k;
      }
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const f = (r * cols + c) * 3;
        const fx = faces[f]!, fy = faces[f + 1]!, fz = faces[f + 2]!;
        if (fx === 0 && fy === 0 && fz === 0) continue;
        for (let k = 0; k < 4; k++) {
          const dc = k & 1;
          const dr = k >> 1;
          const at = (r + dr) * across + c + dc;
          const i = at * 6;
          let nx = 0, ny = 0, nz = 0;
          // The faces that meet in this corner, unless there is an edge between them.
          for (let rr = r + dr - 1; rr <= r + dr; rr++) {
            if (rr < 0 || rr >= rows) continue;
            for (let cc = c + dc - 1; cc <= c + dc; cc++) {
              const col = closed ? (cc + cols) % cols : cc;
              if (col < 0 || col >= cols) continue;
              const g = (rr * cols + col) * 3;
              if (faces[g]! * fx + faces[g + 1]! * fy + faces[g + 2]! * fz < CREASE) continue;
              nx += faces[g]!; ny += faces[g + 1]!; nz += faces[g + 2]!;
            }
          }
          const size = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
          nx /= size; ny /= size; nz /= size;
          if (round) {
            const x = grid[i]!, z = grid[i + 2]!;
            const out = Math.sqrt(nx * nx + nz * nz), from = Math.sqrt(x * x + z * z);
            const facing = nx * x + nz * z;
            if (out > 0.05 && from > TINY && Math.abs(facing) > 0.93 * out * from) {
              const way = (out / from) * Math.sign(facing);
              nx = x * way;
              nz = z * way;
            }
          }
          corner[k] = this.vertex(frame, at, i, nx, ny, nz);
        }
        const [a, b, d, e] = corner as [number, number, number, number];
        if (!this.same(a, d) && !this.same(a, b)) this.index.push(a, d, b);
        if (!this.same(d, e) && !this.same(b, e)) this.index.push(b, d, e);
      }
    }
  }

  /** A new vertex for a point of the sheet, or the one it already has for this direction. */
  private vertex(frame: Frame, at: number, i: number, nx: number, ny: number, nz: number): number {
    let free = at * 4;
    for (const end = free + 4; free < end && corners[free]! >= 0; free++) {
      if (this.looks(corners[free]!, nx, ny, nz)) return corners[free]!;
    }
    const made = this.at.length / 3;
    corners[free] = made;
    this.place(frame, grid[i]!, grid[i + 1]!, grid[i + 2]!, nx, ny, nz);
    this.flat.push(nx, ny, nz);
    this.uv.add(grid[i + 3]!, grid[i + 4]!);
    const shade = grid[i + 5]!;
    this.color.add(shade, shade, shade);
    return made;
  }

  private looks(vertex: number, nx: number, ny: number, nz: number): boolean {
    const i = vertex * 3;
    return this.flat[i]! * nx + this.flat[i + 1]! * ny + this.flat[i + 2]! * nz > 0.9999;
  }

  private same(a: number, b: number) {
    return this.at.near(a * 3, b * 3);
  }

  private place({ place: { elements: m }, bend }: Frame, x: number, y: number, z: number, nx: number, ny: number, nz: number) {
    if (bend) {
      const turned = (bend.turn * -y) / bend.h;
      const [sin, cos] = [Math.sin(turned), Math.cos(turned)];
      const radius = bend.h / bend.turn;
      [x, y] = [x * cos - radius * (1 - cos), -x * sin - radius * sin];
      [nx, ny] = [nx * cos + ny * sin, ny * cos - nx * sin];
    }
    const s = this.scale;
    this.at.add(
      (m[0]! * x + m[4]! * y + m[8]! * z + m[12]!) * s,
      (m[1]! * x + m[5]! * y + m[9]! * z + m[13]!) * s,
      (m[2]! * x + m[6]! * y + m[10]! * z + m[14]!) * s,
    );
    this.normal.add(m[0]! * nx + m[4]! * ny + m[8]! * nz, m[1]! * nx + m[5]! * ny + m[9]! * nz, m[2]! * nx + m[6]! * ny + m[10]! * nz);
  }

  geometry(): THREE.BufferGeometry {
    const made = new THREE.BufferGeometry();
    made.setAttribute('position', this.at.attribute(3));
    made.setAttribute('normal', this.normal.attribute(3));
    made.setAttribute('uv', this.uv.attribute(2));
    made.setAttribute('color', this.color.attribute(3));
    made.setIndex(new THREE.BufferAttribute(this.at.length / 3 > 65535 ? new Uint32Array(this.index) : new Uint16Array(this.index), 1));
    return made;
  }
}

/** The frame at the end of a bent or straight stretch. */
export function after({ place, bend }: Frame, h: number): THREE.Matrix4 {
  if (!bend) return place.clone().multiply(new THREE.Matrix4().makeTranslation(0, -h, 0));
  const radius = bend.h / bend.turn;
  return place.clone()
    .multiply(new THREE.Matrix4().makeTranslation(-radius * (1 - Math.cos(bend.turn)), -radius * Math.sin(bend.turn), 0))
    .multiply(new THREE.Matrix4().makeRotationZ(-bend.turn));
}

/** A frame on the outside, `angle` degrees round from the front: Z looks away from the hilt, Y to the blade. */
export const outside = (place: THREE.Matrix4, angle: number, down: number, r: number): Frame => ({
  place: place.clone()
    .multiply(new THREE.Matrix4().makeRotationY((angle * Math.PI) / 180))
    .multiply(new THREE.Matrix4().makeTranslation(0, -down, r)),
});
