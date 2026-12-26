'use client';

import { memo, useCallback, useEffect, useRef, type RefObject } from 'react';
import type { BladeEngine } from '@kyberstation/engine';
import { HiltRenderer } from '@/components/hilt/HiltRenderer';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import { useSaberPicture } from '@/hooks/useSaberPicture';
import { useSwingByDrag } from '@/hooks/useSwingByDrag';
import { BladeLight } from '@/lib/blade/light';
import { bladeBody, milkyTube, tubeReach } from '@/lib/blade/previewSaber';
import { areaSeen, inchesAside, turnedTo } from '@/lib/blade/saberLayout';
import { drawShell } from '@/lib/blade/shell';
import { HILT_INCHES, MAX_BLADE_INCHES } from '@/lib/bladeRenderMetrics';
import { crystalGlow } from '@/lib/ledColor';
import { glowSpots, sharpness, useAccessibilityStore } from '@/stores/accessibilityStore';
import { useBladeLookStore } from '@/stores/bladeLookStore';
import { useBladeStore } from '@/stores/bladeStore';
import { usePreviewSaberStore } from '@/stores/previewSaberStore';
import styles from './SimpleEditor.module.css';

const BACKGROUND = '#050508';
/** Narrower than this, the blade gets most of the width. */
const PHONE = 640;

/** Gives the middle of a blade the color of its LEDs, averaged over short pieces. */
function tintMiddle(
  ctx: CanvasRenderingContext2D,
  leds: ReturnType<BladeEngine['bladeLeds']>,
  { startX, centerY, length, radius }: { startX: number; centerY: number; length: number; radius: number },
) {
  const pieces = Math.min(24, leds.count);
  ctx.globalCompositeOperation = 'multiply';
  for (let i = 0; i < pieces; i++) {
    const from = Math.floor((i * leds.count) / pieces);
    const to = Math.floor(((i + 1) * leds.count) / pieces);
    const sum = { r: 0, g: 0, b: 0 };
    for (let led = from; led < to; led++) {
      sum.r += leds.getR(led);
      sum.g += leds.getG(led);
      sum.b += leds.getB(led);
    }
    if (sum.r + sum.g + sum.b === 0) continue;
    ctx.fillStyle = crystalGlow(sum).color;
    ctx.fillRect(startX + (i * length) / pieces, centerY - radius, length / pieces, radius * 2);
  }
}

/** The big blade. Dragging it swings it, for the picture and the sound alike. */
export const SimpleStage = memo(function SimpleStage({ engineRef }: { engineRef: RefObject<BladeEngine | null> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hiltBoxRef = useRef<HTMLDivElement>(null);
  const hiltRef = useRef<HTMLImageElement | null>(null);
  const view = useRef({ tilt: 0, sway: 0, time: 0 });
  const buffers = useRef<{ scene: HTMLCanvasElement; small: HTMLCanvasElement; lights: BladeLight[] } | null>(null);
  const swing = useSwingByDrag();

  const name = useBladeStore((s) => s.config.name);
  const crystal = useBladeStore((s) => (s.isOn ? s.config.baseColor : null));
  const { hilt: design, hiltInches, blades, inches, behind } = useSaberPicture();
  const look = useBladeLookStore((s) => s.look);
  const reduceBloom = useAccessibilityStore((s) => s.reduceBloom);
  const reducedMotion = useAccessibilityStore((s) => s.reducedMotion);

  // Canvas can't draw an SVG element, only an image of one.
  useEffect(() => {
    const svg = hiltBoxRef.current?.querySelector('svg');
    if (!svg) {
      hiltRef.current = null;
      return;
    }
    const image = new Image();
    image.onload = () => {
      hiltRef.current = image;
    };
    image.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
    return () => {
      image.onload = null;
    };
  }, [design, crystal]);

  useAnimationFrame(
    useCallback(
      (delta: number) => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        const engine = engineRef.current;
        if (!canvas || !ctx || !engine || canvas.clientWidth === 0) return;
        const b = (buffers.current ??= {
          scene: document.createElement('canvas'),
          small: document.createElement('canvas'),
          lights: [],
        });
        const scene = b.scene.getContext('2d');
        const small = b.small.getContext('2d');
        if (!scene || !small) return;

        const phone = canvas.clientWidth < PHONE;
        const dpr = sharpness();
        const w = Math.round(canvas.clientWidth * dpr);
        const h = Math.round(canvas.clientHeight * dpr);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = b.scene.width = w;
          canvas.height = b.scene.height = h;
          b.small.width = Math.max(1, Math.round(w / 10));
          b.small.height = Math.max(1, Math.round(h / 10));
        }

        const { targetAngle, swingSpeed } = engine.motion;
        const v = view.current;
        const ease = (speed: number) => 1 - Math.exp(-delta / speed);
        v.time += delta;
        v.tilt += (-targetAngle * (phone ? 14 : 8) - v.tilt) * ease(150);
        v.sway += ((reducedMotion ? 0 : swingSpeed * 5) - v.sway) * ease(75);

        // One scale for hilt and blades: the longest single blade just fits.
        const inch = (w * (phone ? 0.93 : 0.86)) / Math.max(HILT_INCHES + MAX_BLADE_INCHES, behind + inches);
        const saber = usePreviewSaberStore.getState();
        const { showTube, tube } = saber;
        const startX = (w + (behind - inches) * inch) / 2;
        const hilt = hiltRef.current;
        const hiltLength = hiltInches * inch;
        const hiltHeight = hilt?.naturalWidth ? (hiltLength * hilt.naturalHeight) / hilt.naturalWidth : 0;
        const centerY = h * (phone ? 0.55 : 0.46);

        scene.setTransform(1, 0, 0, 1, 0, 0);
        scene.fillStyle = BACKGROUND;
        scene.fillRect(0, 0, w, h);
        scene.translate(startX, centerY);
        scene.rotate(((v.tilt + Math.sin(v.time / 90) * v.sway) * Math.PI) / 180);
        scene.translate(-startX, -centerY);
        if (hilt) scene.drawImage(hilt, startX - hiltLength, centerY - hiltHeight / 2, hiltLength, hiltHeight);
        const mirrored: (() => void)[] = [];
        blades.forEach((blade, i) => {
          if (blade.segment >= engine.topology.segments.length) return;
          const turned = turnedTo(blade.heading, w, h);
          const [bladeX, bladeY] = turned.at(startX + blade.x * inch, centerY + blade.y * inch);
          const { halfWidth, tip, flat } = bladeBody(saber, blade.heading);
          const body = { startX: bladeX, centerY: bladeY, length: blade.length * inch, radius: halfWidth * inch, tip, flat };
          scene.save();
          scene.transform(...turned.matrix);
          if (showTube) drawShell(scene, { ...body, milky: milkyTube(tube) });
          const leds = engine.bladeLeds(blade.segment);
          const place = scene.getTransform();
          mirrored.push(() => {
            small.save();
            small.transform(place.a, place.b, place.c, place.d, place.e, place.f);
            tintMiddle(small, leds, body);
            small.restore();
          });
          // The light is painted over all of the picture that shows, however far the blade is turned.
          const area = areaSeen(place, w, h);
          scene.translate(area.x, area.y);
          (b.lights[i] ??= new BladeLight()).draw(scene, leds, {
            ...body, startX: bladeX - area.x, centerY: bladeY - area.y, width: area.width, height: area.height,
            look, reach: tubeReach(tube), back: flat && engine.backEdge, showCover: showTube, haloScale: reduceBloom ? 0.4 : 1, haloSpots: glowSpots(),
          });
          scene.restore();
        });
        ctx.drawImage(b.scene, 0, 0);

        // The floor's reflection: a small copy, flipped. Scaling it back up blurs it. A side blade stays above the floor.
        const lowest = centerY + inchesAside(blades) * inch;
        const floor = Math.max(h * 0.74, lowest);
        small.setTransform(b.small.width / w, 0, 0, b.small.height / h, 0, 0);
        small.globalCompositeOperation = 'source-over';
        small.drawImage(b.scene, 0, 0, w, h);
        // On camera the middle is white because it is too bright. Its weaker mirror image isn't, so it has the color of the LEDs.
        if (look === 'camera') mirrored.forEach((tint) => tint());
        // It gets brighter away from the edge of the floor, or that edge shows as a line through the glow.
        const shift = floor > lowest ? h * 0.16 : 0;
        const nearFloor = small.createLinearGradient(0, floor - shift, 0, floor - shift - h * 0.1);
        nearFloor.addColorStop(0, 'rgba(0,0,0,0)');
        nearFloor.addColorStop(1, '#000');
        small.globalCompositeOperation = 'destination-in';
        small.fillStyle = nearFloor;
        small.fillRect(0, 0, w, h);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, floor, w, h - floor);
        ctx.clip();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = reduceBloom ? 0.12 : 0.3;
        ctx.translate(0, floor * 2 - shift);
        ctx.scale(1, -1);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(b.small, 0, 0, w, h);
        ctx.restore();
        const fade = ctx.createLinearGradient(0, floor, 0, h);
        fade.addColorStop(0, 'rgba(5,5,8,0)');
        fade.addColorStop(1, 'rgba(5,5,8,1)');
        ctx.fillStyle = fade;
        ctx.fillRect(0, floor, w, h - floor);
      },
      [engineRef, look, reduceBloom, reducedMotion, blades, behind, inches, hiltInches],
    ),
  );

  return (
    <>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`Your blade: ${name ?? 'My blade'}`}
        data-help="stage"
        className={styles.canvas}
        {...swing}
      />
      <div ref={hiltBoxRef} hidden>
        {design && <HiltRenderer assembly={design} orientation="horizontal" longAxisSize={600} crystalLight={crystal} ariaLabel="" />}
      </div>
    </>
  );
});
