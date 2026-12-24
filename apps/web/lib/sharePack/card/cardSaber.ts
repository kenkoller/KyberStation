// Where the user's saber goes on a card. Hilt and blades keep their real
// sizes: whatever saber it is, all of it fits.

import { currentSaberPicture } from '@/lib/blade/saberPicture';
import type { CardContext, CardLayout, Ctx } from './cardTypes';

/** A short saber doesn't get blown up beyond this. */
const MOST_PX_PER_INCH = 26;

export function cardSaber({ layout, options }: Pick<CardContext, 'layout' | 'options'>) {
  const saber = currentSaberPicture(options.config.ledCount);
  const upright = layout.saberOrientation === 'vertical';
  // An upright saber is a lying one, turned with `layDown`.
  const [width, height] = upright ? [layout.height, layout.width] : [layout.width, layout.height];
  const [from, to] = upright ? [layout.height - layout.saberTo, layout.height - layout.saberFrom] : [layout.saberFrom, layout.saberTo];
  const room = upright ? layout.width - 2 * layout.left : layout.heroH;

  const long = saber.behind + saber.inches;
  const reach = Math.max(1, ...saber.blades.map((b) => (b.heading === 'up' || b.heading === 'down' ? Math.abs(b.y) + b.length : 0)));
  const inch = Math.min((to - from) / long, room / 2 / reach, MOST_PX_PER_INCH);
  return {
    ...saber,
    width,
    height,
    /** Card pixels per inch. */
    inch,
    startX: (from + to + (saber.behind - saber.inches) * inch) / 2,
    centerY: upright ? layout.width / 2 : layout.heroY + layout.heroH / 2,
  };
}

/** Until `ctx.restore()`, draw as if the saber lay on its side with the tip on the right. */
export function layDown(ctx: Ctx, layout: CardLayout): void {
  ctx.save();
  if (layout.saberOrientation !== 'vertical') return;
  ctx.translate(0, layout.height);
  ctx.rotate(-Math.PI / 2);
}
