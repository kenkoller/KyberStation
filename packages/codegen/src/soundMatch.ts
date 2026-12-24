// ─── As long as the sound ───
//
// `WavLen<EFFECT_X>` is the length in ms of the sound that came with the last
// such effect. ProffieOS sets it to 0 when the font has no sound for it
// (functions/wavlen.h), and a transition of 0 ms is over at once: the blade
// would snap on. So every length keeps its set time as the fallback:
//
//   Scale<IsLessThan<WavLen<E>, Int<100>>, <share of the sound>, Int<set time>>
//
// Inside an effect layer `WavLen<>` means that layer's effect. `InOutTrL` has
// no such effect, so it needs the name. WavLen<EFFECT_X> compares with memory
// it never set (OneshotEffectDetector); in the board's machine code that is
// the blade's address, never a time, so it works there.

import type { BladeConfig } from './ASTBuilder.js';
import { FOREVER_MS, HOLD_MS } from './lightTransitions.js';
import { FULL, int, t } from './motionStyles.js';
import type { StyleNode } from './types.js';

export interface SoundMatch {
  ignition?: boolean;
  retraction?: boolean;
  blast?: boolean;
  /** Clashes and stabs. */
  clash?: boolean;
}

/** Shorter than this counts as no sound. */
export const SHORTEST_SOUND_MS = 100;

export function readSoundMatch(config: BladeConfig): SoundMatch {
  const m = config.matchSound as unknown;
  if (typeof m !== 'object' || m === null) return {};
  const on = (key: keyof SoundMatch) => (m as SoundMatch)[key] === true;
  return { ignition: on('ignition'), retraction: on('retraction'), blast: on('blast'), clash: on('clash') };
}

/** Whose sound: a named effect, or the one that set off the layer it is in. */
type SoundEffect = 'EFFECT_IGNITION' | 'EFFECT_RETRACTION' | 'this layer';

/** `ms` out of a design that takes `whole` ms, as a share of the sound. */
function shareOfSound(ms: number, whole: number, effect: SoundEffect, withoutSound = ms): StyleNode {
  const sound = effect === 'this layer' ? t('WavLen') : t('WavLen', effect);
  const share = ms === whole ? sound : t('Mult', sound, int((ms / whole) * FULL));
  return t('Scale', t('IsLessThan', sound, int(SHORTEST_SOUND_MS)), share, int(withoutSound));
}

// ─── Which arguments are times ───

export interface Timed {
  /** Positions of the times. */
  times: readonly number[];
  /** Other plain numbers, which the X version wants as functions. */
  numbers?: readonly number[];
  /** Arguments to add before switching to the X version. */
  defaults?: readonly number[];
}

const TIMED: Readonly<Record<string, Timed>> = {
  TrFade: { times: [0] }, TrSmoothFade: { times: [0] }, TrDelay: { times: [0] },
  TrWipe: { times: [0] }, TrWipeIn: { times: [0] },
  TrCenterWipe: { times: [0], numbers: [1] }, TrCenterWipeIn: { times: [0], numbers: [1] },
  TrColorCycle: { times: [0] }, TrBoing: { times: [0] }, TrBlink: { times: [0], numbers: [2] }, TrExtend: { times: [0] },
  TrWipeSparkTip: { times: [1], numbers: [2] }, TrWipeInSparkTip: { times: [1], numbers: [2] },
  TrWave: { times: [1, 3], numbers: [2, 4] }, TrSpark: { times: [2], numbers: [1, 3] },
  Trigger: { times: [1, 2, 3, 4] },
};
/** Functions that give back a time when given one. */
export const TIME_SHAPERS: Readonly<Record<string, readonly number[]>> = {
  BendTimePowX: [0], BendTimePowInvX: [0], ReverseTimeX: [0], Scale: [1, 2],
};

/** The number in `5` or `Int<5>`. */
export const plain = (n: StyleNode): number | null => {
  const inner = n.name === 'Int' ? n.args[0] : n;
  const value = inner && inner.args.length === 0 ? Number(inner.name) : NaN;
  return Number.isFinite(value) ? value : null;
};

/** Which arguments of a transition or `Trigger` are times. */
export const timedOf = (name: string): Timed | undefined => (name === 'Trigger' ? TIMED.Trigger : name.startsWith('Tr') ? TIMED[name.replace(/X$/, '')] : undefined);

/** The same transition (or layer, or color with a ramp in it) with every time in it changed. */
export function changeTimes(node: StyleNode, change: (ms: number) => StyleNode): StyleNode {
  const changed = (n: StyleNode): StyleNode => {
    const ms = plain(n);
    if (ms !== null) return ms <= 0 || ms === HOLD_MS || ms === FOREVER_MS ? int(ms) : change(ms);
    const at = TIME_SHAPERS[n.name];
    return at ? { ...n, args: n.args.map((a, i) => (at.includes(i) ? changed(a) : a)) } : n;
  };
  const visit = (n: StyleNode): StyleNode => {
    const timed = timedOf(n.name);
    if (!timed) return n.args.length === 0 ? n : { ...n, args: n.args.map(visit) };
    const name = n.name === 'Trigger' || n.name.endsWith('X') ? n.name : `${n.name}X`;
    return {
      ...n,
      name,
      args: n.args.map((a, i) => {
        if (timed.times.includes(i)) return changed(a);
        const value = timed.numbers?.includes(i) ? plain(a) : null;
        return value === null ? visit(a) : int(value);
      }),
    };
  };
  return visit(node);
}

/** Stretched so that `whole` ms become the length of the effect's sound. */
export const stretchToSound = (node: StyleNode, effect: SoundEffect, whole: number): StyleNode =>
  changeTimes(node, (ms) => shareOfSound(ms, whole, effect));

// ─── Blasts, clashes and stabs ───

/** The milliseconds in a time, however it is bent. */
export function timeOf(n: StyleNode | undefined): number {
  if (!n) return 0;
  const ms = plain(n);
  if (ms !== null) return ms;
  return Math.max(0, ...(TIME_SHAPERS[n.name] ?? []).map((i) => timeOf(n.args[i])));
}

/** How long a transition takes, for one after another and all at once. */
export function lengthOf(node: StyleNode): number {
  const inner = node.args.filter((a) => /^Tr[A-Z]/.test(a.name)).map(lengthOf);
  if (node.name === 'TrConcat') return inner.reduce((a, b) => a + b, 0);
  const own = timedOf(node.name)?.times[0];
  const mine = own === undefined ? 0 : timeOf(node.args[own]);
  return /^TrExtend/.test(node.name) ? mine + Math.max(0, ...inner) : Math.max(mine, 0, ...inner);
}

const BLAST_FADE_MS = 200;
const BLAST_WAVE_MS = 400;
const EFFECT_LAYERS = ['TransitionEffectL', 'MultiTransitionEffectL'];

/** The effect layers, with the ones the design asks for as long as their sound. */
export function matchEffectSounds(layers: StyleNode[], config: BladeConfig): StyleNode[] {
  const { blast, clash } = readSoundMatch(config);
  if (!blast && !clash) return layers;

  const wanted = (effect: string | undefined): boolean =>
    effect === 'EFFECT_BLAST' ? blast === true : clash === true && (effect === 'EFFECT_CLASH' || effect === 'EFFECT_STAB');
  const visit = (layer: StyleNode): StyleNode => {
    // ProffieOS's BlastL takes fixed numbers only. A wave is the same picture.
    if (blast && layer.name === 'BlastL' && layer.args.length === 1) {
      return {
        ...t('MultiTransitionEffectL',
          t('TrWaveX', layer.args[0]!,
            shareOfSound(BLAST_FADE_MS, BLAST_FADE_MS, 'this layer'), int(100),
            t('Sum', ...[0, 1].map(() => shareOfSound(BLAST_WAVE_MS / 2, BLAST_WAVE_MS / 2, 'this layer'))),
            t('EffectPosition')),
          'EFFECT_BLAST'),
        type: 'template',
        editRole: 'blastColor',
      };
    }
    if (EFFECT_LAYERS.includes(layer.name)) {
      const whole = layer.args[0] ? lengthOf(layer.args[0]) : 0;
      if (!wanted(layer.args[1]?.name) || whole <= 0) return layer;
      return { ...layer, args: [stretchToSound(layer.args[0]!, 'this layer', whole), ...layer.args.slice(1)] };
    }
    return layer.name === 'AlphaL' && layer.args[0] ? { ...layer, args: [visit(layer.args[0]), ...layer.args.slice(1)] } : layer;
  };

  return layers.flatMap((layer) => {
    if (!clash || layer.name !== 'SimpleClashL' || !layer.args[0] || layer.args[2]) return [visit(layer)];
    // The flash stays short and bright; under it the color fades with the sound.
    const fading: StyleNode = {
      ...t('TransitionEffectL',
        t('TrConcat', 'TrInstant', layer.args[0], t('TrFadeX', shareOfSound(1000, 1000, 'this layer', 1))),
        'EFFECT_CLASH'),
      editRole: layer.args[0].name === 'White' ? null : 'clashColor',
    };
    return [fading, layer];
  });
}
