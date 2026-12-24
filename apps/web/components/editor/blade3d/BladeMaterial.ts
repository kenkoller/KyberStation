// ─── BladeMaterial ──────────────────────────────────────────────────
//
// Custom ShaderMaterial for the 3D blade that reads per-LED colors
// from a DataTexture uniform. Each frame, the LED buffer from
// BladeEngine is uploaded to the texture, and the shader samples
// it based on the fragment's V coordinate (position along the blade).
//
// The material uses:
//   - The looks from `lib/blade/light.ts`, so 3D matches the 2D view
//   - Gaussian blur along the V axis to simulate polycarbonate diffusion
// Which LEDs are lit comes from the LED colors alone.

import * as THREE from 'three';
import { BLADE_LOOKS, DEFAULT_BLADE_LOOK, type BladeLook } from '../../../lib/blade/light';

/** Vertex shader — passes UV and normal to fragment */
const vertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPosition;

  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

/** Fragment shader — samples LED texture + applies diffusion + glow */
const fragmentShader = /* glsl */ `
  uniform sampler2D uLedTexture;
  uniform float uLedCount;
  uniform float uDiffusionRadius;
  uniform vec3 uTube;  // edge, core, coreWidth
  uniform vec3 uWhite; // from, full, max

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPosition;

  // Sample LED color at a given position along the blade (0..1)
  vec3 sampleLed(float v) {
    // LED texture is 1D (width=ledCount, height=1)
    float u = clamp(v, 0.0, 1.0);
    return pow(texture2D(uLedTexture, vec2(u, 0.5)).rgb, vec3(2.2));
  }

  // Gaussian-weighted blur along the blade axis for polycarbonate diffusion
  vec3 sampleWithDiffusion(float v) {
    if (uDiffusionRadius <= 0.0) {
      return sampleLed(v);
    }

    // 5-tap Gaussian kernel
    float weights[5];
    float offsets[5];
    weights[0] = 0.382925;
    weights[1] = 0.241730;
    weights[2] = 0.241730;
    weights[3] = 0.060598;
    weights[4] = 0.060598;
    offsets[0] = 0.0;
    offsets[1] = 1.0 / uLedCount;
    offsets[2] = -1.0 / uLedCount;
    offsets[3] = 2.0 / uLedCount;
    offsets[4] = -2.0 / uLedCount;

    vec3 color = vec3(0.0);
    for (int i = 0; i < 5; i++) {
      color += sampleLed(v + offsets[i] * uDiffusionRadius) * weights[i];
    }
    return color;
  }

  void main() {
    // V coordinate = position along blade (0 = hilt, 1 = tip)
    vec3 led = sampleWithDiffusion(vUv.y);
    float lit = min(1.0, max(led.r, max(led.g, led.b)) * 60.0);
    if (lit < 0.004) discard;

    // How far from the middle of the tube, as seen: 0 in the middle, 1 at
    // the edge. Then the same steps as tubeLight() and showLight().
    float facing = clamp(abs(normalize(vNormal).z), 0.0, 1.0);
    float d = sqrt(1.0 - facing * facing) / uTube.z;
    vec3 light = led * (uTube.x + uTube.y * exp(-0.5 * d * d));
    float m = max(light.r, max(light.g, light.b));
    float white = smoothstep(uWhite.x, uWhite.y, m) * uWhite.z;
    float shown = m / sqrt(sqrt(1.0 + m * m * m * m));
    gl_FragColor = vec4(mix(light / m, vec3(1.0), white) * shown, lit);

    // Only do something when there is no post-processing after this.
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export interface BladeMaterialOptions {
  /** Number of LEDs. Default: 144 */
  ledCount?: number;
  /** Diffusion radius in LED units (how far light bleeds). Default: 1.5 */
  diffusionRadius?: number;
  /** Default: `eye` */
  look?: BladeLook;
}

/**
 * Create the LED DataTexture — a 1D texture (width=ledCount, height=1)
 * where each pixel stores the RGB color of one LED.
 */
export function createLedTexture(ledCount: number): THREE.DataTexture {
  // RGBA format, 4 bytes per pixel
  const data = new Uint8Array(ledCount * 4);
  const texture = new THREE.DataTexture(
    data,
    ledCount,  // width
    1,         // height
    THREE.RGBAFormat,
    THREE.UnsignedByteType,
  );
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Update the LED texture from the engine's pixel buffer.
 * Call this every frame in the render loop.
 *
 * @param texture - The DataTexture to update
 * @param pixels - Engine's getPixels() result (Uint8Array of RGB triplets)
 * @param ledCount - Number of LEDs to read
 */
export function updateLedTexture(
  texture: THREE.DataTexture,
  pixels: Uint8Array,
  ledCount: number,
): void {
  const data = texture.image.data as Uint8Array;
  const bufferLeds = Math.floor(pixels.length / 3);
  const count = Math.min(ledCount, bufferLeds, texture.image.width);

  for (let i = 0; i < count; i++) {
    const srcIdx = i * 3;
    const dstIdx = i * 4;
    data[dstIdx] = pixels[srcIdx];       // R
    data[dstIdx + 1] = pixels[srcIdx + 1]; // G
    data[dstIdx + 2] = pixels[srcIdx + 2]; // B
    data[dstIdx + 3] = 255;               // A (fully opaque)
  }

  // Clear remaining pixels (if ledCount < texture width)
  for (let i = count; i < texture.image.width; i++) {
    const dstIdx = i * 4;
    data[dstIdx] = 0;
    data[dstIdx + 1] = 0;
    data[dstIdx + 2] = 0;
    data[dstIdx + 3] = 0;
  }

  texture.needsUpdate = true;
}

/**
 * Show the engine's pixels on the blade. The strip's own length counts, as in
 * the 2D view: `config.ledCount` can differ from it, and reading past the end
 * of the strip would leave the last stretch of the blade dark.
 */
export function showPixels(material: THREE.ShaderMaterial, pixels: Uint8Array): void {
  const count = Math.floor(pixels.length / 3);
  if (count < 1) return;
  let texture = getLedTextureFromMaterial(material);
  if (texture.image.width !== count) {
    texture.dispose();
    texture = createLedTexture(count);
    material.uniforms.uLedTexture.value = texture;
    material.uniforms.uLedCount.value = count;
  }
  updateLedTexture(texture, pixels, count);
}

/**
 * Create the custom ShaderMaterial for the blade.
 */
export function createBladeMaterial(options?: BladeMaterialOptions): THREE.ShaderMaterial {
  const ledCount = options?.ledCount ?? 144;
  const diffusionRadius = options?.diffusionRadius ?? 1.5;

  const ledTexture = createLedTexture(ledCount);

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uLedTexture: { value: ledTexture },
      uLedCount: { value: ledCount },
      uDiffusionRadius: { value: diffusionRadius },
      uTube: { value: new THREE.Vector3() },
      uWhite: { value: new THREE.Vector3() },
    },
    transparent: true,
    depthWrite: false,
  });
  setBladeMaterialLook(material, options?.look ?? DEFAULT_BLADE_LOOK);

  return material;
}

export function setBladeMaterialLook(material: THREE.ShaderMaterial, look: BladeLook): void {
  const s = BLADE_LOOKS[look];
  material.uniforms.uTube.value.set(s.edge, s.core, s.coreWidth);
  material.uniforms.uWhite.value.set(s.whiteFrom, s.whiteFull, s.whiteMax);
}

/**
 * Get the LED texture from a blade material for per-frame updates.
 */
export function getLedTextureFromMaterial(material: THREE.ShaderMaterial): THREE.DataTexture {
  return material.uniforms.uLedTexture.value as THREE.DataTexture;
}
