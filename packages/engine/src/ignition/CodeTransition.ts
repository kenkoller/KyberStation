import { alphaOf, CLEAR, EffectManager, evaluateTemplateString, PROFFIE_MAX } from '@kyberstation/template-eval';
import type { BladeState, Transition } from '@kyberstation/template-eval';
import type { IgnitionContext } from '../types.js';
import { BaseIgnition } from './BaseIgnition.js';

const LEDS = 144;
/** What `transitionCode.ts` is written for. */
const LENGTH_MS = 1000;
const STEP_MS = 20;
const BLACK = { r: 0, g: 0, b: 0 };

const toProffie = (x: number) => Math.round(((x + 1) / 2) * PROFFIE_MAX);

/**
 * An ignition or retraction that exists only as ProffieOS code, as a mask of
 * brightness. The editor's main preview runs the code itself, colors and all;
 * this is for the places that draw a blade without it.
 */
export class CodeTransition extends BaseIgnition {
  readonly name: string;
  private run: { transition: Transition; effects: EffectManager; at: number } | null = null;
  private masks = new Float32Array(LEDS);

  constructor(readonly id: string, private readonly code: string, private readonly retracts: boolean) {
    super();
    this.name = id;
  }

  getMask(position: number, progress: number, context?: IgnitionContext): number {
    const done = this.retracts ? 1 - progress : progress;
    if (done <= 0 || done >= 1) return (done >= 1) === this.retracts ? 0 : 1;
    const at = done * LENGTH_MS;
    if (!this.run || at !== this.run.at) this.play(at, context);
    return this.masks[Math.max(0, Math.min(LEDS - 1, Math.round(position * (LEDS - 1))))]!;
  }

  /** Plays on to `at`, or from the start when that has already gone by. */
  private play(at: number, context?: IgnitionContext): void {
    let from = this.run?.at ?? Infinity;
    if (at < from) {
      const transition = evaluateTemplateString(this.code) as Transition;
      const effects = new EffectManager();
      effects.triggerEffectAt(this.retracts ? 'EFFECT_RETRACTION' : 'EFFECT_IGNITION', 0, 0);
      transition.begin();
      this.run = { transition, effects, at: 0 };
      this.frame(0, context);
      from = 0;
    }
    for (let time = from + STEP_MS; time < at; time += STEP_MS) this.frame(time, context);
    this.frame(at, context);
    this.run!.at = at;

    const [a, b] = this.retracts ? [CLEAR, BLACK] : [BLACK, CLEAR];
    for (let led = 0; led < LEDS; led++) {
      const layer = this.run!.transition.blend(a, b, led);
      this.masks[led] = Math.min(1, Math.max(1 - alphaOf(layer), Math.max(layer.r, layer.g, layer.b) / 255));
    }
  }

  private frame(timeMs: number, context?: IgnitionContext): void {
    const state: BladeState = {
      isOn: !this.retracts,
      numLeds: LEDS,
      timeMs,
      deltaMsF: STEP_MS,
      swingSpeed: Math.round((context?.swingSpeed ?? 0) * PROFFIE_MAX),
      bladeAngle: toProffie(context?.bladeAngle ?? 0),
      twistAngle: toProffie(context?.twistAngle ?? 0),
      soundLevel: 0,
      batteryLevel: PROFFIE_MAX,
      variation: 0,
    };
    this.run!.transition.run(state, this.run!.effects);
  }
}
