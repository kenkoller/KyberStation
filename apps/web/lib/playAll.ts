import { waitsInTheDark } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';
import { demoActions } from '@/components/gallery/bladeDemo';
import { waitsForBlast } from '@/lib/air/photo';
import { useBladeStore } from '@/stores/bladeStore';

/** What a layout can do to its blade, sounds included. */
export interface BladeControls {
  toggle: () => void;
  trigger: (effect: string) => void;
  release: (effect: string) => void;
}

/** One thing to watch. */
export interface PlayStep {
  label: string;
  /** What happens, and after how many milliseconds. */
  events: ReadonlyArray<readonly [at: number, run: (blade: BladeControls) => void]>;
  /** Puts back whatever is still held when it is over, or when someone stops early. */
  end?: (blade: BladeControls) => void;
  ms: number;
  /** Turns the blade on or off, which takes as long as the design wants. */
  turns?: 'on' | 'off';
}

const REST = { swing: 0, angle: 50, twist: 50 };
const move = (motion: Partial<typeof REST>) => () => useBladeStore.getState().setMotionSim(motion);

const MOVES: Readonly<Record<string, Omit<PlayStep, 'label'>>> = {
  // Three swings: some blades need more than one.
  swing: {
    events: [0, 950, 1900].flatMap((at) => [[at, move({ swing: 100 })], [at + 550, move({ swing: 0 })]] as const),
    end: move(REST),
    ms: 3100,
  },
  up: { events: [[0, move({ angle: 100 })], [1700, move(REST)]], end: move(REST), ms: 2400 },
  down: { events: [[0, move({ angle: 0 })], [1700, move(REST)]], end: move(REST), ms: 2400 },
  twist: { events: [[0, move({ twist: 100 })], [1300, move(REST)]], end: move(REST), ms: 2000 },
};

/** Light painting: get into place, press blast, swing. */
const PAINT: PlayStep = {
  label: 'Blast, then swing',
  events: [[0, (blade) => blade.trigger('blast')], [600, move({ swing: 100 })], [1700, move({ swing: 0 })]],
  end: move(REST),
  ms: 2300,
};

/** Milliseconds a lockup and its kind are held. */
const HOLD = 1700;

/**
 * Everything this design does, in the order you would try it. A blade that is
 * on goes out and comes back first; one that is off is off again at the end.
 */
export function playAllSteps(config: BladeConfig, isOn: boolean): PlayStep[] {
  const turn = (to: 'on' | 'off'): PlayStep => ({
    label: to === 'on' ? 'Ignition' : 'Retraction', turns: to, events: [[0, (blade) => blade.toggle()]], ms: to === 'on' ? 900 : 500,
  });
  const paints = waitsForBlast(config);
  // A light painting shows nothing for a blast alone.
  const actions = demoActions(config).filter((a) => !(a.id === 'blast' && waitsInTheDark(config)));
  const steps = [...actions.filter((a) => MOVES[a.id]), ...actions.filter((a) => !MOVES[a.id])].map((action): PlayStep => {
    const { id, label } = action;
    if (id === 'swing' && paints) return PAINT;
    if (MOVES[id]) return { label, ...MOVES[id] };
    if (id.startsWith('spell-')) {
      return { label, events: [[0, () => useBladeStore.getState().castAbility(id === 'spell-3' ? 3 : 4)]], ms: 2500 };
    }
    if (action.stop) {
      let held = false;
      const letGo = (blade: BladeControls) => {
        if (held) blade.release(id);
        held = false;
      };
      return { label, events: [[0, (blade) => { held = true; blade.trigger(id); }], [HOLD, letGo]], end: letGo, ms: HOLD + 900 };
    }
    // Shots come in bursts, and hit a different spot each time.
    const times = id === 'blast' ? [0, 350, 700] : [0];
    return { label, events: times.map((at) => [at, (blade) => blade.trigger(id)] as const), ms: times.at(-1)! + 1500 };
  });
  return isOn ? [turn('off'), turn('on'), ...steps] : [turn('on'), ...steps, turn('off')];
}

/** Plays the steps one after another. Move it on with `step`. */
export class PlayAll {
  private at = 0;
  private ms = 0;
  private done = 0;
  private readonly started: { style: unknown; name: unknown };
  private readonly motion: typeof REST;

  constructor(
    private readonly steps: readonly PlayStep[],
    private readonly blade: BladeControls,
    /** The blade is fully on, or fully off. */
    private readonly settled: () => boolean,
  ) {
    const { config: { style, name }, motionSim: { swing, angle, twist } } = useBladeStore.getState();
    this.started = { style, name };
    this.motion = { swing, angle, twist };
  }

  /** What is playing, or null when it is over. */
  get now(): { label: string; index: number; of: number } | null {
    const step = this.steps[this.at];
    return step ? { label: step.label, index: this.at + 1, of: this.steps.length } : null;
  }

  step(dt: number): void {
    const step = this.steps[this.at];
    if (!step) return;
    if (this.interrupted(step)) return this.stop();
    while (this.done < step.events.length && step.events[this.done]![0] <= this.ms) step.events[this.done++]![1](this.blade);
    // Time on the clock counts from when the blade is all the way on or off.
    if (!step.turns || this.settled()) this.ms += dt;
    if (this.done < step.events.length || this.ms < step.ms) return;
    step.end?.(this.blade);
    this.at++;
    this.ms = this.done = 0;
    if (!this.now) move(this.motion)();
  }

  stop(): void {
    if (!this.now) return;
    this.steps[this.at]!.end?.(this.blade);
    this.at = this.steps.length;
    move(this.motion)();
  }

  /** Someone turned the blade on or off, or opened another one. */
  private interrupted(step: PlayStep): boolean {
    const { isOn, config } = useBladeStore.getState();
    if (config.style !== this.started.style || config.name !== this.started.name) return true;
    const turning = step.turns && this.done === 0;
    const last = this.steps[this.at - 1]?.turns;
    if (turning) return last !== undefined && isOn !== (last === 'on');
    return isOn !== (step.turns !== 'off');
  }
}
