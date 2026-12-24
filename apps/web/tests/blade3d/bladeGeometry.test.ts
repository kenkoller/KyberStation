// ─── BladeGeometry Tests ──────────────────────────────────────────
//
// The 3D blade's shape: one mesh whose tip belongs to the blade's length.

import { describe, it, expect } from 'vitest';
import type * as THREE from 'three';
import { createBladeGeometry, createCoverGeometry, INCH_3D } from '../../components/editor/blade3d/BladeGeometry';
import { FLAT_COVERS, FLAT_OUTLINES, pickCover, USUAL_FLAT } from '../../lib/blade/flatBlade';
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

  it.each(FLAT_OUTLINES.map((o) => o.id))('a flat blade (%s) is a slab as long as the blade, with the LEDs along it', (outline) => {
    const geo = createBladeGeometry({ radialSegments: 32, radius: 0.02, length: 1, flat: { ...USUAL_FLAT, outline } });
    const all = points(geo);
    const uv = geo.getAttribute('uv');
    expect(Math.max(...all.map((p) => Math.abs(p.z)))).toBeCloseTo(0.0054, 4);
    expect(Math.min(...all.map((p) => p.y))).toBeCloseTo(0, 6);
    expect(Math.max(...all.map((p) => p.y))).toBeCloseTo(1, 6);
    all.forEach((p, i) => expect(uv.getY(i)).toBeCloseTo(p.y, 5));
    // Both sides are flat most of the way across.
    const halfway = all.filter((p) => Math.abs(p.y) < 1e-6 && Math.abs(p.x) < 0.015);
    for (const p of halfway) expect(Math.abs(p.z)).toBeGreaterThan(0.0043);
    geo.dispose();
  });

  it('the slanted end runs out along the back, which is up when the saber lies down', () => {
    const geo = createBladeGeometry({ radialSegments: 16, radius: 0.02, length: 1, flat: USUAL_FLAT });
    for (const p of points(geo).filter((p) => p.y > 1 - 1e-6)) expect(p.x).toBeCloseTo(-0.02, 3);
    geo.dispose();
  });
});

describe('createCoverGeometry', () => {
  const cover = (id: (typeof FLAT_COVERS)[number]['id'], outline = USUAL_FLAT.outline) =>
    createCoverGeometry({ ...USUAL_FLAT, outline, ...pickCover(id) }, 0.02, 1);

  it('is nothing without a cover', () => expect(cover('none')).toBeNull());

  const kinds = FLAT_COVERS.filter((c) => c.amount).flatMap((c) => FLAT_OUTLINES.map((o) => [c.id, o.id] as const));
  it.each(kinds)('%s on a %s blade lies on both sides, a little above it', (id, outline) => {
    const geo = cover(id, outline)!;
    const all = points(geo);
    const uv = geo.getAttribute('uv');
    const outside = 0.0054 + 0.06 * 0.02;
    expect(Math.max(...all.map((p) => p.z))).toBeCloseTo(outside, 6);
    expect(Math.min(...all.map((p) => p.z))).toBeCloseTo(-outside, 6);
    expect(Math.max(...all.map((p) => p.y))).toBeLessThan(1.001);
    // A click on the cover finds the LED under it.
    all.forEach((p, i) => expect(uv.getY(i)).toBeCloseTo(p.y, 5));
    expect(all.every((p) => Number.isFinite(p.x + p.y + p.z))).toBe(true);
    geo.dispose();
  });

  it('two plates leave the edges of the blade free, a wrapped one goes round', () => {
    const between = (id: 'middle' | 'back') => points(cover(id)!).filter((p) => Math.abs(p.z) < 0.004).length;
    expect(between('middle')).toBe(0);
    const reach = Math.min(...points(cover('back')!).map((p) => p.x));
    expect(reach).toBeLessThan(-0.0205);
    expect(Math.min(...points(cover('middle')!).map((p) => p.x))).toBeGreaterThan(-0.02);
  });
});
