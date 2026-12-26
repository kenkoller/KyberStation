// ─── Playing an example ───
//
// An example is a design with one thing added, and what a hand does to show
// it. The small blade on its card runs the code that would go on the saber, as
// the big blade does.

import { designOfBlade, editedBlade } from '@kyberstation/codegen';
import { BladeEngine, LEDArray, type BladeConfig, type EffectType } from '@kyberstation/engine';
import { applyDesign, lightUp } from '@/lib/blade/litEngine';
import { playedConfig } from '@/lib/engineRenderMode';

export interface Move {
  /** Milliseconds from the start. */
  at: number;
  /** What happens, in the corner of the card from here on. */
  say?: string;
  /** 0 to 1. */
  swing?: number;
  /** -1 is straight down, 1 straight up. */
  angle?: number;
  /** -1 to 1, a half turn to either side. */
  twist?: number;
  /** 0 to 1. */
  battery?: number;
  /** A hit this hard, in g. */
  hit?: number;
  start?: EffectType;
  stop?: EffectType;
  /** Color change on the hilt. */
  next?: true;
  /** The blade goes out or lights up again. */
  light?: boolean;
}

export interface Show {
  moves: readonly Move[];
  /** How long it takes, from start to end. */
  ms: number;
  /** The moment that says the most, for the picture that stands still. */
  still: number;
  /** For what comes and goes: from then until here, the moment with the most to see along the blade. */
  until?: number;
  /** It changes the blade as a whole: then the moment furthest from how the blade started. */
  whole?: boolean;
}

export interface Example {
  id: string;
  name: string;
  /** One sentence or two: what you do, and what the blade does. */
  says: string;
  /** The design with the example in it. */
  on: (design: BladeConfig) => BladeConfig;
  show: Show;
}

/** A soft and a hard hit, in g. ProffieOS counts from 2 (nothing) to 16 (full). */
export const SOFT = 4;
export const HARD = 13;

/** What the examples are shown on: the look being edited, as a saber of one blade. */
export function plainDesign(config: BladeConfig): BladeConfig {
  const { phases: _p, phase: _n, phaseSwitch: _s, importedRawCode: _c, crystal: _k, litPart: _l, preonEnabled: _f, ...look } =
    designOfBlade(config, editedBlade(config));
  return look as BladeConfig;
}

/** Milliseconds from one picture to the next where nobody watches. */
const STEP = 40;
const REST: Move = { at: 0, swing: 0, angle: 0, twist: 0, battery: 1 };

export class Stage {
  readonly engine = new BladeEngine();
  ms = 0;
  say = '';
  /** How far through a sweep back and forth the swinging blade is. */
  private sweep = 0;
  private due = 0;
  private readonly config: BladeConfig;

  constructor(design: BladeConfig, private readonly show: Show) {
    this.config = playedConfig(design);
    // Moving from the start, or a blade that waits for you to hold still has waited already.
    for (const move of [REST, ...show.moves.filter((m) => m.at === 0)]) this.do(move);
    // Lit first: phases that change with each ignition would count this one.
    lightUp(this.engine, design);
    applyDesign(this.engine, design);
    // Fire and the like need a moment to fill the blade.
    for (let i = 0; i < 12; i++) this.engine.update(STEP, this.config);
    this.rewind();
    this.say = show.moves.find((m) => m.at === 0)?.say ?? '';
  }

  /** To the start, with the blade as it is. */
  rewind(): void {
    this.ms = 0;
    this.due = 0;
    this.say = '';
    this.do(REST);
  }

  get over(): boolean {
    return this.ms >= this.show.ms;
  }

  step(dt: number): void {
    this.ms += dt;
    for (let move = this.show.moves[this.due]; move && move.at <= this.ms; move = this.show.moves[this.due]) {
      this.do(move);
      this.due++;
    }
    this.engine.update(dt, this.config);
    this.sweep += this.engine.motion.swingSpeed * dt;
  }

  /** How far the saber is turned on the card, in degrees; down is more. */
  get turn(): number {
    const { swingSpeed, bladeAngle } = this.engine.motion;
    return Math.sin(this.sweep / 160) * swingSpeed * 5 - bladeAngle * 5.5;
  }

  private do(move: Move): void {
    const { engine } = this;
    if (move.say !== undefined) this.say = move.say;
    if (move.swing !== undefined) engine.motion.targetSwing = move.swing;
    if (move.angle !== undefined) engine.motion.targetAngle = move.angle;
    if (move.twist !== undefined) engine.motion.targetTwist = move.twist;
    if (move.battery !== undefined) engine.batteryLevel = move.battery;
    if (move.hit !== undefined) engine.triggerEffect('clash', { strength: move.hit });
    if (move.start) engine.triggerEffect(move.start);
    if (move.stop) engine.releaseEffect(move.stop);
    if (move.next) engine.changeColor();
    if (move.light === true) engine.ignite();
    if (move.light === false) engine.retract();
  }
}

export interface Still { leds: LEDArray; turn: number; say: string }

/** How much the light changes from the hilt to the tip. */
function uneven({ count, buffer }: LEDArray): number {
  let sum = 0;
  for (let channel = 0; channel < 3; channel++) {
    let all = 0;
    let squares = 0;
    for (let i = channel; i < buffer.length; i += 3) {
      all += buffer[i]!;
      squares += buffer[i]! ** 2;
    }
    sum += squares / count - (all / count) ** 2;
  }
  return sum;
}

/** How far the light is from what it was. */
const changed = (now: LEDArray, before: Uint8Array): number => before.reduce((sum, value, i) => sum + (now.buffer[i]! - value) ** 2, 0);

/** Works out the picture that stands still, a little at a time. */
export function* stillOf(design: BladeConfig, show: Show): Generator<undefined, Still> {
  const stage = new Stage(design, show);
  const start = stage.engine.leds.buffer.slice();
  const worth = (leds: LEDArray) => (show.whole ? changed(leds, start) : uneven(leds));
  while (stage.ms < show.still) {
    yield;
    stage.step(STEP);
  }
  const take = (): Still => {
    const leds = new LEDArray(stage.engine.leds.count);
    leds.copyFrom(stage.engine.leds);
    return { leds, turn: stage.turn, say: stage.say };
  };
  let still = take();
  let most = worth(still.leds);
  while (stage.ms < (show.until ?? 0)) {
    yield;
    stage.step(STEP);
    const now = worth(stage.engine.leds);
    if (now <= most) continue;
    most = now;
    still = take();
  }
  return still;
}
