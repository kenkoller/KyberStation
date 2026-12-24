// ─── BladeGeometry ──────────────────────────────────────────────────
//
// The blade's shape: a tube and its tip, standing on the Y axis with the
// hilt end at 0. As in the 2D view (`paintTube` in lib/blade/light.ts), the
// tip is part of the blade's length, not added to it, and has the same shape.
//
// UV.y is the height as a share of the blade's length, on the tube and on
// the tip alike. The shader looks up LED colors with it and a click finds
// its LED with it, so every point has to agree.

import * as THREE from 'three';
import { tipEdges, tipLength } from '../../../lib/blade/light';
import type { BladeShape, TipId } from '../../../lib/blade/previewSaber';

/** One inch in scene units: a 144 LED blade is 36 inches and 1 unit long. */
export const INCH_3D = 1 / 36;

export interface BladeGeometryOptions {
  /** Number of LEDs (rings along the blade). Default: 144 */
  ledCount?: number;
  /** Blade radius in scene units. Default: a 7/8" tube */
  radius?: number;
  /** Blade length in scene units. Default: 1.0 */
  length?: number;
  /** Radial segments (cross-section smoothness). Default: 16 */
  radialSegments?: number;
  tip?: TipId;
  shape?: BladeShape;
}

const TIP_RINGS = 16;
/** A flat blade's thickness, as a share of its width. */
const SWORD_THICKNESS = 0.27;

/** The whole blade as one mesh, open at the hilt. */
export function createBladeGeometry(options: BladeGeometryOptions = {}): THREE.BufferGeometry {
  const { ledCount = 144, radius = 0.4375 * INCH_3D, length = 1, radialSegments = 16, tip, shape = 'round' } = options;
  const tipLen = Math.min(length, tipLength(radius, tip, shape));

  // [height, how far the edges are from the middle on either side]
  const rings: [number, readonly [number, number]][] = [];
  const count = Math.max(1, ledCount);
  for (let i = 0; i <= count; i++) rings.push([((length - tipLen) * i) / count, [-1, 1]]);
  for (let i = 1; i <= TIP_RINGS; i++) {
    // Closer together toward the end, where the tip curves most.
    const t = 1 - (1 - i / TIP_RINGS) ** 2;
    rings.push([length - tipLen + t * tipLen, tipEdges(Math.min(t, 0.9999) * tipLen, radius, tip, shape) ?? [0, 0]]);
  }
  rings.push([length, [1, 1]]);

  const geometry = new THREE.LatheGeometry(rings.map(([y]) => new THREE.Vector2(radius, y)), radialSegments);
  const pos = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const last = rings[rings.length - 1]!;
  const before = rings[rings.length - 2]![1];
  // Close the end with a point in the middle of what is left.
  last[1] = [(before[0] + before[1]) / 2, (before[0] + before[1]) / 2];
  for (let i = 0; i < pos.count; i++) {
    const [y, [from, to]] = rings[i % rings.length]!;
    const middle = (from + to) / 2;
    const half = (to - from) / 2;
    pos.setX(i, middle * radius + pos.getX(i) * half);
    pos.setZ(i, pos.getZ(i) * (shape === 'sword' ? SWORD_THICKNESS : half));
    uv.setY(i, y / length);
  }
  geometry.computeVertexNormals();
  return geometry;
}
