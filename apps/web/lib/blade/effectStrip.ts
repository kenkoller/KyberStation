// The strips of the effect comparison: one effect each, played by the code the
// saber runs, with the look that is chosen for it.

import { BladeEngine, type BladeConfig, type BladeTopology, type EffectType } from '@kyberstation/engine';
import { chosenLook, lookSettings, type LookEffect } from '@kyberstation/codegen';
import { lookTryout, type LookMove, type LookTryout } from '@/lib/effectLooks';
import { applyEngineRenderPlan, type EngineRenderPlan } from '@/lib/engineRenderMode';

export interface StripDesign {
  config: BladeConfig;
  topology: BladeTopology;
  /** Made once and shared by every strip: it holds the generated code. */
  plan: EngineRenderPlan;
}

/** Rest between two rounds, so the end of an effect can be seen. */
const REST_MS = 1200;
/** What a plain effect needs to fade. */
const FADE_MS = 480;
const LONGEST_MS = 8000;

/** How long an effect goes on by itself after its last hit or its release. */
function fadeOf(config: BladeConfig, effect: LookEffect): number {
  const look = chosenLook(config, effect);
  const values = look ? lookSettings(look, config.effectLookSettings?.[effect]) : {};
  // The time to build up is part of the hold, and patience is time between hits.
  const own = (look?.sliders ?? [])
    .filter(({ id, unit }) => (unit === 'ms' || unit === 's') && id !== 'build' && id !== 'patience')
    .reduce((sum, { id, unit }) => sum + values[id]! * (unit === 's' ? 1000 : 1), 0);
  const reactions = (config.reactions ?? []).map((r) => r.holdMs + r.fadeMs);
  return Math.min(LONGEST_MS, FADE_MS + Math.max(own, ...reactions));
}

/** Moves are set in the numbers of the motion sliders. */
function move(engine: BladeEngine, { swing, angle, twist }: LookMove, atOnce: boolean): void {
  const { motion } = engine;
  if (swing !== undefined) motion.targetSwing = swing / 100;
  if (angle !== undefined) motion.targetAngle = (angle - 50) / 50;
  if (twist !== undefined) motion.targetTwist = (twist - 50) / 50;
  if (atOnce) {
    motion.swingSpeed = motion.targetSwing;
    motion.bladeAngle = motion.targetAngle;
    motion.twistAngle = motion.targetTwist;
  }
}

/** A lit blade that shows one effect over and over. */
export class EffectStrip {
  private engine: BladeEngine;
  private script: LookTryout;
  private clock = 0;
  /** Length of one round, without the rest after it. */
  readonly length: number;

  constructor(private design: StripDesign, readonly effect: LookEffect, private readonly still = false) {
    this.engine = new BladeEngine(design.topology);
    applyEngineRenderPlan(this.engine, design.plan);
    this.script = lookTryout(design.config, effect);
    this.length = this.script.ms + fadeOf(design.config, effect);
    this.light();
  }

  get pixels(): Uint8Array {
    return this.engine.bladeLeds(0).buffer;
  }

  /** Lights the blade. Nobody sees it, so one long step does. */
  private light(): void {
    const { config } = this.design;
    this.engine.ignite();
    for (const ms of [16, (config.ignitionMs ?? 320) + 500, 16, 16]) this.engine.update(ms, config);
  }

  advance(ms: number): void {
    const { hits, releaseAt, moves } = this.script;
    const before = this.clock;
    const now = before + ms;
    const due = (at: number) => at >= before && at < now;
    if (this.effect !== 'swing') {
      const type: EffectType = this.effect;
      for (const at of hits) if (due(at)) this.engine.triggerEffect(type, { position: 0.5 });
      if (releaseAt !== undefined && due(releaseAt)) this.engine.releaseEffect(type);
    }
    for (const step of moves) if (due(step.at)) move(this.engine, step.move, this.still);
    if (moves.length > 0 && due(this.script.ms)) move(this.engine, { swing: 0, angle: 50, twist: 50 }, this.still);
    this.engine.update(ms, this.design.config);
    this.clock = now >= this.length + REST_MS ? 0 : now;
  }
}

function difference(a: Uint8Array, b: Uint8Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i]! - b[i]!);
  return sum;
}

/** The moment an effect changes the blade the most. */
export function stillOf(design: StripDesign, effect: LookEffect): Uint8Array {
  const strip = new EffectStrip(design, effect, true);
  const rest = Uint8Array.from(strip.pixels);
  let best = rest;
  let most = -1;
  // Longer and longer steps: a plain hit is over after a few frames, a look can take seconds.
  for (let at = 0; at < strip.length; ) {
    const step = Math.max(16, at / 10);
    strip.advance(step);
    at += step;
    const change = difference(strip.pixels, rest);
    if (change > most) {
      most = change;
      best = Uint8Array.from(strip.pixels);
    }
  }
  return best;
}
