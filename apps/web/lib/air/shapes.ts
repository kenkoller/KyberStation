// Pictures to start from, drawn here so that they are ours to give away.

import { readSource, type Source } from './draw';

const SIZE = 240;
type Draw = (ctx: CanvasRenderingContext2D) => void;

const star = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number, points = 5, inner = 0.42) => {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const r = i % 2 ? size * inner : size;
    ctx.lineTo(x + r * Math.cos(angle), y + r * Math.sin(angle));
  }
  ctx.closePath();
  ctx.fill();
};

export const SHAPES: ReadonlyArray<{ id: string; name: string; colors: number; draw: Draw }> = [
  {
    id: 'heart', name: 'Heart', colors: 0,
    draw: (ctx) => {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(120, 218);
      ctx.bezierCurveTo(20, 140, 6, 92, 22, 58);
      ctx.bezierCurveTo(42, 14, 100, 18, 120, 66);
      ctx.bezierCurveTo(140, 18, 198, 14, 218, 58);
      ctx.bezierCurveTo(234, 92, 220, 140, 120, 218);
      ctx.fill();
    },
  },
  { id: 'star', name: 'Star', colors: 0, draw: (ctx) => { ctx.fillStyle = '#fff'; star(ctx, 120, 130, 116); } },
  {
    id: 'bolt', name: 'Lightning', colors: 0,
    draw: (ctx) => {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      for (const [x, y] of [[140, 8], [52, 138], [112, 138], [92, 232], [190, 94], [126, 94], [164, 8]] as const) ctx.lineTo(x, y);
      ctx.fill();
    },
  },
  {
    id: 'smile', name: 'Smile', colors: 0,
    draw: (ctx) => {
      ctx.fillStyle = '#ffb400';
      ctx.beginPath();
      ctx.arc(120, 120, 112, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#000';
      for (const x of [82, 158]) {
        ctx.beginPath();
        ctx.ellipse(x, 92, 14, 22, 0, 0, 7);
        ctx.fill();
      }
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#000';
      ctx.beginPath();
      ctx.arc(120, 124, 62, 0.35, Math.PI - 0.35);
      ctx.stroke();
    },
  },
  {
    id: 'planet', name: 'Planet', colors: 7,
    draw: (ctx) => {
      const ring = (from: number, to: number) => {
        ctx.save();
        ctx.translate(120, 124);
        ctx.rotate(-0.32);
        ctx.scale(1, 0.27);
        ctx.lineWidth = 20;
        ctx.strokeStyle = '#ffd27a';
        ctx.beginPath();
        ctx.arc(0, 0, 106, from, to);
        ctx.stroke();
        ctx.restore();
      };
      ring(Math.PI, 2 * Math.PI);
      ctx.save();
      ctx.beginPath();
      ctx.arc(120, 124, 66, 0, 7);
      ctx.clip();
      ctx.translate(120, 124);
      ctx.rotate(-0.32);
      ['#0a4dff', '#12a0ff', '#0a4dff', '#38d6ff', '#0a4dff', '#7a2cff'].forEach((color, i) => {
        ctx.fillStyle = color;
        ctx.fillRect(-70, -70 + i * 24, 140, 25);
      });
      ctx.restore();
      ring(0, Math.PI);
      ctx.fillStyle = '#ffffff';
      star(ctx, 34, 40, 20, 4, 0.3);
      star(ctx, 206, 214, 14, 4, 0.3);
    },
  },
];

export function shapeSource(id: string): Source | null {
  const shape = SHAPES.find((s) => s.id === id);
  const el = document.createElement('canvas');
  el.width = el.height = SIZE;
  const ctx = el.getContext('2d');
  if (!shape || !ctx) return null;
  shape.draw(ctx);
  return readSource(shape.name, ctx.getImageData(0, 0, SIZE, SIZE).data, SIZE, SIZE);
}
