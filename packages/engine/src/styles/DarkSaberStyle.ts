import { FrameStyle } from './BaseStyle.js';
import { approach, blend, bump, Drift, Grain, smoothStep, Sparkles, WHITE } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

/** Dark, but not off: LEDs at zero look broken next to lit ones. */
const CORE: RGB = { r: 5, g: 5, b: 5 };
const GLOW: RGB = { r: 190, g: 205, b: 255 };
const CRACKLE: RGB = { r: 120, g: 150, b: 255 };

/**
 * The Mandalorian Darksaber on one row of LEDs.
 *
 * On screen it is a flat black blade with a white, restless outline. One row
 * has no outline (docs/HARDWARE_FIDELITY_PRINCIPLE.md), so the ends are white
 * and the energy of the outline runs through the black: a faint light at rest,
 * a crackle when the blade is swung or hit. `darksaber()` in the codegen's
 * motionStyles.ts draws the same with ProffieOS functions.
 */
export class DarkSaberStyle extends FrameStyle {
  readonly id = 'darksaber';
  readonly name = 'Darksaber';
  readonly description =
    'The Mandalorian Darksaber: nearly black, with restless white ends. Light runs along it, and it crackles when you swing or hit.';

  private swing = 0;
  private sinceHit = Infinity;
  private run = 0;
  private readonly wavers = [new Drift(900), new Drift(900)] as const;
  private readonly strength = new Drift(500);
  private readonly grain = new Grain(0.153);
  private readonly sparks = new Sparkles(12, 1600);

  protected step(seconds: number, context: StyleContext): void {
    this.swing = approach(this.swing, Math.min(1, context.swingSpeed * 1.25), 2.14 * seconds);
    this.sinceHit = this.clashed ? 0 : this.sinceHit + seconds * 1000;
    this.run = (this.run + ((16 + 104 * this.swing) / 60) * seconds) % 1;
    this.wavers.forEach((w) => w.step(seconds));
    this.strength.step(seconds);
    this.grain.roll();
    this.sparks.step(seconds);
  }

  protected shade(position: number): RGB {
    const { swing } = this;
    const hit = Math.max(0, Math.min(1, 1 - (this.sinceHit - 250) / 1600));
    const awake = Math.min(1, swing + hit);
    const crackle = blend(CORE, CRACKLE, awake * this.grain.at(position) * 0.61);
    const sparked = blend(crackle, WHITE, awake * this.sparks.at(position));
    const strength = this.strength.value * 0.43;
    const lit = blend(sparked, GLOW, bump(position, -0.12 + this.run * 1.25, 0.18) * (strength + (1 - strength) * swing));
    const reach = (waver: Drift) => 0.034 + 0.05 * waver.value + 0.21 * swing;
    return blend(lit, WHITE, smoothStep(position, reach(this.wavers[0]), -0.049) + smoothStep(position, 1 - reach(this.wavers[1]), 0.049));
  }
}
