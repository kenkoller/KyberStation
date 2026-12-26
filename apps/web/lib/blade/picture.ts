import { BladeEngine } from '@kyberstation/engine';
import type { BladeConfig } from '@kyberstation/engine';
import { paintWord } from '@/lib/air/paint';
import { BladeLight, type BladeLook } from '@/lib/blade/light';
import { applyDesign, lightUp } from '@/lib/blade/litEngine';
import { strikePose } from '@/lib/blade/trick';

export const PICTURE_WIDTH = 320;
export const PICTURE_HEIGHT = 72;

/** Draw a still picture of a lit blade. */
export function drawBladePicture(config: BladeConfig, look: BladeLook): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = PICTURE_WIDTH;
  canvas.height = PICTURE_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (ctx && !paintWord(ctx, config, { look, x: 0, y: 0, width: PICTURE_WIDTH, height: PICTURE_HEIGHT })) {
    const engine = new BladeEngine();
    applyDesign(engine, config);
    lightUp(engine, config);
    strikePose(engine, config);
    new BladeLight().draw(ctx, engine.leds, {
      look,
      startX: 26,
      length: 268,
      centerY: PICTURE_HEIGHT / 2,
      radius: 4,
      width: PICTURE_WIDTH,
      height: PICTURE_HEIGHT,
      fadeAtEdges: true,
    });
  }
  return canvas;
}

/** The picture kept with a saved preset, or undefined if it can't be drawn. */
export function bladeThumbnail(config: BladeConfig, look: BladeLook): string | undefined {
  try {
    const url = drawBladePicture(config, look).toDataURL('image/png');
    return url?.startsWith('data:image/') ? url : undefined;
  } catch {
    return undefined;
  }
}

/** Whether the preview can run this design at all. Imported files may not. */
export function canDrawBlade(config: BladeConfig): boolean {
  try {
    const engine = new BladeEngine();
    applyDesign(engine, config);
    lightUp(engine, config);
    return true;
  } catch {
    return false;
  }
}
