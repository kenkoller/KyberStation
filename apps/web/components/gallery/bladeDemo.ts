import { looksOf } from '@kyberstation/codegen';
import { BladeState, type BladeConfig, type BladeEngine, type EffectType } from '@kyberstation/engine';
import { COMBAT_EFFECTS, SWING_ROW } from '@/components/editor/combat-effects/effectCatalog';
import { applyDesign, lightUp } from '@/lib/blade/litEngine';
import { playTrick, strikePose, trickFor, type Trick } from '@/lib/blade/trick';
import { playedConfig } from '@/lib/engineRenderMode';
import { designCode } from '@/lib/liveCode';

/** One button: something you can do to a lit blade. */
export interface DemoAction {
  id: string;
  label: string;
  about: string;
  start: (engine: BladeEngine) => void;
  /** Only for what lasts as long as the button is held. */
  stop?: (engine: BladeEngine) => void;
  /** A short press still lasts this long, so there is something to see. */
  atLeastMs: number;
}

/** What the exported code must contain for the saber to react at all. */
const REACTS_TO: Readonly<Record<string, RegExp>> = {
  clash: /\bEFFECT_CLASH\b|ClashL?</,
  // ProffieOS plays a stab as a clash at the tip when the style has no stab of its own.
  stab: /\bEFFECT_(STAB|CLASH)\b|(Stab|Clash)L?</,
  // Light painting waits for a blast, and paints with the swing after it.
  blast: /\bEFFECT_BLAST\b|Blast(Fadeout|Fade|Wave)?L?<|\bInTheAir[FL]</,
  lockup: /\bLOCKUP_NORMAL\b|LockupL?</,
  drag: /\bLOCKUP_DRAG\b|\bLockupL?<|DragL?</,
  melt: /\bLOCKUP_MELT\b|MeltL?</,
  lightning: /\bLOCKUP_LIGHTNING_BLOCK\b|LightningBlockL?</,
  force: /\bEFFECT_FORCE\b/,
  // A swing also makes the hum louder, and AudioFlicker follows the sound.
  swing: /\bSwing(Speed|Acceleration)\w*<|\bAudioFlicker<|\bInTheAir[FL]</,
  angle: /\bBladeAngle\w*</,
  twist: /\bTwistAngle\w*</,
};

const move = (id: string, label: string, about: string, axis: 'targetSwing' | 'targetAngle' | 'targetTwist', to: number, atLeastMs: number): DemoAction => ({
  id,
  label,
  about,
  atLeastMs,
  start: ({ motion }) => { motion[axis] = to; },
  stop: ({ motion }) => { motion[axis] = 0; },
});

const EFFECTS: Array<DemoAction & { needs: string }> = COMBAT_EFFECTS.map(({ id, label, desc, sustained }) => ({
  id,
  needs: id,
  label,
  about: desc,
  atLeastMs: sustained ? 600 : 0,
  start: (engine: BladeEngine) => engine.triggerEffect(id as EffectType),
  ...(sustained && { stop: (engine: BladeEngine) => engine.releaseEffect(id as EffectType) }),
}));

const MOVES: Array<DemoAction & { needs: string }> = [
  { needs: 'swing', ...move('swing', SWING_ROW.label, SWING_ROW.desc, 'targetSwing', 1, 700) },
  { needs: 'angle', ...move('up', 'Point up', 'The tip points at the sky', 'targetAngle', 1, 1600) },
  { needs: 'angle', ...move('down', 'Point down', 'The tip points at the ground', 'targetAngle', -1, 1600) },
  { needs: 'twist', ...move('twist', 'Twist', 'You roll your wrist', 'targetTwist', 1, 1200) },
];

/** The two spells of that style; see TwoSpellsStyle in the engine. */
const SPELLS: DemoAction[] = ([[3, 'Freeze'], [4, 'Set on fire']] as const).map(([id, label]) => ({
  id: `spell-${id}`,
  label,
  about: 'A special ability, set off with the saber’s buttons',
  atLeastMs: 0,
  start: (engine) => engine.triggerUserEffect(id),
}));

/** Every button there is. */
export const ALL_ACTIONS: readonly DemoAction[] = [...EFFECTS, ...MOVES, ...SPELLS];

/** What this design does something for on one of the blades, read from the code it exports. */
export function demoActions(design: BladeConfig, otherBlades = 0): DemoAction[] {
  const codes = looksOf(design, otherBlades).map(designCode);
  // How a blade turns on can follow a move too, but that is nothing you see while it is lit.
  const lit = codes.map((code) => code.split(/\bInOutTrL</)[0]!);
  return [
    ...EFFECTS.filter(({ needs }) => codes.some((code) => REACTS_TO[needs]?.test(code))),
    ...MOVES.filter(({ needs }) => lit.some((code) => REACTS_TO[needs]?.test(code))),
  ]
    .concat((design.style === 'twoSpells' ? SPELLS : []).map((spell) => ({ needs: '', ...spell })));
}

/**
 * A lit blade and what is being done to it. It shows off by itself, the way the
 * gallery cards do, until the first button is pressed.
 */
export class BladeDemo {
  private trick: Trick | null;
  private trickMs = 0;
  private readonly config: BladeConfig;
  private readonly pressed = new Map<string, { action: DemoAction; ms: number | null; letGo: boolean }>();

  constructor(readonly engine: BladeEngine, design: BladeConfig, { showsOff = true } = {}) {
    this.config = playedConfig(design);
    applyDesign(engine, design);
    lightUp(engine, design);
    strikePose(engine, design);
    this.trick = showsOff ? trickFor(design) : null;
  }

  power(on: boolean): void {
    this.takeOver();
    if (on) this.engine.ignite(this.config);
    else {
      for (const { action, ms } of this.pressed.values()) if (ms !== null) action.stop?.(this.engine);
      this.pressed.clear();
      this.engine.retract();
    }
  }

  /** Lights the blade first if it is off; the effect waits until it is fully lit. */
  press(action: DemoAction): void {
    this.takeOver();
    this.engine.ignite(this.config);
    const now = this.pressed.get(action.id);
    if (now) now.letGo = false;
    else this.pressed.set(action.id, { action, ms: null, letGo: false });
  }

  letGo(action: DemoAction): void {
    const now = this.pressed.get(action.id);
    if (now) now.letGo = true;
  }

  /** Move on by `dt` milliseconds. */
  step(dt: number): void {
    const { engine } = this;
    if (this.trick) playTrick(engine, this.trick, (this.trickMs += dt), dt);
    if (engine.state === BladeState.ON) {
      for (const [id, press] of this.pressed) {
        const { action } = press;
        if (press.ms === null) {
          action.start(engine);
          press.ms = 0;
        } else press.ms += dt;
        if (!action.stop) this.pressed.delete(id);
        else if (press.letGo && press.ms >= action.atLeastMs) {
          action.stop(engine);
          this.pressed.delete(id);
        }
      }
    }
    engine.update(dt, this.config);
  }

  /** Something is held, or the blade is turning on or off. */
  get busy(): boolean {
    return this.pressed.size > 0 || ![BladeState.ON, BladeState.OFF].includes(this.engine.state);
  }

  private takeOver(): void {
    if (!this.trick) return;
    this.trick = null;
    const { motion } = this.engine;
    motion.targetSwing = motion.targetAngle = motion.targetTwist = 0;
    for (const { stop } of EFFECTS) stop?.(this.engine);
  }
}
