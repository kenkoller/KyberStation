// ─── BladeGeometry Tests ──────────────────────────────────────────
//
// The 3D blade's shape: one tube with a round tip that belongs to it.

import { describe, it, expect } from 'vitest';
import type * as THREE from 'three';
import { createBladeGeometry, createBladeTipGeometry, createFullBladeGeometry } from '../../components/editor/blade3d/BladeGeometry';

const heights = (geo: THREE.BufferGeometry): number[] => {
  const pos = geo.getAttribute('position');
  return Array.from({ length: pos.count }, (_, i) => pos.getY(i));
};

describe('BladeGeometry', () => {
  describe('createBladeGeometry', () => {
    it('has one ring per LED boundary', () => {
      const geo = createBladeGeometry({ ledCount: 144, radialSegments: 8 });
      expect(geo.getAttribute('position').count).toBe(145 * 9);
      geo.dispose();
    });

    it('respects custom radius and length', () => {
      const geo = createBladeGeometry({ radius: 0.025, length: 1.5, ledCount: 10, radialSegments: 8, cappedTip: false });
      const pos = geo.getAttribute('position');
      const radii = Array.from({ length: pos.count }, (_, i) => Math.hypot(pos.getX(i), pos.getZ(i)));

      expect(Math.min(...heights(geo))).toBeCloseTo(0, 5);
      expect(Math.max(...heights(geo))).toBeCloseTo(1.5, 5);
      expect(Math.max(...radii)).toBeCloseTo(0.025, 5);
      geo.dispose();
    });

    it('leaves room for the round tip', () => {
      const geo = createBladeGeometry({ radius: 0.02, length: 1, ledCount: 10 });
      expect(Math.max(...heights(geo))).toBeCloseTo(0.98, 5);
      geo.dispose();
    });

    it('uses default values when no options provided', () => {
      const geo = createBladeGeometry();
      expect(geo.type).toBe('CylinderGeometry');
      geo.dispose();
    });
  });

  describe('createBladeTipGeometry', () => {
    it('starts where the tube ends and points away from the hilt', () => {
      const length = 1;
      const radius = 0.018;
      const tip = createBladeTipGeometry({ length, radius, radialSegments: 8 });
      const pos = tip.getAttribute('position');
      const normal = tip.getAttribute('normal');

      expect(Math.min(...heights(tip))).toBeCloseTo(length - radius, 5);
      expect(Math.max(...heights(tip))).toBeCloseTo(length, 5);
      for (let i = 0; i < pos.count; i++) {
        const r = Math.hypot(pos.getX(i), pos.getZ(i));
        // Full width where it meets the tube, a point at the very end.
        if (pos.getY(i) > length - 1e-6) expect(r).toBeCloseTo(0, 5);
        if (pos.getY(i) < length - radius + 1e-6) expect(r).toBeCloseTo(radius, 5);
        expect(normal.getY(i)).toBeGreaterThan(-1e-6);
      }
      tip.dispose();
    });
  });

  describe('createFullBladeGeometry', () => {
    it('is as long as the blade, tip included', () => {
      const geo = createFullBladeGeometry({ ledCount: 10, radialSegments: 4, length: 0.9 });
      expect(Math.min(...heights(geo))).toBeCloseTo(0, 5);
      expect(Math.max(...heights(geo))).toBeCloseTo(0.9, 5);
      geo.dispose();
    });

    it('UV.y is the height along the blade everywhere, so the tip shows the last LEDs', () => {
      const length = 0.9;
      const geo = createFullBladeGeometry({ ledCount: 10, radialSegments: 4, length });
      const uv = geo.getAttribute('uv');
      heights(geo).forEach((y, i) => expect(uv.getY(i)).toBeCloseTo(y / length, 5));
      geo.dispose();
    });

    it('returns just the tube when cappedTip is false', () => {
      const geo = createFullBladeGeometry({ ledCount: 10, radialSegments: 4, cappedTip: false });
      const tube = createBladeGeometry({ ledCount: 10, radialSegments: 4, cappedTip: false });
      expect(geo.getAttribute('position').count).toBe(tube.getAttribute('position').count);
      geo.dispose();
      tube.dispose();
    });
  });
});
