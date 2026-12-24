// ─── blade3d barrel ────────────────────────────────────────────────
//
// Public API for the 3D blade renderer (Phase 2A of Visualizer Upgrade).

export { BladeScene3D } from './BladeScene3D';
export type { BladeScene3DProps } from './BladeScene3D';

export { uvYToLedIndex, fits, HOLD_LOCKUP_MS, ORBIT_ROTATE_SPEED } from './BladeScene3D';

export {
  createBladeGeometry,
} from './BladeGeometry';
export type { BladeGeometryOptions } from './BladeGeometry';

export {
  createBladeMaterial,
  createLedTexture,
  updateLedTexture,
  getLedTextureFromMaterial,
  showPixels,
} from './BladeMaterial';
export type { BladeMaterialOptions } from './BladeMaterial';

export { buildHilt3D, type HiltSolid } from './HiltGeometry3D';

export { BladePostProcessing, glowFor, createBladeBloom, resolveBloomIntensity, BASE_BLOOM_INTENSITY } from './postprocessing';
export type { BladePostProcessingProps } from './postprocessing';
