import { onScreen } from '@/lib/ledColor';
import { cardSaber } from './cardSaber';
import type { CardContext } from './cardTypes';

/** The background, with a little of the blade's color behind it. */
export function drawBackdrop(card: CardContext): void {
  const { ctx, options, layout, theme } = card;
  const { width, height } = layout;
  const { r, g, b } = onScreen(options.config.baseColor);
  const upright = layout.saberOrientation === 'vertical';
  const { centerY } = cardSaber(card);
  const [x, y] = upright ? [width / 2, height * 0.4] : [width / 2, centerY];

  const wash = theme.backdropBladeWash;
  // Dark cards start from black, light ones from white; otherwise the wash
  // is a black hole in the middle of a white card.
  const base = theme.bladeComposite === 'source-over' ? 255 * (1 - wash) : 0;
  const [red, green, blue] = [r, g, b].map((v) => Math.round(base + v * wash));
  const grad = ctx.createRadialGradient(x, y, 60, x, y, Math.max(width, height) * 0.75);
  grad.addColorStop(0, `rgb(${red}, ${green}, ${blue})`);
  grad.addColorStop(0.35, theme.backdropMid);
  grad.addColorStop(0.75, theme.backdropOuter);
  grad.addColorStop(1, theme.backdropEdge);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}
