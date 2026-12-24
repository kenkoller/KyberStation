// The plastic tube of a blade that is off: a hollow, slightly milky tube is
// brightest where you look along its wall, at the two edges.

import { tipEdges, tipLength } from './light';
import type { BladeShape, TipId } from './previewSaber';

export interface ShellOptions {
  startX: number;
  length: number;
  centerY: number;
  radius: number;
  tip?: TipId;
  shape?: BladeShape;
  /** 0 for a clear tube, 1 for the milkiest. */
  milky?: number;
}

type AnyCtx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function outline(ctx: AnyCtx, { startX, length, centerY, radius, tip, shape }: ShellOptions): void {
  const reach = Math.min(length, tipLength(radius, tip, shape));
  const start = startX + length - reach;
  const steps = 24;
  // Closer together near the end, where the outline turns.
  const at = Array.from({ length: steps }, (_, i) => reach * Math.sin(((i / steps) * Math.PI) / 2));
  const edges = at.map((d) => tipEdges(d, radius, tip, shape) ?? [0, 0]);
  ctx.beginPath();
  ctx.moveTo(startX, centerY - radius);
  at.forEach((d, i) => ctx.lineTo(start + d, centerY + edges[i]![0]! * radius));
  if (shape === 'sword') ctx.lineTo(start + reach, centerY + radius);
  else if (tip === 'flat') ctx.lineTo(start + reach, centerY - radius * 0.6), ctx.lineTo(start + reach, centerY + radius * 0.6);
  else ctx.lineTo(start + reach, centerY);
  for (let i = steps - 1; i >= 0; i--) ctx.lineTo(start + at[i]!, centerY + edges[i]![1]! * radius);
  ctx.lineTo(startX, centerY + radius);
  ctx.closePath();
}

export function drawShell(ctx: AnyCtx, options: ShellOptions): void {
  const { startX, length, centerY, radius } = options;
  if (length < 1 || radius < 0.5) return;
  const milky = options.milky ?? 0.6;
  const across = ctx.createLinearGradient(0, centerY - radius, 0, centerY + radius);
  const white = (a: number) => `rgba(214, 222, 236, ${a.toFixed(3)})`;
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
