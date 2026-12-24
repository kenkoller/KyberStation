'use client';
import { useEffect, useRef, type MutableRefObject } from 'react';
import type { BladeEngine } from '@kyberstation/engine';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import { useSaberPicture } from '@/hooks/useSaberPicture';
import { inchPx } from '@/lib/blade/saberLayout';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { useUIStore } from '@/stores/uiStore';
import { toCss } from '@/lib/ledColor';

/**
 * The LEDs as flat blocks, right under the blade they belong to. A staff's
 * second blade is on the left, as in the picture above; side blades stand
 * across the strip, so they are left out.
 */
export function PixelStripPanel({ engineRef }: { engineRef: MutableRefObject<BladeEngine | null> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1 });
  const brightness = useUIStore((s) => s.brightness);
  const { blades, startFrac } = useSaberPicture();
  const isPaused = useUIStore((s) => s.isPaused);
  const reducedMotion = useAccessibilityStore((s) => s.reducedMotion);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      sizeRef.current = { w: width, h: height, dpr };
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useAnimationFrame(() => {
    const engine = engineRef.current;
    const ctx = canvasRef.current?.getContext('2d');
    const { w, h, dpr } = sizeRef.current;
    if (!engine || !ctx || w <= 0 || h <= 0) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#030305';
    ctx.fillRect(0, 0, w, h);

    const inch = inchPx(w, startFrac);
    const level = brightness / 100;
    for (const blade of blades) {
      if (blade.heading === 'up' || blade.heading === 'down') continue;
      if (blade.segment >= engine.topology.segments.length) continue;
      const leds = engine.bladeLeds(blade.segment);
      const from = (w * startFrac) / 1000 + blade.x * inch;
      const length = blade.length * inch;
      const left = blade.heading === 'left' ? from - length : from;

      ctx.fillStyle = 'rgba(10, 12, 20, 0.8)';
      ctx.fillRect(left - 2, 0, length + 4, h);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.strokeRect(left - 2, 0, length + 4, h);

      const cell = length / Math.max(1, leds.count);
      const block = Math.max(cell - 0.3 / dpr, 0.5 / dpr);
      for (let i = 0; i < leds.count; i++) {
        ctx.fillStyle = toCss({ r: leds.getR(i) * level, g: leds.getG(i) * level, b: leds.getB(i) * level });
        ctx.fillRect(blade.heading === 'left' ? from - (i + 1) * cell : from + i * cell, 2, block, h - 4);
      }
    }
  }, {
    // Part of the analysis, so it stops with every kind of pause: you can read off single LEDs.
    enabled: !isPaused,
    maxFps: reducedMotion ? 2 : undefined,
  });

  return (
    <div ref={containerRef} className="h-full w-full">
      <canvas ref={canvasRef} className="h-full w-full" role="img" aria-label="The blade, LED by LED" />
    </div>
  );
}
