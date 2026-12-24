import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildHilt3D } from '@/components/editor/blade3d/HiltGeometry3D';
import { INCH_3D } from '@/components/editor/blade3d/BladeGeometry';
import { hiltMaterials } from '@/components/editor/blade3d/hiltMaterials';
import { PART_CATALOG, UNITS_PER_INCH, allAssemblies, allParts, getAssembly, getPart, hiltSize, type HiltDesign, type HiltPart } from '@/lib/hilts';

const UNIT = INCH_3D / UNITS_PER_INCH;
const box = (id: string) => boxOf(getAssembly(id)!);
function boxOf(design: HiltDesign): THREE.Box3 {
  const all = new THREE.Box3();
  for (const { geometry } of buildHilt3D(design)) {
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

  it('is as wide as in the drawing, part by part', () => {
    for (const { id } of allParts()) {
      const design = { parts: [{ partId: id }] };
      const { min, max } = boxOf(design);
      const { widest } = hiltSize(design)!;
      // A bend moves the ends to one side, which the drawing makes room for on both.
      if (getPart(id)!.sections.some((s) => s.bend)) continue;
      expect(Math.abs(2 * Math.max(inches(max.x), inches(-min.x)) - widest), id).toBeLessThan(0.17);
    }
  });

  it('is light enough for a phone', () => {
    for (const a of allAssemblies()) {
      const solids = buildHilt3D(a);
      const triangles = solids.reduce((sum, { geometry }) => sum + geometry.index!.count / 3, 0);
      expect(triangles, a.id).toBeLessThan(40_000);
      // One draw call each.
      expect(solids.length, a.id).toBeLessThan(12);
      expect(new Set(solids.map((s) => s.material)).size).toBe(solids.length);
    }
  });

  it('has every fitting on the outside, where you can see it', () => {
    /** How far to the front the hilt comes at a height. */
    const front = (part: HiltPart, at: { x: number; y: number }) => {
      PART_CATALOG.test = part;
      const ray = new THREE.Raycaster(new THREE.Vector3(at.x * UNIT, -at.y * UNIT, 9), new THREE.Vector3(0, 0, -1));
      const meshes = buildHilt3D({ parts: [{ partId: 'test' }] }).map(({ geometry }) => new THREE.Mesh(geometry));
      return (ray.intersectObjects(meshes)[0]?.point.z ?? 0) / UNIT;
    };
    for (const part of allParts()) {
      for (const [i, f] of part.fittings.entries()) {
        if (!['button', 'light', 'lights', 'screen', 'dial', 'box'].includes(f.kind) || ('angle' in f && f.angle)) continue;
        // Beside the buttons that sit on the box.
        const at = { x: f.kind === 'box' ? f.w / 2 - 1 : 0.3, y: f.at };
        const without = front({ ...part, fittings: part.fittings.filter((_, k) => k !== i) }, at);
        expect(front(part, at), `${part.id}: ${f.kind}`).toBeGreaterThan(without + 0.2);
      }
    }
    delete PART_CATALOG.test;
  });

  it('has real holes, a window with a crystal in it, and an opening for the blade', () => {
    const hit = (id: string, x: number, y: number, from: THREE.Vector3, way: THREE.Vector3) => {
      const solids = buildHilt3D({ parts: [{ partId: id }] });
      const [first] = new THREE.Raycaster(from.set(x * UNIT, y * UNIT, from.z), way).intersectObjects(solids.map((s) => Object.assign(new THREE.Mesh(s.geometry), { userData: s })));
      return first!;
    };
    const [front, back] = [() => new THREE.Vector3(0, 0, 9), new THREE.Vector3(0, 0, -1)];
    // In the middle of the first slot, and on the wall next to it.
    const [slot, wall] = [hit('graflex-emitter', 0, -24, front(), back), hit('graflex-emitter', 6.6, -24, front(), back)];
    expect(slot.point.z / UNIT).toBeCloseTo(15 - 2.8, 0);
    expect(wall.point.z / UNIT).toBeGreaterThan(13);
    expect(hit('chamber-slot', 0, -25.8, front(), back).object.userData.glow).toBe('crystal');
    // Looking into the blade end from above.
    const inside = new THREE.Raycaster(new THREE.Vector3(0.1 * UNIT, 1, 0), new THREE.Vector3(0, -1, 0))
      .intersectObjects(buildHilt3D(getAssembly('meridian')!).map((s) => new THREE.Mesh(s.geometry)));
    expect(inside[0]!.point.y / UNIT).toBeLessThan(-5);
  });

  it('has bumps for what is too fine to build, and colors that a hilt can change', () => {
    const patterns = (id: string) => buildHilt3D({ parts: [{ partId: id }] }).map((s) => s.pattern);
    expect(patterns('leia-rebels-grip')).toContain('knurl');
    expect(patterns('wood-grip')).toContain('wood');
    expect(patterns('carbon-grip')).toContain('carbon');
    expect(patterns('taped-grip')).toContain('leather');
    const solids = buildHilt3D(getAssembly('ironwood')!);
    const materials = hiltMaterials(solids);
    for (const s of solids) {
      const made = materials.of(s.material) as THREE.MeshStandardMaterial;
      expect([!!made.normalMap, made.vertexColors]).toEqual([!!s.pattern, true]);
    }
    materials.dispose();
  });

  it('lights the crystal and the walls round it in the color it gets, and goes dark again', () => {
    const solids = buildHilt3D(getAssembly('lantern')!);
    const lit = solids.filter((s) => s.glow === 'crystal');
    const materials = hiltMaterials(solids);
    const colors = () => lit.map((s) => (materials.of(s.material) as THREE.MeshStandardMaterial).emissive.getHexString());
    expect(lit).toHaveLength(2);
    materials.light({ r: 0, g: 128, b: 255 });
    expect(colors()).toEqual(['00bcff', '00bcff']);
    materials.light(null);
    expect(colors()).toEqual(['000000', '000000']);
    // The sides of the crystal differ, or it looks flat when it glows.
    const shades = lit.map((s) => new Set(s.geometry.getAttribute('color').array).size);
    expect(Math.max(...shades)).toBeGreaterThan(5);
    materials.dispose();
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
