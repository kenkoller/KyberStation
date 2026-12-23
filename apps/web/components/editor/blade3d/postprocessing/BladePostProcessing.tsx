// ─── BladePostProcessing ─────────────────────────────────────────────
//
// Top-level post-processing composer for the 3D blade scene. Mounts
// a composer with these passes:
//
//   1. UnrealBloom              — HDR halo glow on emissive pixels
//   2. PolycarbonateDiffusion   — screen-space soft blur on the blade
//   3. BladeMotionBlur          — directional blur driven by swing speed
//
// This drives the `postprocessing` library directly. Its React wrapper,
// @react-three/postprocessing v3, needs React 19 and react-three-fiber 9;
// under React 18 it throws as soon as it mounts and takes the editor down.
//
// Phase 2D of the Visualizer Upgrade Plan (docs/VISUALIZER_UPGRADE_PLAN.md).
//
// Performance / accessibility gating happens here:
//   - Desktop: all three passes on by default.
//   - Mobile (< 600px width): motion blur off + diffusion intensity
//     halved to keep the GPU budget reasonable.
//   - prefers-reduced-motion: motion blur off (forced strength 0),
//     bloom intensity scaled down to ~40% of base.
//   - reduceBloom user pref: bloom intensity scaled to ~40%.
//   - Graphics quality 'low': entire post-processing chain skipped.
//
// Passes stay in the composer when their strength is 0; only 'low'
// quality or `enabled === false` removes it.

'use client';

import React, { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  EffectComposer,
  EffectPass,
  RenderPass,
  ToneMappingEffect,
  ToneMappingMode,
} from 'postprocessing';
import * as THREE from 'three';
import type { BladeEngine } from '@kyberstation/engine';
import { createBladeBloom, resolveBloomIntensity } from './UnrealBloom';
import { PolycarbonateDiffusionEffect } from './PolycarbonateDiffusion';
import {
  BladeMotionBlurEffect,
  bladeAngleToBlurDirection,
  swingSpeedToBlurStrength,
} from './BladeMotionBlur';

export interface BladePostProcessingProps {
  /** Engine ref so motion blur can read swingSpeed each frame. */
  engineRef: React.RefObject<BladeEngine | null>;
  /**
   * Master toggle. When false, the entire composer unmounts and the
   * scene renders without any post-processing. Default true.
   */
  enabled?: boolean;
  /**
   * User a11y prefs. When true, the bloom intensity is reduced and
   * the motion blur pass is forced to 0 strength. Default false.
   */
  reducedMotion?: boolean;
  /**
   * Standalone user pref to dim the bloom halo without turning off
   * motion blur. Independent of `reducedMotion`. Default false.
   */
  reduceBloom?: boolean;
  /**
   * Tier from the accessibility store. 'low' skips all post-processing;
   * 'medium' keeps bloom but skips motion blur + halves diffusion;
   * 'high' (default) runs all three passes at full quality.
   */
  graphicsQuality?: 'high' | 'medium' | 'low';
  /**
   * When true (mobile / narrow viewport), the motion blur pass is
   * skipped and diffusion intensity is halved. Default false.
   */
  isMobile?: boolean;
  /** Override the bloom intensity (mainly for tests + tuning). */
  bloomIntensity?: number;
  /** Override the diffusion intensity (mainly for tests + tuning). */
  diffusionIntensity?: number;
}

/**
 * Resolve the final post-processing config from the user's prefs +
 * the device profile. Exported as a pure function so tests can
 * verify the gating logic without mounting any GL context.
 */
export interface PostProcessingConfig {
  bloom: { enabled: boolean; intensity: number };
  diffusion: { enabled: boolean; intensity: number };
  motionBlur: { enabled: boolean };
}

export const BASE_BLOOM_INTENSITY = 1.8;
export const BASE_DIFFUSION_INTENSITY = 0.5;

export function resolvePostProcessingConfig(
  props: Pick<
    BladePostProcessingProps,
    | 'enabled'
    | 'reducedMotion'
    | 'reduceBloom'
    | 'graphicsQuality'
    | 'isMobile'
    | 'bloomIntensity'
    | 'diffusionIntensity'
  >,
): PostProcessingConfig | null {
  const {
    enabled = true,
    reducedMotion = false,
    reduceBloom = false,
    graphicsQuality = 'high',
    isMobile = false,
    bloomIntensity,
    diffusionIntensity,
  } = props;

  // Master gate — composer is unmounted entirely.
  if (!enabled) return null;
  if (graphicsQuality === 'low') return null;

  const baseBloom = bloomIntensity ?? BASE_BLOOM_INTENSITY;
  const resolvedBloom = resolveBloomIntensity(baseBloom, { reduceBloom, reducedMotion });

  const baseDiffusion = diffusionIntensity ?? BASE_DIFFUSION_INTENSITY;
  // Mobile or medium-tier: halve diffusion to drop fill-rate cost.
  const diffusionScale = isMobile || graphicsQuality === 'medium' ? 0.5 : 1.0;

  // Motion blur is the most expensive pass + the least essential.
  // Off on mobile, medium tier, and reduced-motion.
  const motionEnabled =
    !isMobile && graphicsQuality !== 'medium' && !reducedMotion;

  return {
    bloom: { enabled: true, intensity: resolvedBloom },
    diffusion: {
      enabled: true,
      intensity: baseDiffusion * diffusionScale,
    },
    motionBlur: { enabled: motionEnabled },
  };
}

/**
 * Mount the post-processing pipeline. Returns null if the resolved
 * config says everything is off (graphicsQuality 'low' or enabled
 * false) — the scene renders without any composer in that case.
 */
export function BladePostProcessing(props: BladePostProcessingProps) {
  const config = resolvePostProcessingConfig(props);
  if (!config) return null;

  return <BladeComposer engineRef={props.engineRef} config={config} />;
}

function BladeComposer({
  engineRef,
  config,
}: {
  engineRef: React.RefObject<BladeEngine | null>;
  config: PostProcessingConfig;
}) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);

  const { composer, bloom, diffusion, motionBlur } = useMemo(() => {
    const bloom = createBladeBloom(0);
    const diffusion = new PolycarbonateDiffusionEffect();
    const motionBlur = new BladeMotionBlurEffect();
    // Half floats keep emissive values above 1.0, which bloom feeds on.
    const composer = new EffectComposer(gl, {
      frameBufferType: THREE.HalfFloatType,
      multisampling: 4,
    });
    composer.addPass(new RenderPass(scene, camera));
    // Diffusion and motion blur each sample their input, so each needs its
    // own pass to see the result of the one before.
    composer.addPass(new EffectPass(camera, bloom));
    composer.addPass(new EffectPass(camera, diffusion));
    // three only tone-maps when drawing straight to the screen.
    composer.addPass(
      new EffectPass(
        camera,
        motionBlur,
        new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }),
      ),
    );
    return { composer, bloom, diffusion, motionBlur };
  }, [gl, scene, camera]);

  useEffect(() => () => composer.dispose(), [composer]);

  useEffect(() => {
    composer.setSize(size.width, size.height);
  }, [composer, size.width, size.height, dpr]);

  useEffect(() => {
    bloom.intensity = config.bloom.intensity;
    diffusion.setIntensity(config.diffusion.intensity);
  }, [bloom, diffusion, config.bloom.intensity, config.diffusion.intensity]);

  // A priority above 0 hands rendering to us instead of fiber's own loop.
  useFrame((_, delta) => {
    const motion = config.motionBlur.enabled ? engineRef.current?.motion : undefined;
    motionBlur.setStrength(motion ? swingSpeedToBlurStrength(motion.swingSpeed) : 0);
    if (motion) motionBlur.setDirection(...bladeAngleToBlurDirection(motion.bladeAngle));
    composer.render(delta);
  }, 1);

  return null;
}
