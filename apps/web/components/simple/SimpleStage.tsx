'use client';

import { memo, useCallback, useEffect, useRef, type PointerEvent, type RefObject } from 'react';
import type { BladeEngine } from '@kyberstation/engine';
import { HiltRenderer } from '@/components/hilt/HiltRenderer';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import { useSaberPicture } from '@/hooks/useSaberPicture';
import { BladeLight } from '@/lib/blade/light';
import { bladeWidth, milkyTube } from '@/lib/blade/previewSaber';
import { turnedTo } from '@/lib/blade/saberLayout';
import { drawShell } from '@/lib/blade/shell';
import { HILT_INCHES, MAX_BLADE_INCHES } from '@/lib/bladeRenderMetrics';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { useBladeLookStore } from '@/stores/bladeLookStore';
import { useBladeStore } from '@/stores/bladeStore';
import { usePreviewSaberStore } from '@/stores/previewSaberStore';
import styles from './SimpleEditor.module.css';

const BACKGROUND = '#050508';
/** Narrower than this, the blade gets most of the width. */
const PHONE = 640;
/** A drag this fast, in CSS px per ms, is a full swing. */
const FULL_SWING = 1.6;

/** The big blade. Dragging it swings it, for the picture and the sound alike. */
export const SimpleStage = memo(function SimpleStage({ engineRef }: { engineRef: RefObject<BladeEngine | null> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hiltBoxRef = useRef<HTMLDivElement>(null);
  const hiltRef = useRef<HTMLImageElement | null>(null);
  const view = useRef({ tilt: 0, sway: 0, time: 0 });
  const buffers = useRef<{ scene: HTMLCanvasElement; small: HTMLCanvasElement; lights: BladeLight[] } | null>(null);
  const drag = useRef({ x: 0, y: 0, time: 0 });
  const settle = useRef<ReturnType<typeof setTimeout>>();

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

  useEffect(() => () => clearTimeout(settle.current), []);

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
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
        const { width, tip, shape, showTube, tube } = usePreviewSaberStore.getState();
        const startX = (w + (behind - inches) * inch) / 2;
        const hilt = hiltRef.current;
        const hiltLength = hiltInches * inch;
        const hiltHeight = hilt?.naturalWidth ? (hiltLength * hilt.naturalHeight) / hilt.naturalWidth : 0;
        const centerY = h * (phone ? 0.5 : 0.46);

        scene.setTransform(1, 0, 0, 1, 0, 0);
        scene.fillStyle = BACKGROUND;
        scene.fillRect(0, 0, w, h);
        scene.translate(startX, centerY);
        scene.rotate(((v.tilt + Math.sin(v.time / 90) * v.sway) * Math.PI) / 180);
        scene.translate(-startX, -centerY);
        if (hilt) scene.drawImage(hilt, startX - hiltLength, centerY - hiltHeight / 2, hiltLength, hiltHeight);
        blades.forEach((blade, i) => {
          if (blade.segment >= engine.topology.segments.length) return;
          const turned = turnedTo(blade.heading, w, h);
          const [bladeX, bladeY] = turned.at(startX + blade.x * inch, centerY + blade.y * inch);
          // A flat blade has round side blades, if any.
          const kind = blade.heading === 'right' || blade.heading === 'left' ? shape : 'round';
          const body = {
            startX: bladeX, centerY: bladeY, length: blade.length * inch, radius: (bladeWidth({ width, shape: kind }) / 2) * inch, tip, shape: kind,
          };
          scene.save();
          scene.transform(...turned.matrix);
          if (showTube) drawShell(scene, { ...body, milky: milkyTube(tube) });
          (b.lights[i] ??= new BladeLight()).draw(scene, engine.bladeLeds(blade.segment), {
            ...body, look, width: turned.width, height: turned.height, haloScale: reduceBloom ? 0.4 : 1,
          });
          scene.restore();
        });
        ctx.drawImage(b.scene, 0, 0);

        // The floor's reflection: a small copy, flipped. Scaling it back up blurs it.
        const floor = h * 0.74;
        small.drawImage(b.scene, 0, 0, b.small.width, b.small.height);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, floor, w, h - floor);
        ctx.clip();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = reduceBloom ? 0.12 : 0.3;
        ctx.translate(0, floor * 2 - h * 0.16);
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

  const onPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    drag.current = { x: e.clientX, y: e.clientY, time: e.timeStamp };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const distance = Math.hypot(e.clientX - drag.current.x, e.clientY - drag.current.y);
    const speed = distance / Math.max(1, e.timeStamp - drag.current.time);
    drag.current = { x: e.clientX, y: e.clientY, time: e.timeStamp };
    const { setMotionSim } = useBladeStore.getState();
    setMotionSim({ swing: Math.round(Math.min(1, speed / FULL_SWING) * 100) });
    clearTimeout(settle.current);
    settle.current = setTimeout(() => setMotionSim({ swing: 0 }), 160);
  };

  return (
    <>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`Your blade: ${name ?? 'My blade'}`}
        data-help="stage"
        className={styles.canvas}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
      />
      <div ref={hiltBoxRef} hidden>
        {design && <HiltRenderer assembly={design} orientation="horizontal" longAxisSize={600} crystalLight={crystal} ariaLabel="" />}
      </div>
    </>
  );
});
