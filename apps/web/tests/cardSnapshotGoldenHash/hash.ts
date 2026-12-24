// FNV-1a 32-bit over a canvas, the same hash as in tests/rendererGoldenHash.
// Whole cards aren't hashed: macOS and Linux draw letters differently.

import type { Canvas } from 'canvas';

// ─── Browser-canvas-shape (subset used by getImageData) ──────────────
interface MinimalCanvas {
  width: number;
  height: number;
  getContext(type: '2d'): {
    fillStyle: string | CanvasGradient | CanvasPattern;
    fillRect(x: number, y: number, w: number, h: number): void;
    getImageData(x: number, y: number, w: number, h: number): {
      data: Uint8ClampedArray | Uint8Array;
    };
  } | null;
}

function fnv1aBytes(buffer: Uint8Array | Uint8ClampedArray): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < buffer.length; i++) {
    hash ^= buffer[i];
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

/** Hash every pixel of a canvas. Returns 8-char hex. Sensitive to AA;
 *  used by the FNV drift sentinel only. */
export function hashCanvas(canvas: Canvas | MinimalCanvas): string {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('hashCanvas: no 2D context');
  const { width, height } = canvas;
  const imgData = ctx.getImageData(0, 0, width, height);
  return fnv1aBytes(imgData.data);
}
