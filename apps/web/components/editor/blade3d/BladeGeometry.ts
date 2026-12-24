// ─── BladeGeometry ──────────────────────────────────────────────────
//
// The blade's shape: a tube and its tip, standing on the Y axis with the
// hilt end at 0. As in the 2D view (`paintTube` in lib/blade/light.ts), the
// tip is part of the blade's length, not added to it, and has the same shape.
//
// UV.y is the height as a share of the blade's length, on the tube and on
// the tip alike. The shader looks up LED colors with it and a click finds
// its LED with it, so every point has to agree. On a flat blade UV.x goes from
// its back (0) to its cutting edge (1).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { COVER_THICKNESS, coverShape, flatCover, flatEdges, flatSteps, type FlatBlade, type Point } from '../../../lib/blade/flatBlade';
import { tipEdges, tipLength } from '../../../lib/blade/light';
import type { TipId } from '../../../lib/blade/previewSaber';

/** One inch in scene units: a 144 LED blade is 36 inches and 1 unit long. */
export const INCH_3D = 1 / 36;

export interface BladeGeometryOptions {
  /** Number of LEDs (rings along the blade). Default: 144 */
  ledCount?: number;
  /** Half the blade's width in scene units. Default: a 7/8" tube */
  radius?: number;
  /** Blade length in scene units. Default: 1.0 */
  length?: number;
  /** Radial segments (cross-section smoothness). Default: 16 */
  radialSegments?: number;
  tip?: TipId;
  /** The outline of a flat blade. Unset for a round one. */
  flat?: FlatBlade;
}

/** [height, both edges in radii from the middle] */
type Ring = [number, readonly [number, number]];

const TIP_RINGS = 16;
/** A flat blade's thickness, as a share of its width: 0.4" at 1.5". */
const FLAT_THICKNESS = 0.27;

function roundRings({ ledCount = 144, tip }: BladeGeometryOptions, radius: number, length: number): Ring[] {
  const tipLen = Math.min(length, tipLength(radius, tip));
  const rings: Ring[] = [];
  const count = Math.max(1, ledCount);
  for (let i = 0; i <= count; i++) rings.push([((length - tipLen) * i) / count, [-1, 1]]);
  for (let i = 1; i <= TIP_RINGS; i++) {
    // Closer together toward the end, where the tip curves most.
    const t = 1 - (1 - i / TIP_RINGS) ** 2;
    rings.push([length - tipLen + t * tipLen, tipEdges(Math.min(t, 0.9999) * tipLen, radius, tip) ?? [0, 0]]);
  }
  return rings;
}

const flatRings = ({ outline }: FlatBlade, radius: number, length: number): Ring[] =>
  flatSteps(length / radius, outline).map((u) => [u * radius, flatEdges(u, length / radius, outline)!]);

/** From a circle to a slab with rounded edges. */
const slab = (share: number): number => Math.sign(share) * Math.abs(share) ** 0.25;

/** The whole blade as one mesh, open at the hilt. */
export function createBladeGeometry(options: BladeGeometryOptions = {}): THREE.BufferGeometry {
  const { radius = 0.4375 * INCH_3D, length = 1, radialSegments = 16, flat } = options;
  const rings = flat ? flatRings(flat, radius, length) : roundRings(options, radius, length);
  // Close the end with a point in the middle of what is left.
  const before = rings[rings.length - 1]![1];
  const end = (before[0] + before[1]) / 2;
  rings.push([length, [end, end]]);

  const geometry = new THREE.LatheGeometry(rings.map(([y]) => new THREE.Vector2(radius, y)), radialSegments);
  const pos = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) {
    const [y, [from, to]] = rings[i % rings.length]!;
    const middle = (from + to) / 2;
    const half = (to - from) / 2;
    const across = flat ? slab(pos.getX(i) / radius) : pos.getX(i) / radius;
    pos.setX(i, (middle + across * half) * radius);
    pos.setZ(i, flat ? slab(pos.getZ(i) / radius) * FLAT_THICKNESS * radius : pos.getZ(i) * half);
    uv.setY(i, y / length);
    if (flat) uv.setX(i, (across + 1) / 2);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * The cover of a flat blade: a thin plate on both sides, or one piece around
 * the blade when it goes over an edge. UV.x is the place across the blade in
 * radii from where the hilt's line is. Null without a cover.
 */
export function createCoverGeometry(flat: FlatBlade, radius: number, length: number): THREE.BufferGeometry | null {
  const shape = coverShape(flat, length / radius);
  if (!shape) return null;
  const toVector = ([u, v]: Point) => new THREE.Vector2(v * radius, u * radius);
  const outline = new THREE.Shape(shape.outer.map(toVector));
  outline.holes = shape.holes.map((hole) => new THREE.Path(hole.map(toVector)));

  const surface = FLAT_THICKNESS * radius;
  const outside = surface + COVER_THICKNESS * radius;
  // The slab is a little thinner toward its edges: the plates reach into it, so no gap shows.
  const inside = surface * 0.8;
  const sheets = flatCover(flat.cover).wraps ? [[-outside, outside]] : [[inside, outside], [-outside, -inside]];
  const bevel = 0.015 * radius;
  const parts = sheets.map(([from, to]) =>
    new THREE.ExtrudeGeometry(outline, {
      depth: to! - from! - 2 * bevel, curveSegments: 1, bevelSegments: 1, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel,
    }).translate(0, 0, from! + bevel));
  const geometry = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  const pos = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / radius, pos.getY(i) / length);
  return geometry;
}
