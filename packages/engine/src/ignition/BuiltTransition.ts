import type { IgnitionContext, IgnitionStep } from '../types.js';
import { BaseIgnition } from './BaseIgnition.js';

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const number = (x: unknown, whenUnset: number) => (typeof x === 'number' && Number.isFinite(x) ? x : whenUnset);

/** How far a step has got, 0-1, at its own pace. */
function amountAt(step: IgnitionStep, now: number): number {
  const start = number(step.start, 0) / 100;
  const x = clamp((now - start) / Math.max(0.001, number(step.length, 100) / 100));
  if (step.kind === 'slide') return x;
  return step.pace === 'faster' ? x ** 2.2 : step.pace === 'slower' ? 1 - (1 - x) ** 2.2 : x;
}

/** Whether a wipe that is `x` of the way has reached `position`. */
function reached(from: IgnitionStep['from'], position: number, x: number): boolean {
  if (x <= 0) return false;
  switch (from) {
    case 'tip': return 1 - position <= x;
    case 'center': return Math.abs(position - 0.5) <= x / 2;
    case 'ends': return 0.5 - Math.abs(position - 0.5) <= x / 2;
    default: return position <= x;
  }
}

/**
 * Your own steps, as a mask: wipes, fades and slides only. The editor's main
 * preview runs the exported code, with the flashes and sparks; this is for the
 * places that draw a blade without it.
 */
export class BuiltTransition extends BaseIgnition {
  readonly id = 'built';
  readonly name = 'Your own';

  constructor(private readonly retracts: boolean) {
    super();
  }

  getMask(position: number, progress: number, context?: IgnitionContext): number {
    const now = this.retracts ? 1 - progress : progress;
    if (now <= 0 || now >= 1) return (now >= 1) === this.retracts ? 0 : 1;
    const own = this.retracts ? context?.config?.retractionSteps : context?.config?.ignitionSteps;
    const steps = (Array.isArray(own) ? own : []).filter((s) => typeof s === 'object' && s !== null);
    // No steps at all exports the standard wipe.
    if (steps.length === 0) return position <= progress ? 1 : 0;

    const slides = steps.filter((s) => s.kind === 'slide').sort((a, b) => number(a.start, 0) - number(b.start, 0));
    /** How much of the change (dark to lit, or lit to dark) has happened here. */
    let changed = 0;
    const lastOfAll = Math.max(...steps
      .filter((s) => ['slide', 'wipe', 'fade'].includes(s.kind))
      .map((s) => number(s.start, 0) + number(s.length, 100))) / 100;
    if (slides.length > 0 && now < lastOfAll) {
      let end = this.retracts ? 1 : 0;
      let from = end;
      for (const s of slides) {
        const to = clamp(number(s.to, 100) / 100);
        end += (to - from) * amountAt(s, now);
        from = to;
      }
      changed = (position <= end) === this.retracts ? 0 : 1;
    } else if (slides.length > 0) {
      changed = 1;
    }
    for (const s of steps) {
      if (s.kind === 'wipe' && reached(s.from, position, amountAt(s, now))) changed = 1;
      if (s.kind === 'fade') changed += (1 - changed) * amountAt(s, now);
    }
    return this.retracts ? 1 - changed : changed;
  }
}
