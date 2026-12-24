import { MAX_PHASES, goToPhase, lookOf, phasesOf, type PhaseTrigger } from '@kyberstation/codegen';
import type { BladeConfig, Phase, RGB } from '@kyberstation/engine';
import { DEFAULT_CONFIG } from '@/stores/bladeStore';
import { newId } from './composition';
import type { PropFileId } from './propFiles';
import { contrastingColor } from './simple/design';

const phaseName = (phase: Phase, index: number) => phase.name?.trim() || `Phase ${index + 1}`;

/** The phases as the app shows them; none when the design has a single look. */
export function phaseTabs(config: BladeConfig): Array<{ id: string; name: string; color: RGB; current: boolean }> {
  const { phases, current } = phasesOf(config);
  if (phases.length < 2) return [];
  return phases.map((p, i) => ({
    id: p.id,
    name: phaseName(p, i),
    color: i === current ? config.baseColor : ((p.look.baseColor as RGB | undefined) ?? config.baseColor),
    current: i === current,
  }));
}

/** Adds a look after the last one and opens it. */
export function addPhase(config: BladeConfig, look?: Partial<BladeConfig>, name?: string): BladeConfig {
  const { phases, current } = phasesOf(config);
  const all: Phase[] = phases.length > 0 ? phases : [{ id: newId(), look: lookOf(config) }];
  if (all.length >= MAX_PHASES) return config;
  // Another color, or the new phase would look like nothing happened.
  const change = look ?? { baseColor: contrastingColor(config.baseColor) };
  const added: Phase = { id: newId(), ...(name ? { name } : {}), look: lookOf({ ...config, ...change }) };
  return goToPhase({ ...config, phases: [...all, added], phase: Math.max(0, current) }, all.length);
}

/** With one look left it is an ordinary design again. */
export function removePhase(config: BladeConfig, index: number): BladeConfig {
  const { phases, current } = phasesOf(config);
  const kept = index === current ? goToPhase(config, index > 0 ? index - 1 : 1) : config;
  const left = (kept.phases ?? []).filter((_, i) => i !== index);
  const next: BladeConfig = { ...kept, phases: left, phase: kept.phase! > index ? kept.phase! - 1 : kept.phase };
  if (phases.length > 2) return next;
  delete next.phases;
  delete next.phase;
  delete next.phaseSwitch;
  return next;
}

export function movePhase(config: BladeConfig, index: number, by: number): BladeConfig {
  const { phases, current } = phasesOf(config);
  const to = index + by;
  if (!phases[index] || !phases[to]) return config;
  const next = [...phases];
  [next[index], next[to]] = [next[to]!, next[index]!];
  return { ...config, phases: next, phase: current === index ? to : current === to ? index : current };
}

export const renamePhase = (config: BladeConfig, index: number, name: string): BladeConfig => ({
  ...config,
  phases: phasesOf(config).phases.map((p, i) => (i === index ? { ...p, name } : p)),
});

// ─── Sets to start from ───

const rgb = (r: number, g: number, b: number): RGB => ({ r, g, b });

export const PHASE_SETS: ReadonlyArray<{ name: string; by: PhaseTrigger; amount?: number; looks: Array<Partial<BladeConfig> & { name: string }> }> = [
  { name: 'Light and dark', by: 'menu', looks: [
    { name: 'Light', style: 'stable', baseColor: rgb(0, 110, 255) },
    { name: 'Dark', style: 'unstable', baseColor: rgb(255, 0, 0) },
  ] },
  { name: 'Anger rises', by: 'clashes', amount: 4, looks: [
    { name: 'Calm', style: 'pulse', baseColor: rgb(0, 160, 255) },
    { name: 'Angry', style: 'unstable', baseColor: rgb(255, 90, 0) },
    { name: 'Furious', style: 'fire', baseColor: rgb(255, 0, 0) },
  ] },
  { name: 'Four elements', by: 'force', looks: [
    { name: 'Fire', style: 'fire', baseColor: rgb(255, 50, 0) },
    { name: 'Water', style: 'tidal', baseColor: rgb(0, 80, 255) },
    { name: 'Earth', style: 'ember', baseColor: rgb(90, 220, 0) },
    { name: 'Air', style: 'aurora', baseColor: rgb(170, 230, 255) },
  ] },
  { name: 'A new blade every time', by: 'ignite', looks: [
    { name: 'Blue', style: 'stable', baseColor: rgb(0, 60, 255) },
    { name: 'Green', style: 'stable', baseColor: rgb(0, 255, 20) },
    { name: 'Purple', style: 'stable', baseColor: rgb(150, 0, 255) },
    { name: 'Gold', style: 'stable', baseColor: rgb(255, 150, 0) },
  ] },
];

/** One of the sets instead of the look of this design. Its ignition, blade and buttons stay. */
export function withPhaseSet(config: BladeConfig, set: (typeof PHASE_SETS)[number]): BladeConfig {
  const phases = set.looks.map(({ name, ...look }): Phase => ({ id: newId(), name, look: lookOf({ ...DEFAULT_CONFIG, ...look }) }));
  // Opening the first from a design that holds none of them leaves the old look behind.
  const [first, ...rest] = phases;
  const opened = goToPhase({ ...config, phases: [{ id: 'old', look: {} }, first!, ...rest], phase: 0 }, 1);
  return { ...opened, phases, phase: 0, phaseSwitch: { by: set.by, amount: set.amount } };
}

// ─── On the hilt ───

/** With two buttons, as KyberStation exports; from each prop's header in ProffieOS 7.12. */
const COLOR_CHANGE: Record<PropFileId, string> = {
  fett263: 'Hold the second button and click the ignite button, with the blade level or down.',
  sa22c: 'Hold the ignite button and click the second button.',
  bc: 'Hold the ignite button and twist the hilt, with the blade pointing down.',
  shtok: 'Hold the second button, click the ignite button, then let go.',
  caiwyn: 'Click the second button three times and hold it for a second.',
  default: 'Hold the second button and click the ignite button.',
};

/** What to do on the saber to see the next phase, or null when it switches by itself. */
export function howToSwitch(by: PhaseTrigger, prop: PropFileId | undefined): string | null {
  if (by === 'ability') return 'Hold the ignite button and turn the hilt: right for the next phase, left for the one before.';
  if (by !== 'menu') return null;
  return prop ? COLOR_CHANGE[prop] : 'Use color change, as described for the prop file of your saber.';
}
