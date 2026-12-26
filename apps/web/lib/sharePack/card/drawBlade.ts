import { BladeEngine } from '@kyberstation/engine';
import { paintWord } from '@/lib/air/paint';
import { writesInTheAir } from '@/lib/air/photo';
import { BladeLight } from '@/lib/blade/light';
import { useBladeLookStore } from '@/stores/bladeLookStore';
import { applyDesign, lightUp } from '@/lib/blade/litEngine';
import { bladeBody } from '@/lib/blade/previewSaber';
import { turnedTo } from '@/lib/blade/saberLayout';
import type { LedBufferLike } from '@/lib/blade/types';
import { useBladeStore } from '@/stores/bladeStore';
import { usePreviewSaberStore } from '@/stores/previewSaberStore';
import { cardSaber, layDown } from './cardSaber';
import type { CardContext } from './cardTypes';

/**
 * The lit blades of the saber. A frame of a GIF passes its LEDs, which every
 * blade then shows. Without them the design is lit up first.
 */
export function drawBlade(card: CardContext, frame?: LedBufferLike): void {
  const { ctx, options, layout, theme } = card;
  const saber = cardSaber(card);

  if (writesInTheAir(options.config)) {
    // At rest this blade is dark, so the card shows its photo where the blade would be.
    const upright = layout.saberOrientation === 'vertical';
    const main = saber.blades[0]!;
    const from = saber.startX + main.x * saber.inch;
    const length = main.length * saber.inch;
    const box = upright
      ? { x: layout.left / 2, width: layout.width - layout.left, y: layout.height - from - length, height: length }
      : { x: from, width: length, y: layout.heroY, height: layout.heroH };
    paintWord(ctx as CanvasRenderingContext2D, options.config, { look: useBladeLookStore.getState().look, ...box });
    return;
  }

  const engine = new BladeEngine();
  if (!frame) {
    engine.setTopology(useBladeStore.getState().topology);
    applyDesign(engine, options.config);
    lightUp(engine, options.config);
  }

  const preview = usePreviewSaberStore.getState();
  for (const blade of saber.blades) {
    const turned = turnedTo(blade.heading, saber.width, saber.height);
    const [startX, centerY] = turned.at(saber.startX + blade.x * saber.inch, saber.centerY + blade.y * saber.inch);
    const { halfWidth, tip, flat } = bladeBody(preview, blade.heading);
    layDown(ctx, layout);
    ctx.transform(...turned.matrix);
    new BladeLight().draw(ctx, frame ?? engine.bladeLeds(blade.segment), {
      look: useBladeLookStore.getState().look,
      startX,
      centerY,
      length: blade.length * saber.inch,
      radius: halfWidth * saber.inch,
      tip,
      flat,
      back: flat && !frame ? engine.backEdge : undefined,
      width: turned.width,
      height: turned.height,
      composite: theme.bladeComposite,
    });
    ctx.restore();
  }
}
