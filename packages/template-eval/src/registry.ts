// ─── Template registry ───
// Every name a style may use, and how to build it. The parser produces a
// tree of names; `evaluate.ts` looks each one up here.

import type { EffectType, LockupType, StyleTemplate } from './types.js';
import { AIR } from './templates/air.js';
import { COLORS, namedColor } from './templates/colors.js';
import { FUNCTIONS } from './templates/functions.js';
import { OTHER_COLORS, PROFFIEOS_COLORS } from './templates/namedColors.js';
import { STYLES } from './templates/styles.js';
import { EffectTypeTagTemplate, FireConfigTemplate, LockupTypeTagTemplate } from './templates/tags.js';
import { TRANSITIONS } from './templates/transitions.js';

export type TemplateBuilder = (args: StyleTemplate[]) => StyleTemplate;

const EFFECTS: EffectType[] = [
  'EFFECT_CLASH', 'EFFECT_BLAST', 'EFFECT_LOCKUP_BEGIN', 'EFFECT_LOCKUP_END', 'EFFECT_DRAG_BEGIN',
  'EFFECT_DRAG_END', 'EFFECT_STAB', 'EFFECT_FORCE', 'EFFECT_PREON', 'EFFECT_IGNITION',
  'EFFECT_RETRACTION', 'EFFECT_POSTOFF', 'EFFECT_NEWFONT', 'EFFECT_BOOT', 'EFFECT_MELT',
  'EFFECT_USER1', 'EFFECT_USER2', 'EFFECT_USER3', 'EFFECT_USER4', 'EFFECT_USER5', 'EFFECT_USER6',
  'EFFECT_CHANGE',
];

const LOCKUPS: LockupType[] = [
  'LOCKUP_NORMAL', 'LOCKUP_DRAG', 'LOCKUP_LIGHTNING_BLOCK', 'LOCKUP_MELT', 'LOCKUP_ARMED',
  'LOCKUP_AUTOFIRE', 'LOCKUP_NONE',
];

const REGISTRY = new Map<string, TemplateBuilder>([
  ...Object.entries({ ...PROFFIEOS_COLORS, ...OTHER_COLORS })
    .map(([name, rgb]): [string, TemplateBuilder] => [name, namedColor(rgb)]),
  ...Object.entries(COLORS),
  ...Object.entries(FUNCTIONS),
  ...Object.entries(TRANSITIONS),
  ...Object.entries(STYLES),
  ...Object.entries(AIR),
  ...EFFECTS.map((type): [string, TemplateBuilder] => [type, () => new EffectTypeTagTemplate(type)]),
  ...LOCKUPS.flatMap((type): [string, TemplateBuilder][] => {
    const build = () => new LockupTypeTagTemplate(type);
    return [[`SaberBase::${type}`, build], [type, build]];
  }),
  ['FireConfig', (args) => new FireConfigTemplate(args)],
]);

/** How to build a template, or undefined for an unknown name. */
export function getTemplate(name: string): TemplateBuilder | undefined {
  return REGISTRY.get(name);
}

export function isRegistered(name: string): boolean {
  return REGISTRY.has(name);
}

export function registrySize(): number {
  return REGISTRY.size;
}

export function registeredNames(): string[] {
  return Array.from(REGISTRY.keys()).sort();
}
