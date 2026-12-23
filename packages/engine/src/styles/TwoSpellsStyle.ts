import { FrameStyle } from './BaseStyle.js';
import { blend, Flames, humFlicker, scaleColor, smoothStep, Sparkles, stripesAt, WHITE } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

const ICE: readonly RGB[] = [
  { r: 60, g: 150, b: 255 }, { r: 170, g: 230, b: 255 }, { r: 90, g: 190, b: 255 }, { r: 20, g: 90, b: 200 },
];

/** Two special abilities: ice on a twist to the right, fire on a twist to the left. */
export class TwoSpellsStyle extends FrameStyle {
  readonly id = 'twoSpells';
  readonly name = 'Two Spells';
  readonly description = 'Hold Aux and twist. Right freezes the blade for three seconds, left sets it on fire.';

  private readonly since = { ice: Infinity, fire: Infinity };
  private burning = false;
  private flicker = 0;
  private readonly frost = new Sparkles(6, 900);
  private readonly flames = new Flames();

  protected step(seconds: number, context: StyleContext): void {
    this.since.ice = this.ability === 3 ? 0 : this.since.ice + seconds * 1000;
    this.since.fire = this.ability === 4 ? 0 : this.since.fire + seconds * 1000;
    if (this.ability === 3 || this.ability === 4) this.burning = this.ability === 4;
    this.flicker = 0.4 * humFlicker(context);
    this.frost.step(seconds);
    this.flames.step(seconds);
  }

  protected shade(position: number, context: StyleContext): RGB {
    const base = scaleColor(context.config.baseColor, 1 - this.flicker);
    const covered = spread(position, this.burning ? this.since.fire : this.since.ice);
    if (covered === 0) return base;
    if (!this.burning) {
      const ice = stripesAt(ICE, (position * 143 * 50000) / 6000);
      return blend(base, blend(ice, WHITE, this.frost.at(position)), covered);
    }
    const flames = this.flames.color(position, { r: 255, g: 50, b: 0 }, { r: 255, g: 180, b: 0 });
    return blend(base, blend({ r: 70, g: 8, b: 0 }, flames, 0.854), covered);
  }
}

/** Climbs from the hilt in 0.3 s, holds until 3 s after the cast, and retreats in 0.6 s. */
function spread(position: number, ageMs: number): number {
  const reach = ageMs < 300 ? ageMs / 300 : Math.min(1, (3600 - ageMs) / 600);
  return reach <= 0 ? 0 : smoothStep(position, -0.092 + 1.19 * reach, -0.153);
}
