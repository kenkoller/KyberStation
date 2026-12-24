import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { HiltRenderer } from '@/components/hilt/HiltRenderer';
import { cardSaber, layDown } from './cardSaber';
import type { CardContext } from './cardTypes';
import { svgStringToImage } from './canvasUtils';

/** The user's hilt, the same drawing as in the editor. */
export async function drawHilt(card: CardContext): Promise<void> {
  const { ctx, layout, options } = card;
  const { hilt, hiltInches, hiltAcross, inch, startX, centerY } = cardSaber(card);
  if (!hilt) return;
  const [length, across] = [hiltInches * inch, hiltAcross * inch];
  const image = await svgStringToImage(renderToStaticMarkup(
    createElement(HiltRenderer, { assembly: hilt, orientation: 'horizontal', longAxisSize: length, crystalLight: options.config.baseColor }),
  ));
  layDown(ctx, layout);
  ctx.drawImage(image, startX - length, centerY - across / 2, length, across);
  ctx.restore();
}
