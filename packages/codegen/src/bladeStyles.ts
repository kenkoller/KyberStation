// ─── One style per blade ───
//
// ProffieOS runs a style on every blade of a preset, each with its own number
// of LEDs. This is where a design becomes the style of one of them: the main
// blade, the other end of a staff, a side blade of a crossguard, or a crystal.

import type { BladeConfig, BuildOptions } from './ASTBuilder.js';
import { bladeStart, designOfBlade, ownLook, wholeDesign } from './bladeLooks.js';
import { crystalStyle } from './crystal.js';
import { emitCode } from './CodeEmitter.js';
import { insideStylePtr, litPartOf } from './litPart.js';
import type { EmitOptions } from './types.js';

export type BladeUse = 'main' | 'second' | 'side' | 'crystal' | 'accent' | 'pommel';

export const LONGEST_DELAY_MS = 5000;

/** How long after the main blade another one starts to light up. */
export function otherBladesDelay(config: BladeConfig, blade = 1): number {
  const { delayMs, afterMain } = bladeStart(config, blade);
  const ms = afterMain ? wholeDesign(config).ignitionMs : delayMs;
  return typeof ms === 'number' && Number.isFinite(ms) ? Math.round(Math.max(0, Math.min(LONGEST_DELAY_MS, ms))) : 0;
}

type Generate = (config: BladeConfig, options?: EmitOptions & BuildOptions) => string;

/**
 * The design as the code for one blade with `leds` LEDs. A side blade is short
 * already, so only the main blade and its twin use part of their length. A
 * crystal and other small lights take the main blade's code as it is, because
 * the same code twice takes no extra space on the board.
 *
 * `blade` tells a second blade and side blades apart, the first of them is 1.
 */
export function bladeStyle(
  generate: Generate, config: BladeConfig, use: BladeUse, leds: number, options?: EmitOptions & BuildOptions, blade = 1,
): string {
  const whole = wholeDesign(config);
  const other = use === 'second' || use === 'side';
  const own = other && Boolean(ownLook(whole, blade)?.look);
  const design: BladeConfig = own ? designOfBlade(whole, blade) : { ...whole };
  if (use === 'main' || other) design.ledCount = leds;
  if (use === 'main') return generate(design, options);
  if (use === 'crystal') {
    const crystal = crystalStyle(whole);
    if (crystal) return emitCode(crystal, options);
  }
  if (use !== 'second' && litPartOf(design) < 1) design.litPart = undefined;
  if (!other) return generate(design, options);

  // Every phase has colors of its own, so they all get the blade's.
  const color = whole.otherBlades?.color;
  if (color && !own) {
    design.baseColor = color;
    design.phases = whole.phases?.map((phase) => ({ ...phase, look: { ...phase.look, baseColor: color } }));
  }
  const code = generate(design, options);
  const delay = otherBladesDelay(whole, blade);
  return delay > 0 ? insideStylePtr(code, `IgnitionDelay<${delay},`, '>') ?? code : code;
}
