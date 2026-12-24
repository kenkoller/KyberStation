// ─── Phases: several complete looks in one preset ───
//
// The design itself always holds the phase being edited, so every control in
// the app works on it. `config.phases` lists all of them in order, and
// `config.phase` says which one the design holds; that entry's own `look` is
// out of date until the user switches. Ignition, retraction and the blade
// itself are shared by all phases.
//
// On the saber the looks become one ColorSelect. Its number comes from the
// color change every prop has, from a special ability, or from an event.

import type { BladeConfig } from './ASTBuilder.js';
import { emitCode } from './CodeEmitter.js';
import { REACTION_TRIGGERS, amountOf, eventPulse, type ReactionTrigger } from './composition.js';
import { int, t } from './motionStyles.js';
import type { StyleNode } from './types.js';

export interface Phase {
  id: string;
  name?: string;
  /** What `lookOf` takes from a design. */
  look: Record<string, unknown>;
}

export type PhaseTrigger = 'menu' | 'ability' | ReactionTrigger;

export interface PhaseSwitch {
  by: PhaseTrigger;
  amount?: number;
  fadeMs?: number;
}

export interface PhaseTriggerInfo {
  id: PhaseTrigger;
  label: string;
  amount?: { label: string; min: number; max: number; default: number; unit: string };
}

export const PHASE_TRIGGERS: readonly PhaseTriggerInfo[] = [
  { id: 'menu', label: 'you use color change on the hilt' },
  { id: 'ability', label: 'you hold a button and twist (Fett263)' },
  ...REACTION_TRIGGERS.filter((x) => x.kind === 'event').map(({ id, label, amount }) => ({ id, label, ...(amount ? { amount } : {}) })),
];

export const MAX_PHASES = 6;
export const PHASE_FADE_MS = 400;

/** Belongs to the whole preset, not to one phase. */
const SHARED = /^(name|hiltId|phase|phases|phaseSwitch|propFileId|gestureDefines|ledCount|customLedCount|stripType|bladeType|importedRawCode|importedAt|importedSource|altPhaseColors|matchSound|litPart|crystal|otherBlades|detectedEffectIds|dualModeIgnition|stutter\w+|glitch\w+|sparkSize|sparkTrail|wipeSoftness|shatter\w+|(ignition|retraction|preon)\w*)$/;

const pick = (config: object, shared: boolean): Record<string, unknown> =>
  Object.fromEntries(Object.entries(config).filter(([key, value]) => SHARED.test(key) === shared && value !== undefined));

/** The part of a design that a phase has for itself. */
export const lookOf = (config: BladeConfig): Record<string, unknown> => pick(config, false);

const isPhase = (x: unknown): x is Phase =>
  typeof x === 'object' && x !== null && typeof (x as Phase).look === 'object' && (x as Phase).look !== null;

/** The phases of a design, without broken entries, and the one it holds. */
export function phasesOf(config: BladeConfig): { phases: Phase[]; current: number } {
  const all = Array.isArray(config.phases) ? config.phases.filter(isPhase).slice(0, MAX_PHASES) : [];
  const at = Number.isInteger(config.phase) ? config.phase! : 0;
  return { phases: all, current: Math.max(0, Math.min(all.length - 1, at)) };
}

/** The design as it is in another phase. The phase it holds now is stored. */
export function goToPhase(config: BladeConfig, index: number): BladeConfig {
  const { phases, current } = phasesOf(config);
  const next = phases[index];
  if (!next || index === current) return config;
  const stored = phases.map((p, i) => (i === current ? { ...p, look: lookOf(config) } : p));
  return { ...required(config), ...pick(next.look, false), ...pick(config, true), phases: stored, phase: index } as BladeConfig;
}

/** What no design can do without, for a look that came damaged. */
const required = ({ baseColor, clashColor, lockupColor, blastColor, style, shimmer }: BladeConfig) =>
  ({ baseColor, clashColor, lockupColor, blastColor, style, shimmer });

/** Every phase as a design of its own, or null when there is only one look. */
export function phaseDesigns(config: BladeConfig): BladeConfig[] | null {
  const { phases } = phasesOf(config);
  if (phases.length < 2) return null;
  return phases.map((_, i) => ({ ...goToPhase(config, i), phases: undefined }));
}

const triggerOf = (config: BladeConfig): PhaseTriggerInfo =>
  PHASE_TRIGGERS.find((x) => x.id === config.phaseSwitch?.by) ?? PHASE_TRIGGERS[0]!;

/** What switches the phases, or null without any. */
export const phaseTrigger = (config: BladeConfig): PhaseTrigger | null =>
  phasesOf(config).phases.length > 1 ? triggerOf(config).id : null;

/** The number of the phase to show. ColorSelect starts over after the last. */
function selector(config: BladeConfig, count: number, preview: boolean): StyleNode {
  const trigger = triggerOf(config);
  const steps = (pulse: StyleNode, by: number) => t('IncrementModuloF', pulse, int(count), int(by));
  switch (trigger.id) {
    case 'menu':
      return t('Variation');
    case 'ability': // one ability goes on, the other goes back
      return t('Sum', steps(t('EffectPulseF', 'EFFECT_USER1'), 1), steps(t('EffectPulseF', 'EFFECT_USER2'), count - 1));
    default: {
      const next = steps(eventPulse(trigger.id, amountOf(trigger, config.phaseSwitch?.amount)), 1);
      // The first ignition already counts, and has to show the first phase.
      return trigger.id === 'ignite' && !preview ? t('Sum', next, int(count - 1)) : next;
    }
  }
}

/**
 * The layers of a blade with phases: `ColorSelect<…>`, then the layers that all
 * phases end with. A preview starts with the phase the design holds.
 */
export function phaseLayers(config: BladeConfig, layersOf: (config: BladeConfig) => StyleNode[], preview: boolean): StyleNode[] | null {
  const designs = phaseDesigns(config);
  if (!designs) return null;
  const { current } = phasesOf(config);
  const ordered = preview ? [...designs.slice(current), ...designs.slice(0, current)] : designs;
  const stacks = ordered.map(layersOf);

  // Shared effects sit on top once: less space, and a flash survives a switch.
  const common: StyleNode[] = [];
  const same = (nodes: StyleNode[]) => new Set(nodes.map((n) => emitCode(n, { minified: true }))).size === 1;
  while (stacks.every((s) => s.length > 1) && same(stacks.map((s) => s[s.length - 1]!))) {
    common.unshift(stacks[0]!.at(-1)!);
    stacks.forEach((s) => s.pop());
  }

  const fade = Number(config.phaseSwitch?.fadeMs ?? PHASE_FADE_MS);
  const looks = stacks.map((s) => (s.length === 1 ? s[0]! : t('Layers', ...s)));
  return [
    t('ColorSelect', selector(config, looks.length, preview),
      fade > 0 ? t('TrFade', Math.min(5000, Math.round(fade))) : 'TrInstant', ...looks),
    ...common,
  ];
}
