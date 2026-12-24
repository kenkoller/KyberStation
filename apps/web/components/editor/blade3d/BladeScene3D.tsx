// ─── BladeScene3D ───
//
// The saber as a solid. The engine's LEDs go into the blade's shader every
// frame; the halo comes from the bloom pass.
//
// Drag the saber to swing it, drag beside it to look around, click the blade
// to hit it there, hold it for a lockup.

'use client';

import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { BladeEngine } from '@kyberstation/engine';
import { useBladeStore } from '../../../stores/bladeStore';
import { useHand } from '../../../hooks/useSwingByDrag';
import { BladeCover } from './BladeCover';
import { createBladeGeometry, INCH_3D } from './BladeGeometry';
import {
  createBladeMaterial,
  disposeBladeMaterial,
  setBladeMaterialLook,
  showPixels,
} from './BladeMaterial';
import { buildHilt3D } from './HiltGeometry3D';
import { BladePostProcessing } from './postprocessing';
import { GLOW_LAYER } from './postprocessing/UnrealBloom';
import { useBladeLookStore } from '../../../stores/bladeLookStore';
import { bladeBody, milkyTube } from '../../../lib/blade/previewSaber';
import type { Heading, PlacedBlade } from '../../../lib/blade/saberLayout';
import type { HiltDesign } from '../../../lib/hilts';
import { useSaberPicture } from '../../../hooks/useSaberPicture';
import { usePreviewSaberStore } from '../../../stores/previewSaberStore';
import { useAccessibilityStore } from '../../../stores/accessibilityStore';

// ─── Phase 2C Interaction Helpers (exported for tests) ─

/**
 * Minimum hold duration (ms) before a pointer-down on the blade promotes
 * from "pending clash" to a sustained lockup.
 */
export const HOLD_LOCKUP_MS = 400;

/** A press that moves this far, in CSS pixels, is a swing and no hit. */
const SWING_PX = 5;

/** How fast the view turns; 1 is what drei does. */
export const ORBIT_ROTATE_SPEED = 0.7;

/**
 * Convert a UV-Y value (0 at hilt, 1 at tip) plus an LED count into the
 * nearest LED index. Clamped to [0, ledCount - 1].
 */
export function uvYToLedIndex(uvY: number, ledCount: number): number {
  if (ledCount <= 0) return 0;
  const idx = Math.floor(uvY * ledCount);
  return Math.max(0, Math.min(ledCount - 1, idx));
}

// ─── Emitter Glow ─
// Point light at the hilt junction that tints the hilt area

function EmitterGlow({ color, intensity }: { color: THREE.Color; intensity: number }) {
  return (
    <pointLight
      position={[0, 0.02, 0]}
      color={color}
      intensity={intensity}
      distance={0.15}
      decay={2}
    />
  );
}

// ─── Hilt ─

function Hilt({ design, engineRef }: { design: HiltDesign; engineRef: React.RefObject<BladeEngine | null> }) {
  const { solids, materials, crystal } = useMemo(() => {
    const solids = buildHilt3D(design);
    const materials = new Map<string, THREE.MeshStandardMaterial>();
    let crystal: THREE.MeshStandardMaterial | null = null;
    for (const { material, color, metalness, roughness, glow } of solids) {
      if (materials.has(material)) continue;
      const made = new THREE.MeshStandardMaterial({ color, metalness, roughness, side: THREE.DoubleSide });
      if (glow === 'light') made.emissive.set(color);
      if (glow === 'crystal') crystal = made;
      materials.set(material, made);
    }
    return { solids, materials, crystal: crystal as THREE.MeshStandardMaterial | null };
  }, [design]);

  useEffect(
    () => () => {
      for (const { geometry } of solids) geometry.dispose();
      for (const material of materials.values()) material.dispose();
    },
    [solids, materials],
  );

  useFrame(() => {
    const color = engineRef.current?.crystalColor;
    if (crystal && color) crystal.emissive.setRGB(color.r / 255, color.g / 255, color.b / 255);
  });

  return (
    <>
      {solids.map(({ geometry, material }, i) => <mesh key={i} geometry={geometry} material={materials.get(material)} />)}
    </>
  );
}

// ─── Blade Mesh ─
// The blade; the halo around it comes from the bloom pass

interface BladeMeshProps extends Pick<GrabProps, 'onMove' | 'onUp'> {
  engineRef: React.RefObject<BladeEngine | null>;
  ledCount: number;
  blade: PlacedBlade;
  onDown: (e: ThreeEvent<PointerEvent>, blade: boolean) => void;
}

interface GrabProps {
  length: number;
  onDown: (e: ThreeEvent<PointerEvent>) => void;
  onMove: (e: ThreeEvent<PointerEvent>) => void;
  onUp: (e: ThreeEvent<PointerEvent>) => void;
}

/** A blade is thin on screen, so the place to grab it is wider than it looks. Goes up from here. */
function Grab({ length, onDown, onMove, onUp }: GrabProps) {
  return (
    <mesh visible={false} position={[0, length / 2, 0]} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
      <cylinderGeometry args={[GRAB_RADIUS, GRAB_RADIUS, length, 12]} />
    </mesh>
  );
}
const GRAB_RADIUS = 1.6 * INCH_3D;

const glow = (mesh: THREE.Mesh | null) => mesh?.layers.enable(GLOW_LAYER);

/** A blade is built upright, like the hilt. The others are turned from there. */
const TURN: Record<Heading, number> = { right: 0, left: Math.PI, up: Math.PI / 2, down: -Math.PI / 2 };

function BladeMesh({ engineRef, ledCount, blade, onDown, onMove, onUp }: BladeMeshProps) {
  const emitterColorRef = useRef(new THREE.Color(0, 0, 0));
  const bladeLength = blade.length * INCH_3D;

  const saber = usePreviewSaberStore();
  const { showTube, tube } = saber;
  const { halfWidth, tip, flat } = useMemo(() => bladeBody(saber, blade.heading), [saber, blade.heading]);
  const radius = halfWidth * INCH_3D;
  // One mesh for tube and tip, so there is no seam between them
  const bladeGeo = useMemo(
    () => createBladeGeometry({ ledCount, length: bladeLength, radius, tip, flat, radialSegments: 32 }),
    [ledCount, bladeLength, radius, tip, flat],
  );

  // Create materials
  const bladeMat = useMemo(
    () => createBladeMaterial({ ledCount, diffusionRadius: 1.5, flat }),
    [ledCount, flat],
  );
  const look = useBladeLookStore((s) => s.look);
  useEffect(() => setBladeMaterialLook(bladeMat, look), [bladeMat, look]);

  // Per-frame: upload the LED buffer to the material's texture
  useFrame(() => {
    const engine = engineRef.current;
    if (!engine || blade.segment >= engine.topology.segments.length) return;

    const pixels = engine.bladeLeds(blade.segment).buffer;
    showPixels(bladeMat, pixels, flat && engine.backEdge?.buffer);

    // Update emitter color from the first few LEDs
    if (pixels.length >= 3) {
      emitterColorRef.current.setRGB(
        pixels[0] / 255,
        pixels[1] / 255,
        pixels[2] / 255,
      );
    }
  });

  // Cleanup
  useEffect(() => {
    return () => {
      bladeGeo.dispose();
    };
  }, [bladeGeo]);
  useEffect(() => () => disposeBladeMaterial(bladeMat), [bladeMat]);

  return (
    <group position={[blade.y * INCH_3D, blade.x * INCH_3D, 0]} rotation={[0, 0, TURN[blade.heading]]}>
      {showTube && (
        <mesh geometry={bladeGeo} renderOrder={-1}>
          <meshStandardMaterial color="#c9d2dc" transparent opacity={0.1 + 0.25 * milkyTube(tube)} roughness={0.25} depthWrite={false} />
        </mesh>
      )}
      <mesh geometry={bladeGeo} material={bladeMat} ref={glow} />
      {flat && <BladeCover flat={flat} radius={radius} length={bladeLength} blade={bladeMat} always={showTube} />}
      <Grab length={bladeLength} onDown={(e) => onDown(e, true)} onMove={onMove} onUp={onUp} />

      {/* Emitter point light */}
      <EmitterGlow color={emitterColorRef.current} intensity={0.5} />
    </group>
  );
}

// ─── Scene Driver ─
// Manages the full 3D scene inside the R3F Canvas

/**
 * Metal only looks like metal with something to reflect: a bright window above,
 * softer light around it. Made once: making it again flashes its own background.
 */
const Reflections = memo(function Reflections() {
  return (
    <Environment resolution={128} frames={1}>
      <color attach="background" args={['#15181d']} />
      <Lightformer intensity={7} position={[0, 4, 2.5]} scale={[12, 1.8, 1]} />
      <Lightformer intensity={1.8} position={[0, 1.2, 5]} scale={[12, 2.4, 1]} />
      <Lightformer intensity={0.8} position={[0, -3, 4]} scale={[12, 2, 1]} color="#9fb4d0" />
      <Lightformer intensity={2} position={[0, 1, -5]} scale={[12, 3, 1]} />
    </Environment>
  );
});

/** Narrow, like a long lens, so the near end doesn't look fatter. */
const CAMERA_FOV = 12;

/**
 * Stand where the whole saber fits, slightly above it and to one side.
 * Runs when the panel changes shape, and otherwise leaves the camera alone.
 */
function FrameSaber({ length }: { length: number }) {
  const camera = useThree((s) => s.camera);
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  useEffect(() => {
    const distance = cameraDistance(length, aspect);
    camera.position.set(distance * 0.12, distance * 0.16, distance);
    camera.lookAt(0, 0, 0);
  }, [camera, aspect, length]);
  return null;
}

/** How much smaller a saber of this length gets when it points up or down, so its ends stay in the view. */
export function fits(length: number, tilt: number, distance: number): number {
  const high = 2 * Math.tan((CAMERA_FOV * Math.PI) / 360) * distance * 0.92;
  return Math.min(1, high / Math.max(1e-6, length * Math.abs(Math.sin(tilt))));
}

/** How far away a saber this long, lying across the view, just fits with some room. */
export function cameraDistance(length: number, aspect: number): number {
  return (length * 0.575) / (Math.tan((CAMERA_FOV * Math.PI) / 360) * aspect) + 0.1;
}

interface SceneDriverProps {
  engineRef: React.RefObject<BladeEngine | null>;
  ledCount: number;
  /** The engine already got the clash; this is for the sound and the log. */
  onBladeClick?: (ledIndex: number, position: number) => void;
  /** The same for a lockup. */
  onBladeHold?: (ledIndex: number, position: number) => void;
  onGrab?: () => void;
}

function SceneDriver({ engineRef, ledCount, onBladeClick, onBladeHold, onGrab }: SceneDriverProps) {
  const { hilt, hiltInches, blades, inches, behind } = useSaberPicture();
  const controls = useThree((s) => s.controls) as { enabled: boolean } | null;
  const saber = useRef<THREE.Group>(null);
  const { hand, take, update } = useHand();
  const press = useRef<{ x: number; y: number; at: number | null; locked: boolean; timer?: ReturnType<typeof setTimeout> } | null>(null);
  const length = (inches + behind) * INCH_3D;

  const onDown = (e: ThreeEvent<PointerEvent>, blade: boolean) => {
    if (e.nativeEvent.button !== 0) return;
    e.stopPropagation();
    (e.target as Element).setPointerCapture(e.pointerId);
    if (controls) controls.enabled = false;
    take(e.nativeEvent.clientX, e.nativeEvent.clientY);
    onGrab?.();
    const led = uvYToLedIndex(e.uv?.y ?? 0, ledCount);
    const at = blade ? led / Math.max(1, ledCount) : null;
    const now = { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY, at, locked: false, timer: undefined as ReturnType<typeof setTimeout> | undefined };
    if (at !== null) {
      now.timer = setTimeout(() => {
        now.locked = true;
        engineRef.current?.triggerEffect('lockup', { position: at });
        onBladeHold?.(led, at);
      }, HOLD_LOCKUP_MS);
    }
    press.current = now;
  };

  const onMove = (e: ThreeEvent<PointerEvent>) => {
    const now = press.current;
    if (!now) return;
    e.stopPropagation();
    const { clientX, clientY } = e.nativeEvent;
    hand.move(clientX, clientY);
    if (!now.locked && Math.hypot(clientX - now.x, clientY - now.y) > SWING_PX) {
      clearTimeout(now.timer);
      now.at = null;
    }
  };

  const onUp = (e: ThreeEvent<PointerEvent>) => {
    const now = press.current;
    if (!now) return;
    e.stopPropagation();
    press.current = null;
    clearTimeout(now.timer);
    hand.letGo();
    if (controls) controls.enabled = true;
    if (now.locked) engineRef.current?.releaseEffect('lockup');
    else if (now.at !== null && e.type !== 'pointercancel') {
      engineRef.current?.triggerEffect('clash', { position: now.at });
      onBladeClick?.(Math.round(now.at * ledCount), now.at);
    }
  };
  useEffect(() => () => clearTimeout(press.current?.timer), []);

  useFrame(({ camera }, delta) => {
    update(delta * 1000);
    const group = saber.current;
    if (!group) return;
    const [tilt, yaw] = [THREE.MathUtils.degToRad(hand.tilt), THREE.MathUtils.degToRad(hand.yaw)];
    group.rotation.set(0, yaw, tilt, 'YZX');
    group.scale.setScalar(fits(length, tilt, camera.position.length()));
  });

  return (
    <>
      {/* Scene lighting — minimal, blade is self-luminous */}
      <directionalLight position={[0.5, 2, 1.5]} intensity={1} />
      <Reflections />
      <FrameSaber length={(inches + behind) * INCH_3D} />

      {/* The saber is built upright; lay it down, hilt on the left as in the
          2D view, with its middle at the center of the view. */}
      <group ref={saber}>
        <group rotation={[0, 0, -Math.PI / 2]} position={[((behind - inches) / 2) * INCH_3D, 0, 0]}>
          {blades.map((blade) => (
            <BladeMesh key={blade.segment} engineRef={engineRef} ledCount={ledCount} blade={blade} onDown={onDown} onMove={onMove} onUp={onUp} />
          ))}
          {hilt && (
            <>
              <Hilt design={hilt} engineRef={engineRef} />
              <group position={[0, -hiltInches * INCH_3D, 0]}>
                <Grab length={hiltInches * INCH_3D} onDown={(e) => onDown(e, false)} onMove={onMove} onUp={onUp} />
              </group>
            </>
          )}
        </group>
      </group>

      <OrbitControls
        makeDefault
        enablePan={false}
        minDistance={0.5}
        maxDistance={12}
        rotateSpeed={ORBIT_ROTATE_SPEED}
      />
    </>
  );
}

// ─── Public Component ─

export interface BladeScene3DProps {
  engineRef: React.RefObject<BladeEngine | null>;
  /** Default: from the design. */
  ledCount?: number;
  className?: string;
  onBladeClick?: SceneDriverProps['onBladeClick'];
  onBladeHold?: SceneDriverProps['onBladeHold'];
}

export function BladeScene3D({ engineRef, ledCount, className, onBladeClick, onBladeHold }: BladeScene3DProps) {
  const designed = useBladeStore((s) => s.config.ledCount);
  const reducedMotion = useAccessibilityStore((s) => s.reducedMotion);
  const reduceBloom = useAccessibilityStore((s) => s.reduceBloom);
  const graphicsQuality = useAccessibilityStore((s) => s.graphicsQuality);
  const [hint, setHint] = useState(true);

  return (
    <div className={`relative h-full w-full cursor-grab active:cursor-grabbing ${className ?? ''}`}>
      <Canvas
        camera={{ fov: CAMERA_FOV, near: 0.01, far: 20 }}
        // The blade shader already fits its colors to the screen.
        gl={{ antialias: true, alpha: true, toneMapping: THREE.NoToneMapping }}
        style={{ background: 'transparent' }}
      >
        <SceneDriver engineRef={engineRef} ledCount={ledCount ?? designed} onBladeClick={onBladeClick} onBladeHold={onBladeHold} onGrab={() => setHint(false)} />
        <BladePostProcessing reducedMotion={reducedMotion} reduceBloom={reduceBloom} graphicsQuality={graphicsQuality} />
      </Canvas>
      {hint && (
        <p className="pointer-events-none absolute left-2 top-2 text-ui-xs text-text-muted">
          Drag the saber to swing it. Drag beside it to look around.
        </p>
      )}
    </div>
  );
}
