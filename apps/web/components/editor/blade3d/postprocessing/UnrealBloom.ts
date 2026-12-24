// ─── UnrealBloom ─────────────────────────────────────────────────────
//
// Bloom tuned for the way a polycarbonate blade glows: a wide, soft halo
// built from several mip levels, so the brightest LED pixels bleed out
// without the visible stepping of a single Gaussian. Paired with the
// polycarbonate diffusion pass — see BladePostProcessing.

import { BloomEffect } from 'postprocessing';
import { Color, HalfFloatType, WebGLRenderTarget, type Camera, type Scene, type WebGLRenderer } from 'three';
import { GLOW_PASS } from '../BladeMaterial';

/** Things on this layer glow. Metal in bright light must not, however bright it gets. */
export const GLOW_LAYER = 1;

/** How much light leaves the blade, next to the brightest a screen shows. */
const GLOW_LIGHT = 2.4;

const NOTHING = new Color(0, 0, 0);

/** Bloom fed with a picture of only the blades, instead of the whole scene. */
class BladeBloom extends BloomEffect {
  private readonly blades = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
  private readonly usualColor = new Color();

  constructor(private readonly scene: Scene, private readonly view: Camera, intensity: number) {
    // Wide enough for the faint outer part of the glow, as in the 2D view.
    super({ intensity, mipmapBlur: true, levels: 7, radius: 0.56 });
    this.luminancePass.enabled = false;
  }

  override update(renderer: WebGLRenderer, _input: WebGLRenderTarget, delta?: number): void {
    const { mask } = this.view.layers;
    const alpha = renderer.getClearAlpha();
    renderer.getClearColor(this.usualColor);

    this.view.layers.set(GLOW_LAYER);
    renderer.setRenderTarget(this.blades);
    renderer.setClearColor(NOTHING, 0);
    renderer.clear();
    GLOW_PASS.value = GLOW_LIGHT;
    renderer.render(this.scene, this.view);
    GLOW_PASS.value = 0;

    this.view.layers.mask = mask;
    renderer.setClearColor(this.usualColor, alpha);
    super.update(renderer, this.blades, delta);
  }

  override setSize(width: number, height: number): void {
    super.setSize(width, height);
    // `super` calls this before our own fields are there.
    this.blades?.setSize(width, height);
  }

  override dispose(): void {
    this.blades.dispose();
    super.dispose();
  }
}

export function createBladeBloom(scene: Scene, camera: Camera, intensity: number): BloomEffect {
  return new BladeBloom(scene, camera, intensity);
}

/**
 * Pure helper: given the user's reduce-bloom preference, return the
 * scaled bloom intensity. Exposed so callers (and tests) can resolve
 * the final intensity without mounting the component.
 *
 * `reducedMotion` doesn't currently scale bloom on its own — only the
 * explicit `reduceBloom` toggle does — but we accept both and treat
 * the union so future tuning has one place to change.
 */
export function resolveBloomIntensity(
  baseIntensity: number,
  options: { reduceBloom?: boolean; reducedMotion?: boolean } = {},
): number {
  if (options.reduceBloom || options.reducedMotion) {
    // Drop intensity to ~40% of base — visible halo, less photosensitive.
    return baseIntensity * 0.4;
  }
  return baseIntensity;
}
