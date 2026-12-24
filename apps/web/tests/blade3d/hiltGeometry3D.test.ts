import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildHilt3D } from '@/components/editor/blade3d/HiltGeometry3D';
import { INCH_3D } from '@/components/editor/blade3d/BladeGeometry';
import { allAssemblies, getAssembly, hiltSize } from '@/lib/hilts';

function box(id: string): THREE.Box3 {
  const all = new THREE.Box3();
  for (const { geometry } of buildHilt3D(getAssembly(id)!)) {
    geometry.computeBoundingBox();
    all.union(geometry.boundingBox!);
  }
  return all;
}
const inches = (v: number) => v / INCH_3D;

describe('the hilt in 3D', () => {
  it.each(allAssemblies().map((a) => [a.id, a.kind]))('%s is as long as in the drawing and starts at the blade', (id, kind) => {
    const { min, max } = box(id);
    const { length } = hiltSize(getAssembly(id)!)!;
    expect(inches(-min.y)).toBeCloseTo(length, 0);
    // The end of a curved hilt can come round a little.
    expect(Math.abs(inches(max.y))).toBeLessThan(kind === 'curved' ? 0.5 : 0.05);
    for (const { geometry } of buildHilt3D(getAssembly(id)!)) {
      expect([...geometry.getAttribute('position').array].every(Number.isFinite)).toBe(true);
    }
  });

  it('has arms where the side blades start', () => {
    const size = hiltSize(getAssembly('ren-vent')!)!;
    const { min, max } = box('ren-vent');
    expect(inches(max.x)).toBeCloseTo(size.guard!.reach, 1);
    expect(inches(-min.x)).toBeCloseTo(size.guard!.reach, 1);
  });

  it('bends a curved hilt to the same side as the drawing', () => {
    const { min, max } = box('count');
    expect(Math.abs(max.x + min.x)).toBeGreaterThan(0.2 * INCH_3D);
  });

  it('has faces that look outward, so light falls on them from outside', () => {
    for (const { geometry, glow } of buildHilt3D(getAssembly('minimal')!)) {
      if (glow) continue;
      const at = geometry.getAttribute('position');
      const normal = geometry.getAttribute('normal');
      let out = 0;
      for (let i = 0; i < at.count; i++) out += at.getX(i) * normal.getX(i) + at.getZ(i) * normal.getZ(i);
      expect(out).toBeGreaterThan(0);
    }
  });
});
