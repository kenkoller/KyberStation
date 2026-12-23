// ─── blade3d postprocessing barrel ─────────────────────────────────
//
// Public API for the 3D blade post-processing pipeline (Phase 2D of
// the Visualizer Upgrade Plan).

export {
  BladePostProcessing,
  resolvePostProcessingConfig,
  BASE_BLOOM_INTENSITY,
  BASE_DIFFUSION_INTENSITY,
} from './BladePostProcessing';
export type {
  BladePostProcessingProps,
  PostProcessingConfig,
} from './BladePostProcessing';

export { createBladeBloom, resolveBloomIntensity } from './UnrealBloom';

export {
  PolycarbonateDiffusionEffect,
} from './PolycarbonateDiffusion';
export type {
  PolycarbonateDiffusionEffectOptions,
} from './PolycarbonateDiffusion';

export {
  BladeMotionBlurEffect,
  swingSpeedToBlurStrength,
  bladeAngleToBlurDirection,
  MOTION_BLUR_DEAD_ZONE,
  MOTION_BLUR_MAX_STRENGTH,
} from './BladeMotionBlur';
export type {
  BladeMotionBlurEffectOptions,
} from './BladeMotionBlur';
