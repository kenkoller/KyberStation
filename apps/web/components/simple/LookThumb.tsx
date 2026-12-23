'use client';

import { memo, useEffect, useRef } from 'react';
import { BladeEngine } from '@kyberstation/engine';
import type { BladeConfig } from '@kyberstation/engine';
import { BladeLight, type BladeLook } from '@/lib/blade/light';
import { applyDesign, lightUp } from '@/lib/blade/litEngine';
import { useBladeLookStore } from '@/stores/bladeLookStore';
import styles from './SimpleEditor.module.css';

const WIDTH = 320;
const HEIGHT = 72;
const KEEP = 120;
/** Pictures already made, so changing tabs doesn't make them again. */
const made = new Map<string, HTMLCanvasElement>();

function picture(key: string, config: BladeConfig, look: BladeLook): HTMLCanvasElement {
  const ready = made.get(key);
  if (ready) return ready;
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const engine = new BladeEngine();
    applyDesign(engine, config);
    lightUp(engine, config);
    new BladeLight().draw(ctx, engine.leds, {
      look, startX: 26, length: 268, centerY: HEIGHT / 2, radius: 6, width: WIDTH, height: HEIGHT, fadeAtEdges: true,
    });
  }
  if (made.size >= KEEP) made.delete(made.keys().next().value as string);
  made.set(key, canvas);
  return canvas;
}

/** A still picture of a lit blade. */
export const LookThumb = memo(function LookThumb({ config }: { config: BladeConfig }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const look = useBladeLookStore((s) => s.look);
  useEffect(() => {
    const key = look + JSON.stringify(config);
    const draw = () => {
      const ctx = ref.current?.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      ctx.drawImage(picture(key, config, look), 0, 0);
    };
    if (made.has(key)) {
      draw();
      return;
    }
    // One task each, so a shelf full of new pictures doesn't freeze the blade.
    const timer = setTimeout(draw, 0);
    return () => clearTimeout(timer);
  }, [config, look]);
  return <canvas ref={ref} width={WIDTH} height={HEIGHT} className={styles.thumb} aria-hidden="true" />;
});
