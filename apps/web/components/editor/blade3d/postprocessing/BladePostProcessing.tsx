// The glow round the blade in 3D, as in the 2D view. Built on `postprocessing`
// directly: its React wrapper needs React 19.
//
// Nothing here may soften the picture. A blur that followed the swing and one
// that spread bright pixels were here until 0.25; both made the hilt blurry.

'use client';

import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { BlendFunction, Effect, EffectComposer, EffectPass, RenderPass } from 'postprocessing';
import * as THREE from 'three';
import { createBladeBloom, resolveBloomIntensity } from './UnrealBloom';

export interface BladePostProcessingProps {
  reducedMotion?: boolean;
  /** Dims the glow. */
  reduceBloom?: boolean;
  /** 'low' leaves the glow out. */
  graphicsQuality?: 'high' | 'medium' | 'low';
}

export const BASE_BLOOM_INTENSITY = 1.3;

/** How strong the glow is, or null for none. */
export function glowFor({ reducedMotion = false, reduceBloom = false, graphicsQuality = 'high' }: BladePostProcessingProps): number | null {
  if (graphicsQuality === 'low') return null;
  return resolveBloomIntensity(BASE_BLOOM_INTENSITY, { reduceBloom, reducedMotion });
}

export function BladePostProcessing(props: BladePostProcessingProps) {
  const intensity = glowFor(props);
  return intensity === null ? null : <Glow intensity={intensity} />;
}

/**
 * The canvas is see-through, and a browser drops color where nothing is solid.
 * So the light is at least as solid as it is bright, or the faint end of the
 * glow stops at a hard edge.
 */
const SOLID_LIGHT = `
  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    float light = max(inputColor.r, max(inputColor.g, inputColor.b));
    outputColor = vec4(inputColor.rgb, clamp(max(inputColor.a, 1.06 * pow(max(light, 0.0), 1.0 / 2.4)), 0.0, 1.0));
  }
`;
const solidLight = () => new Effect('SolidLight', SOLID_LIGHT, { blendFunction: BlendFunction.SET });

function Glow({ intensity }: { intensity: number }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);

  const { composer, bloom } = useMemo(() => {
    const bloom = createBladeBloom(scene, camera, 0);
    // Half floats keep dark, wide halos free of visible steps.
    const composer = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType, multisampling: 4 });
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new EffectPass(camera, bloom, solidLight()));
    return { composer, bloom };
  }, [gl, scene, camera]);

  useEffect(() => () => composer.dispose(), [composer]);
  useEffect(() => {
    composer.setSize(size.width, size.height);
  }, [composer, size.width, size.height, dpr]);
  useEffect(() => {
    bloom.intensity = intensity;
  }, [bloom, intensity]);

  // A priority above 0 hands rendering to us instead of fiber's own loop.
  useFrame((_, delta) => composer.render(delta), 1);
  return null;
}
