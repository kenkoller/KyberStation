// The plastic of a blade that is off: a hollow, slightly milky tube is
// brightest where you look along its wall, at the two edges. A flat blade is a
// slab, with its cover on it.

import type { FlatBlade } from './flatBlade';
import { coverLight, flatRaster, makeCanvas, traceFlat, type FlatRaster } from './flatRaster';
import { showLight, tipEdges, tipLength } from './light';
import type { TipId } from './previewSaber';

export interface ShellOptions {
  startX: number;
  length: number;
  centerY: number;
  radius: number;
  tip?: TipId;
  /** The outline and cover of a flat blade. Unset for a round one. */
  flat?: FlatBlade;
  /** 0 for a clear tube, 1 for the milkiest. */
  milky?: number;
}

type AnyCtx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function outline(ctx: AnyCtx, { startX, length, centerY, radius, tip }: ShellOptions): void {
  const reach = Math.min(length, tipLength(radius, tip));
  const start = startX + length - reach;
  const steps = 24;
  // Closer together near the end, where the outline turns.
  const at = Array.from({ length: steps }, (_, i) => reach * Math.sin(((i / steps) * Math.PI) / 2));
  const edges = at.map((d) => tipEdges(d, radius, tip) ?? [0, 0]);
  ctx.beginPath();
  ctx.moveTo(startX, centerY - radius);
  at.forEach((d, i) => ctx.lineTo(start + d, centerY + edges[i]![0]! * radius));
  if (tip === 'flat') ctx.lineTo(start + reach, centerY - radius * 0.6), ctx.lineTo(start + reach, centerY + radius * 0.6);
  else ctx.lineTo(start + reach, centerY);
  for (let i = steps - 1; i >= 0; i--) ctx.lineTo(start + at[i]!, centerY + edges[i]![1]! * radius);
  ctx.lineTo(startX, centerY + radius);
  ctx.closePath();
}

const white = (a: number) => `rgba(214, 222, 236, ${a.toFixed(3)})`;

/** The unlit cover, painted once for each size. */
const covers = new WeakMap<FlatRaster, ReturnType<typeof makeCanvas>>();

function paintCover(raster: FlatRaster, flat: FlatBlade): ReturnType<typeof makeCanvas> {
  const canvas = makeCanvas();
  canvas.width = raster.w;
  canvas.height = raster.h;
  const ctx = canvas.getContext('2d') as AnyCtx | null;
  if (!ctx) return canvas;
  const room = coverLight(flat, raster);
  const image = ctx.createImageData(raster.w, raster.h);
  raster.covered.forEach((covered, i) => {
    if (covered === 0) return;
    image.data.set([...showLight('eye', room(i, 0), room(i, 1), room(i, 2)), covered * 255], i * 4);
  });
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** A flat blade that is off: a milky slab with its strip along the edges, and the cover on it. */
function drawFlatShell(ctx: AnyCtx, place: Parameters<typeof traceFlat>[1], milky: number): void {
  const { radius } = place;
  const raster = flatRaster(place);
  ctx.save();
  ctx.beginPath();
  traceFlat(ctx, place);
  ctx.fillStyle = white(0.12 + 0.2 * milky);
  ctx.fill();
  ctx.lineWidth = Math.max(1, radius * 0.07);
  ctx.strokeStyle = white(0.3);
  ctx.stroke();
  ctx.clip();
  ctx.lineWidth = radius * 0.5;
  ctx.strokeStyle = white(0.07 + 0.08 * milky);
  ctx.stroke();
  if (raster) {
    let cover = covers.get(raster);
    if (!cover) covers.set(raster, (cover = paintCover(raster, place.flat)));
    ctx.drawImage(cover as CanvasImageSource, raster.x, raster.y);
  }
  ctx.restore();
}

export function drawShell(ctx: AnyCtx, options: ShellOptions): void {
  const { startX, length, centerY, radius } = options;
  if (length < 1 || radius < 0.5) return;
  const { flat } = options;
  if (flat) return drawFlatShell(ctx, { startX, length, centerY, radius, flat }, options.milky ?? 0.6);
  const milky = options.milky ?? 0.6;
  const across = ctx.createLinearGradient(0, centerY - radius, 0, centerY + radius);
  const wall = 0.2 + 0.16 * milky;
  const body = 0.05 + 0.17 * milky;
  across.addColorStop(0, white(wall));
  across.addColorStop(0.14, white(body));
  across.addColorStop(0.24, white(body + 0.2));
  across.addColorStop(0.34, white(body + 0.03));
  across.addColorStop(0.8, white(body * 0.7));
  across.addColorStop(1, white(wall * 0.75));
  ctx.save();
  outline(ctx, options);
  ctx.fillStyle = across;
  ctx.fill();
  ctx.lineWidth = Math.max(1, radius * 0.07);
  ctx.strokeStyle = white(0.26);
  ctx.stroke();
  // The LED strip shows through.
  ctx.clip();
  ctx.fillStyle = `rgba(12, 14, 20, ${(0.34 - 0.24 * milky).toFixed(3)})`;
  ctx.fillRect(startX, centerY - radius * 0.3, length - radius * 1.4, radius * 0.6);
  ctx.restore();
}
