'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { readyAir } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';
import { paintSwing } from '@/lib/air/paint';
import { developPhoto, fitSwing, photoOf, SWING_REACH, WHOLE_SWING, type SwingPhoto as Photo, type SwingView } from '@/lib/air/photo';
import { glowSpots, sharpness, useAccessibilityStore } from '@/stores/accessibilityStore';
import { useBladeLookStore } from '@/stores/bladeLookStore';

/** Slower than a real swing, so that you can follow it. */
const SWING_MS = 1500;
/** While someone types, the photo waits for the last letter. */
const WAIT_MS = 120;

interface Developed { photo: Photo; picture: ReturnType<typeof developPhoto>; view: SwingView }

/** The photo of one swing, and the swing that makes it. `air` is the part of the design that writes. */
export function SwingPhoto({ config, air, className = '' }: { config: BladeConfig; air: unknown; className?: string }) {
  const { text, picture } = useMemo(() => readyAir(air), [air]);
  const label = `The photo of one swing, which shows ${text ? `“${text}”` : picture ? 'a picture' : 'nothing yet'}`;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const made = useRef<Developed | null>(null);
  const frame = useRef(0);
  const look = useBladeLookStore((s) => s.look);
  const reduceBloom = useAccessibilityStore((s) => s.reduceBloom);
  const reducedMotion = useAccessibilityStore((s) => s.reducedMotion);
  const [width, setWidth] = useState(0);
  const [swinging, setSwinging] = useState(false);
  const haloScale = reduceBloom ? 0.4 : 1;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const measure = () => setWidth(canvas.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const seen = new ResizeObserver(measure);
    seen.observe(canvas);
    return () => seen.disconnect();
  }, []);

  const showWhole = useCallback(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    if (made.current) ctx.drawImage(made.current.picture as CanvasImageSource, 0, 0, ctx.canvas.width, ctx.canvas.height);
  }, []);

  useEffect(() => {
    if (width === 0) return;
    const develop = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = sharpness();
      const [w, h] = [Math.round(canvas.clientWidth * dpr), Math.round(canvas.clientHeight * dpr)];
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const photo = photoOf(config);
      const view = fitSwing(w, h, WHOLE_SWING, 8 * dpr);
      made.current = photo && { photo, view, picture: developPhoto(photo, { look, view, width: w, height: h, haloScale }) };
      if (!frame.current) showWhole();
    };
    const timer = setTimeout(develop, made.current ? WAIT_MS : 0);
    return () => clearTimeout(timer);
  }, [config, look, haloScale, width, showWhole]);

  const stop = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    setSwinging(false);
  }, []);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const swing = () => {
    const began = performance.now();
    cancelAnimationFrame(frame.current);
    setSwinging(true);
    const step = (now: number) => {
      const part = Math.max(0, now - began) / SWING_MS;
      const ctx = canvasRef.current?.getContext('2d');
      if (part >= 1 || !ctx || !made.current) {
        stop();
        showWhole();
        return;
      }
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      const { photo, picture, view } = made.current;
      paintSwing(ctx, photo, picture, view, { angle: SWING_REACH * (2 * part - 1), look, haloScale, haloSpots: glowSpots() });
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };

  return (
    <div className={`relative overflow-hidden rounded border border-border-subtle bg-[#050508] ${className}`}>
      <canvas ref={canvasRef} role="img" aria-label={label} className="block aspect-[2/1.04] w-full" />
      {!reducedMotion && (
        <button type="button" data-help="air-swing" disabled={swinging} onClick={swing}
          className="absolute bottom-2 right-2 min-h-[28px] rounded border border-border-light bg-bg-deep/85 px-3 text-ui-sm text-text-primary transition-colors hover:border-accent hover:text-accent disabled:opacity-60 phone:static phone:block phone:min-h-[44px] phone:w-full phone:rounded-none phone:border-0 phone:border-t">
          Swing it
        </button>
      )}
    </div>
  );
}
