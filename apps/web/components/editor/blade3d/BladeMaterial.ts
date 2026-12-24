// ─── BladeMaterial ──────────────────────────────────────────────────
//
// Custom ShaderMaterial for the 3D blade that reads per-LED colors
// from a DataTexture uniform. Each frame, the LED buffer from
// BladeEngine is uploaded to the texture, and the shader samples
// it based on the fragment's V coordinate (position along the blade).
//
// The material uses:
//   - The looks from `lib/blade/light.ts`, so 3D matches the 2D view
//   - The same spread of each LED's light along the tube
// Which LEDs are lit comes from the LED colors alone.

import * as THREE from 'three';
import type { FlatBlade } from '../../../lib/blade/flatBlade';
import { BLADE_LOOKS, DEFAULT_BLADE_LOOK, faceSpread, USUAL_REACH, type BladeLook } from '../../../lib/blade/light';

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

/**
 * Above 0 while the glow is made. The glow comes from the light that leaves the
 * tube, so it has the color of the LEDs; the middle of the tube only looks white
 * because it is too bright to show. The number is how bright that light is.
 */
export const GLOW_PASS: THREE.IUniform<number> = { value: 0 };

/** Fragment shader — the light of the LEDs on the tube */
const fragmentShader = /* glsl */ `
  uniform sampler2D uLedTexture;
  uniform sampler2D uBackTexture; // the back edge of a flat blade
  uniform float uLedCount;
  uniform float uReach; // reach in light.ts
  uniform vec3 uTube;  // edge, core, coreWidth
  uniform vec3 uWhite; // from, full, max
  uniform vec2 uSpread; // FaceSpread of light.ts
  uniform float uGlow; // see GLOW_PASS

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPosition;

  // One LED. Its numbers are light, so nothing is converted (lib/ledColor.ts).
  vec3 led(float i, float side) {
    vec2 at = vec2((i + 0.5) / uLedCount, 0.5);
    return mix(texture2D(uBackTexture, at).rgb, texture2D(uLedTexture, at).rgb, side);
  }

  float lightWithin(float u) {
    return (u / (1.0 + u * u) + atan(u)) * 0.5;
  }

  // The same steps as lightAt() in light.ts.
  vec3 lightAt(float v) {
    float at = clamp(v, 0.0, 1.0) * uLedCount - 0.5;
    // Light from the two edges meets in the middle.
    float side = clamp(vUv.x * 2.0 - 0.5, 0.0, 1.0);
    float first = floor(at) - 6.0;
    vec3 sum = vec3(0.0);
    for (int k = 0; k < 14; k++) {
      float i = first + float(k);
      float x = (i - at) / uReach;
      if (i < 0.0 || i > uLedCount - 1.0 || abs(x) > 4.0) continue;
      float w = 1.0 / (1.0 + x * x);
      sum += led(i, side) * w * w;
    }
    return sum / (uReach * (lightWithin(min(4.0, (uLedCount - 0.5 - at) / uReach)) + lightWithin(min(4.0, (at + 0.5) / uReach))));
  }

  void main() {
    // V coordinate = position along blade (0 = hilt, 1 = tip)
    vec3 color = lightAt(vUv.y);
    float lit = min(1.0, max(color.r, max(color.g, color.b)) * 60.0);
    if (lit < 0.004) discard;
    if (uGlow > 0.0) {
      gl_FragColor = vec4(color * uGlow, lit);
      return;
    }

    // How far from the middle of the tube, as seen: 0 in the middle, 1 at
    // the edge. Then the same steps as tubeLight() and showLight().
    float facing = clamp(abs(normalize(vNormal).z), 0.0, 1.0);
    float d = (uSpread.x + uSpread.y * sqrt(1.0 - facing * facing)) / uTube.z;
    vec3 light = color * (uTube.x + uTube.y * exp(-0.5 * d * d));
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
  /** See `reach` in light.ts. */
  reach?: number;
  /** Default: `eye` */
  look?: BladeLook;
  /** Unset for a round blade. */
  flat?: FlatBlade;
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
 * `back` is for a flat blade whose two edges have LEDs of their own.
 */
export function showPixels(material: THREE.ShaderMaterial, pixels: Uint8Array, back?: Uint8Array): void {
  const count = Math.floor(pixels.length / 3);
  if (count < 1) return;
  const { uLedTexture, uBackTexture, uLedCount } = material.uniforms;
  const show = (uniform: THREE.IUniform<THREE.DataTexture>, leds: Uint8Array) => {
    if (uniform.value.image.width !== count) {
      uniform.value.dispose();
      uniform.value = createLedTexture(count);
    }
    updateLedTexture(uniform.value, leds, count);
  };
  const backHasOwn = uBackTexture.value !== uLedTexture.value;
  uLedCount.value = count;
  show(uLedTexture, pixels);
  if (back) {
    if (!backHasOwn) uBackTexture.value = createLedTexture(count);
    show(uBackTexture, back);
  } else {
    if (backHasOwn) uBackTexture.value.dispose();
    uBackTexture.value = uLedTexture.value;
  }
}

export function disposeBladeMaterial(material: THREE.ShaderMaterial): void {
  material.uniforms.uLedTexture.value.dispose();
  material.uniforms.uBackTexture.value.dispose();
  material.dispose();
}

/**
 * Create the custom ShaderMaterial for the blade.
 */
export function createBladeMaterial(options?: BladeMaterialOptions): THREE.ShaderMaterial {
  const ledCount = options?.ledCount ?? 144;

  const ledTexture = createLedTexture(ledCount);

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uLedTexture: { value: ledTexture },
      uBackTexture: { value: ledTexture },
      uLedCount: { value: ledCount },
      uReach: { value: options?.reach ?? USUAL_REACH },
      uTube: { value: new THREE.Vector3() },
      uWhite: { value: new THREE.Vector3() },
      uSpread: { value: new THREE.Vector2(...faceSpread(options?.flat)) },
      uGlow: GLOW_PASS,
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
