// ─── BladeGeometry Tests ──────────────────────────────────────────
//
// The 3D blade's shape: one mesh whose tip belongs to the blade's length.

import { describe, it, expect } from 'vitest';
import type * as THREE from 'three';
import { createBladeGeometry, INCH_3D } from '../../components/editor/blade3d/BladeGeometry';
import { BLADE_TIPS } from '../../lib/blade/previewSaber';

const points = (geo: THREE.BufferGeometry) => {
  const pos = geo.getAttribute('position');
  return Array.from({ length: pos.count }, (_, i) => ({ x: pos.getX(i), y: pos.getY(i), z: pos.getZ(i) }));
};
const across = (p: { x: number; z: number }) => Math.hypot(p.x, p.z);

describe('createBladeGeometry', () => {
  it('is a 7/8" tube on the scale of the blade unless told otherwise', () => {
    const geo = createBladeGeometry({ radialSegments: 8 });
    expect(Math.max(...points(geo).map(across))).toBeCloseTo(0.4375 * INCH_3D, 6);
    geo.dispose();
  });

  it.each(BLADE_TIPS.map((t) => t.id))('with a %s tip is as long as the blade, tip included', (tip) => {
    const geo = createBladeGeometry({ ledCount: 10, radialSegments: 8, length: 0.9, radius: 0.02, tip });
    const all = points(geo);
    expect(Math.min(...all.map((p) => p.y))).toBeCloseTo(0, 6);
    expect(Math.max(...all.map((p) => p.y))).toBeCloseTo(0.9, 6);
    expect(Math.max(...all.map(across))).toBeCloseTo(0.02, 6);
    // Closed at the end, and nowhere wider than the tube.
    for (const p of all.filter((p) => p.y < 0.8)) expect(across(p)).toBeCloseTo(0.02, 6);
    expect(Math.min(...all.map(across))).toBeCloseTo(0, 6);
    geo.dispose();
  });

  it('UV.y is the height along the blade everywhere, so the tip shows the last LEDs', () => {
    const length = 0.9;
    const geo = createBladeGeometry({ ledCount: 10, radialSegments: 4, length });
    const uv = geo.getAttribute('uv');
    points(geo).forEach((p, i) => expect(uv.getY(i)).toBeCloseTo(p.y / length, 5));
    geo.dispose();
  });

  it('a sword is flat, and its slanted end runs out along one edge', () => {
    const geo = createBladeGeometry({ radialSegments: 16, radius: 0.02, length: 1, shape: 'sword' });
    const all = points(geo);
    expect(Math.max(...all.map((p) => Math.abs(p.z)))).toBeLessThan(0.01);
    const top = all.filter((p) => p.y > 1 - 1e-6);
    for (const p of top) expect(p.x).toBeCloseTo(0.02, 3);
    geo.dispose();
  });
});
