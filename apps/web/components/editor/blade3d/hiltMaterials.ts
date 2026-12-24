// Materials for a hilt's solids, one for each kind of surface on it.

import * as THREE from 'three';
import type { RGB } from '@kyberstation/engine';
import type { HiltSolid } from './HiltGeometry3D';
import { patternTextures, type PatternId } from './hiltPatterns';

export interface HiltMaterials {
  /** By the name in `HiltSolid.material`. */
  of: (name: string) => THREE.Material;
  /** Lights the crystal chamber. Cheap enough for every frame. */
  light: (color: RGB | null | undefined) => void;
  /** Also gets rid of the textures. */
  dispose: () => void;
}

/** `sharpness` is how well patterns hold up when seen at a slant (three's anisotropy). */
export function hiltMaterials(solids: ReadonlyArray<Omit<HiltSolid, 'geometry'>>, sharpness = 4): HiltMaterials {
  const made = new Map<string, THREE.MeshStandardMaterial>();
  const patterns = new Map<PatternId, ReturnType<typeof patternTextures>>();
  let crystal: THREE.MeshStandardMaterial | null = null;
  for (const { material: name, color, metalness, roughness, glow, pattern } of solids) {
    if (made.has(name)) continue;
    if (pattern && !patterns.has(pattern)) patterns.set(pattern, patternTextures(pattern, sharpness));
    const material = new THREE.MeshStandardMaterial({ color, metalness, roughness, vertexColors: true, ...(pattern && patterns.get(pattern)) });
    if (glow === 'light') material.emissive.set(color);
    if (glow === 'crystal') crystal = material;
    made.set(name, material);
  }
  return {
    of: (name) => made.get(name)!,
    light: (color) => crystal?.emissive.setRGB((color?.r ?? 0) / 255, (color?.g ?? 0) / 255, (color?.b ?? 0) / 255, THREE.SRGBColorSpace),
    dispose: () => {
      for (const { map, normalMap } of patterns.values()) {
        map?.dispose();
        normalMap.dispose();
      }
      for (const material of made.values()) material.dispose();
    },
  };
}
