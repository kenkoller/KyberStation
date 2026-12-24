// ─── One style per blade ───
//
// ProffieOS runs a style on every blade of a preset, each with its own number
// of LEDs. This is where a design becomes the style of one of them: the main
// blade, the other end of a staff, a side blade of a crossguard, or a crystal.

import type { BladeConfig, BuildOptions, RGB } from './ASTBuilder.js';
import { crystalStyle } from './crystal.js';
import { emitCode } from './CodeEmitter.js';
import { insideStylePtr, litPartOf } from './litPart.js';
import type { EmitOptions } from './types.js';

/** Mirrors the engine's type. */
export interface OtherBlades {
  color?: RGB;
  delayMs?: number;
  afterMain?: boolean;
}

export type BladeUse = 'main' | 'second' | 'side' | 'crystal' | 'accent' | 'pommel';

export const LONGEST_DELAY_MS = 5000;

/** How long after the main blade the others start to light up. */
export function otherBladesDelay(config: { ignitionMs: number; otherBlades?: OtherBlades }): number {
  const { delayMs, afterMain } = config.otherBlades ?? {};
  const ms = afterMain ? config.ignitionMs : delayMs;
  return typeof ms === 'number' && Number.isFinite(ms) ? Math.round(Math.max(0, Math.min(LONGEST_DELAY_MS, ms))) : 0;
}

type Generate = (config: BladeConfig, options?: EmitOptions & BuildOptions) => string;

/**
 * The design as the code for one blade with `leds` LEDs. A side blade is short
 * already, so only the main blade and its twin use part of their length. A
 * crystal and other small lights take the main blade's code as it is, because
 * the same code twice takes no extra space on the board.
 */
export function bladeStyle(generate: Generate, config: BladeConfig, use: BladeUse, leds: number, options?: EmitOptions & BuildOptions): string {
  const design: BladeConfig = { ...config };
  if (use === 'main' || use === 'second' || use === 'side') design.ledCount = leds;
  if (use === 'main') return generate(design, options);
  if (use === 'crystal') {
    const own = crystalStyle(config);
    if (own) return emitCode(own, options);
  }
  if (use !== 'second' && litPartOf(config) < 1) design.litPart = undefined;
  if (use !== 'second' && use !== 'side') return generate(design, options);

  // Every phase has colors of its own, so they all get the blade's.
  const color = config.otherBlades?.color;
  if (color) {
    design.baseColor = color;
    design.phases = config.phases?.map((phase) => ({ ...phase, look: { ...phase.look, baseColor: color } }));
  }
  const code = generate(design, options);
  const delay = otherBladesDelay(config);
  return delay > 0 ? insideStylePtr(code, `IgnitionDelay<${delay},`, '>') ?? code : code;
}
