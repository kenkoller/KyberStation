// The cover on a flat blade in 3D: a solid plate that reflects the room and a
// little of the blade's light. Where light falls on it comes from the same
// map as in the 2D view (`flatRaster.ts`).

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { coverColor, flatEdges, type FlatBlade } from '../../../lib/blade/flatBlade';
import { flatRaster } from '../../../lib/blade/flatRaster';
import { createCoverGeometry } from './BladeGeometry';
import { GLOW_LAYER } from './postprocessing/UnrealBloom';

/** Pixels per half width of the blade in the light map. */
const MAP_SCALE = 20;

/** Red: how much open blade is around a place. Green: 0 at the back of the blade, 1 at its edge. */
function lightMap(flat: FlatBlade, long: number): { texture: THREE.DataTexture; place: THREE.Vector3 } | null {
  const centerY = MAP_SCALE * 4;
  const raster = flatRaster({ startX: 0, length: long * MAP_SCALE, centerY, radius: MAP_SCALE, flat });
  if (!raster) return null;
  const { w, h, y: top, open } = raster;
  const data = new Uint8Array(w * h * 4);
  for (let x = 0; x < w; x++) {
    const [back, edge] = flatEdges((x + 0.5) / MAP_SCALE, long, flat.outline) ?? [-1, 1];
    for (let y = 0; y < h; y++) {
      const across = (y + 0.5 + top - centerY) / MAP_SCALE;
      const i = y * w + x;
      data.set([open[i]! * 255, ((across - back) / Math.max(0.01, edge - back)) * 255], i * 4);
    }
  }
  const texture = new THREE.DataTexture(data, w, h);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  // From the plate's UV to a place in the map: scale along, scale across, start across.
  return { texture, place: new THREE.Vector3((long * MAP_SCALE) / w, MAP_SCALE / h, (centerY - top) / h) };
}

/** `blade` is the blade's own material: the cover reads the same LEDs. */
export function createCoverMaterial(flat: FlatBlade, long: number, blade: THREE.ShaderMaterial): THREE.MeshStandardMaterial {
  const { rgb: [r, g, b], metal, reflects } = coverColor(flat.coverColor);
  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace),
    metalness: metal ? 0.85 : 0,
    // Film and paint are matte: a sheen would turn black gray.
    roughness: metal ? 0.38 : 0.9,
    envMapIntensity: metal ? 1 : 0.6,
  });
  const map = lightMap(flat, long);
  const uniforms = {
    uLedTexture: blade.uniforms.uLedTexture!,
    uBackTexture: blade.uniforms.uBackTexture!,
    uLightMap: { value: map?.texture ?? null },
    uPlace: { value: map?.place ?? new THREE.Vector3() },
    uReflects: { value: map ? reflects : 0 },
    uAlways: { value: false },
  };
  material.userData.uniforms = uniforms;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vPlate;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlate = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vPlate;
        uniform sampler2D uLedTexture;
        uniform sampler2D uBackTexture;
        uniform sampler2D uLightMap;
        uniform vec3 uPlace;
        uniform float uReflects;
        uniform bool uAlways;`)
      .replace('#include <emissivemap_fragment>', `
        vec2 along = vec2(clamp(vPlate.y, 0.0, 1.0), 0.5);
        vec3 edgeLed = pow(texture2D(uLedTexture, along).rgb, vec3(2.2));
        vec3 backLed = pow(texture2D(uBackTexture, along).rgb, vec3(2.2));
        vec3 most = max(edgeLed, backLed);
        // Without the plastic showing, a dark stretch of blade isn't drawn at all.
        if (!uAlways && max(most.r, max(most.g, most.b)) * 60.0 < 0.004) discard;
        vec2 light = texture2D(uLightMap, vec2(vPlate.y * uPlace.x, vPlate.x * uPlace.y + uPlace.z)).rg;
        totalEmissiveRadiance += mix(backLed, edgeLed, clamp(light.g * 2.0 - 0.5, 0.0, 1.0)) * light.r * uReflects;`);
  };
  return material;
}

/** Stands in for the plate in the picture the glow is made from, where only light counts. */
const BLOCKS_LIGHT = new THREE.MeshBasicMaterial({ color: 0x000000 });
const onlyInGlow = (mesh: THREE.Mesh | null) => mesh?.layers.set(GLOW_LAYER);

export interface BladeCoverProps {
  flat: FlatBlade;
  /** Half the blade's width and its length, in scene units. */
  radius: number;
  length: number;
  blade: THREE.ShaderMaterial;
  /** Show it where the blade is dark, too. */
  always: boolean;
}

export function BladeCover({ flat, radius, length, blade, always }: BladeCoverProps) {
  const geometry = useMemo(() => createCoverGeometry(flat, radius, length), [flat, radius, length]);
  const material = useMemo(() => createCoverMaterial(flat, length / radius, blade), [flat, radius, length, blade]);
  useEffect(() => { material.userData.uniforms.uAlways.value = always; }, [material, always]);
  useEffect(() => () => geometry?.dispose(), [geometry]);
  useEffect(() => () => {
    material.userData.uniforms.uLightMap.value?.dispose();
    material.dispose();
  }, [material]);
  if (!geometry) return null;
  return (
    <>
      <mesh geometry={geometry} material={material} />
      <mesh geometry={geometry} material={BLOCKS_LIGHT} ref={onlyInGlow} />
    </>
  );
}
