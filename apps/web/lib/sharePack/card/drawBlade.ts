import { BladeEngine } from '@kyberstation/engine';
import { BladeLight } from '@/lib/blade/light';
import { useBladeLookStore } from '@/stores/bladeLookStore';
import { applyDesign, lightUp } from '@/lib/blade/litEngine';
import { bladeWidth } from '@/lib/blade/previewSaber';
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

  const engine = new BladeEngine();
  if (!frame) {
    engine.setTopology(useBladeStore.getState().topology);
    applyDesign(engine, options.config);
    lightUp(engine, options.config);
  }

  const { width, tip, shape } = usePreviewSaberStore.getState();
  for (const blade of saber.blades) {
    const turned = turnedTo(blade.heading, saber.width, saber.height);
    const [startX, centerY] = turned.at(saber.startX + blade.x * saber.inch, saber.centerY + blade.y * saber.inch);
    // A flat blade has round side blades, if any.
    const kind = blade.heading === 'right' || blade.heading === 'left' ? shape : 'round';
    layDown(ctx, layout);
    ctx.transform(...turned.matrix);
    new BladeLight().draw(ctx, frame ?? engine.bladeLeds(blade.segment), {
      look: useBladeLookStore.getState().look,
      startX,
      centerY,
      length: blade.length * saber.inch,
      radius: (bladeWidth({ width, shape: kind }) / 2) * saber.inch,
      tip,
      shape: kind,
      width: turned.width,
      height: turned.height,
      composite: theme.bladeComposite,
    });
    ctx.restore();
  }
}
