// Putting the photo of a swing on a canvas: whole, half way through, or as a small picture.

import type { BladeConfig } from '@kyberstation/engine';
import { HANDS_TO_BLADE } from '@kyberstation/codegen';
import { BladeLight, type BladeLook } from '@/lib/blade/light';
import { aroundTheWord, developPhoto, fitStraight, fitSwing, FRAME_DEGREES, photoOf, SWING_REACH, writesInTheAir, type SwingPhoto, type SwingView } from './photo';

type Picture = HTMLCanvasElement | OffscreenCanvas;

/** From here on, an arc would leave most of the room empty. */
const WIDE = 3;
const KEEP = 60;
const developed = new Map<string, Picture | null>();

/** The word or picture this design writes, as large as fits. Null when it writes nothing. */
export function smallPhoto(config: BladeConfig, look: BladeLook, width: number, height: number, haloScale = 1): Picture | null {
  const { name: _name, ...rest } = config;
  const key = `${look} ${Math.round(width)} ${Math.round(height)} ${haloScale} ${JSON.stringify(rest)}`;
  if (!developed.has(key)) {
    if (developed.size >= KEEP) developed.delete(developed.keys().next().value as string);
    const photo = photoOf(config);
    // The glow needs some room around the letters.
    const fit = width > height * WIDE ? fitStraight : fitSwing;
    const view = photo?.lit && fit(width, height, aroundTheWord(photo), Math.min(width, height) * 0.16);
    developed.set(key, photo && view ? developPhoto(photo, { look, view, width, height, haloScale, fadeAtEdges: true }) : null);
  }
  return developed.get(key)!;
}


/**
 * A blade that writes in the air is dark in a picture of it at rest. This puts
 * what it writes there instead, and tells whether it did.
 */
export function paintWord(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, config: BladeConfig,
  { look, x, y, width, height, haloScale = 1 }: { look: BladeLook; x: number; y: number; width: number; height: number; haloScale?: number },
): boolean {
  if (!writesInTheAir(config)) return false;
  const picture = smallPhoto(config, look, Math.round(width), Math.round(height), haloScale);
  if (picture) ctx.drawImage(picture as CanvasImageSource, x, y, width, height);
  return true;
}

let blades: BladeLight | undefined;

/** The blade as it stands at this angle, over what it has written so far. */
export function paintSwing(
  ctx: CanvasRenderingContext2D, photo: SwingPhoto, finished: Picture, view: SwingView,
  { angle, look, haloScale, haloSpots }: { angle: number; look: BladeLook; haloScale: number; haloSpots: number },
): void {
  const { width, height } = ctx.canvas;
  const turn = (degrees: number) => ((degrees - 90) * Math.PI) / 180;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(view.x, view.y);
  ctx.arc(view.x, view.y, width + height, turn(-179), turn(angle));
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(finished as CanvasImageSource, 0, 0, width, height);
  ctx.restore();

  const start = view.blade * HANDS_TO_BLADE;
  const radius = Math.max(1.5, view.blade / 72);
  ctx.save();
  ctx.translate(view.x, view.y);
  ctx.rotate(turn(angle));
  // The hilt, and the tube while nothing in it is lit.
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(150, 158, 175, 0.75)';
  ctx.lineWidth = radius * 2.6;
  ctx.beginPath();
  ctx.moveTo(start * 0.15, 0);
  ctx.lineTo(start - radius, 0);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(190, 200, 220, 0.16)';
  ctx.lineWidth = radius * 2;
  ctx.beginPath();
  ctx.moveTo(start + radius, 0);
  ctx.lineTo(start + view.blade, 0);
  ctx.stroke();

  const i = Math.max(0, Math.min(photo.frames - 1, Math.floor((angle + SWING_REACH) / FRAME_DEGREES)));
  const from = i * photo.leds * 3;
  const at = (led: number, c: number) => photo.colors[from + led * 3 + c]!;
  const margin = radius * 26;
  ctx.translate(start - margin, -margin);
  (blades ??= new BladeLight()).draw(ctx, { count: photo.leds, getR: (l) => at(l, 0), getG: (l) => at(l, 1), getB: (l) => at(l, 2) }, {
    look, startX: margin, length: view.blade, centerY: margin, radius, width: view.blade + 2 * margin, height: 2 * margin, haloScale, haloSpots, fadeAtEdges: true,
  });
  ctx.restore();
}
