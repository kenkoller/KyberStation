// ─── BladeGeometry ──────────────────────────────────────────────────
//
// The blade's shape: a tube with a round tip, standing on the Y axis with
// the hilt end at 0. As in the 2D view (`paintTube` in lib/blade/light.ts),
// the round tip is part of the blade's length, not added to it.
//
// UV.y is the height as a share of the blade's length, on the tube and on
// the tip alike. The shader looks up LED colors with it and a click finds
// its LED with it, so every point has to agree.

import * as THREE from 'three';

export interface BladeGeometryOptions {
  /** Number of LEDs (segments along the blade). Default: 144 */
  ledCount?: number;
  /** Blade radius in scene units. Default: 0.018 */
  radius?: number;
  /** Blade length in scene units. Default: 1.0 */
  length?: number;
  /** Radial segments (cross-section smoothness). Default: 16 */
  radialSegments?: number;
  /** Whether the blade ends in a round tip. Default: true */
  cappedTip?: boolean;
}

const DEFAULTS: Required<BladeGeometryOptions> = {
  ledCount: 144,
  radius: 0.018,
  length: 1.0,
  radialSegments: 16,
  cappedTip: true,
};

/** UV.y = the height as a share of the blade's length. */
function mapHeightToV(geometry: THREE.BufferGeometry, length: number): void {
  const pos = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) {
    uv.setY(i, Math.min(1, Math.max(0, pos.getY(i) / length)));
  }
}

/**
 * The tube, open at both ends. With a round tip it stops one radius short of
 * the blade's length, where the tip takes over.
 */
export function createBladeGeometry(options?: BladeGeometryOptions): THREE.CylinderGeometry {
  const { ledCount, radius, length, radialSegments, cappedTip } = { ...DEFAULTS, ...options };
  const tube = cappedTip ? length - radius : length;

  const geometry = new THREE.CylinderGeometry(radius, radius, tube, radialSegments, ledCount, true);
  geometry.translate(0, tube / 2, 0);
  mapHeightToV(geometry, length);

  return geometry;
}

/** The round tip: half a sphere whose top is the end of the blade. */
export function createBladeTipGeometry(options?: BladeGeometryOptions): THREE.SphereGeometry {
  const { radius, length, radialSegments } = { ...DEFAULTS, ...options };

  const geometry = new THREE.SphereGeometry(radius, radialSegments, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  geometry.translate(0, length - radius, 0);
  mapHeightToV(geometry, length);

  return geometry;
}

/** The whole blade as one mesh: the tube, and the round tip if it has one. */
export function createFullBladeGeometry(options?: BladeGeometryOptions): THREE.BufferGeometry {
  const opts = { ...DEFAULTS, ...options };

  const cylinder = createBladeGeometry(opts);

  if (!opts.cappedTip) {
    return cylinder;
  }

  const tip = createBladeTipGeometry(opts);

  // Merge geometries
  const merged = mergeGeometries([cylinder, tip]);
  cylinder.dispose();
  tip.dispose();

  return merged;
}

/**
 * Simple geometry merge (without importing BufferGeometryUtils to avoid
 * the three/examples import overhead in the main bundle).
 */
function mergeGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let indexOffset = 0;

  for (const geo of geometries) {
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const norm = geo.getAttribute('normal') as THREE.BufferAttribute;
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    const idx = geo.getIndex();

    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      if (norm) normals.push(norm.getX(i), norm.getY(i), norm.getZ(i));
      if (uv) uvs.push(uv.getX(i), uv.getY(i));
    }

    if (idx) {
      for (let i = 0; i < idx.count; i++) {
        indices.push(idx.array[i] + indexOffset);
      }
    }

    indexOffset += pos.count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (normals.length) merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  if (uvs.length) merged.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (indices.length) merged.setIndex(indices);

  return merged;
}
