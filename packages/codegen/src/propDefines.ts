// ─── Prop defines a style can't work without ───
//
// Two Spells, and phases you switch by twisting, answer to the Fett263 prop's
// special abilities, which only exist when the config defines
// FETT263_SPECIAL_ABILITIES. The prop refuses to build it together with the
// defines below, so those give way.
//
// Phases switched from the hilt use COLOR_CHANGE_DIRECT, which every prop
// knows: one press goes to the next look, without a menu.

import type { BladeConfig } from './ASTBuilder.js';
import { looksOf } from './bladeLooks.js';
import { phaseDesigns, phaseTrigger } from './phases.js';
import type { PresetEntry } from './types.js';

const SPECIAL_ABILITIES = 'FETT263_SPECIAL_ABILITIES';

const COLOR_CHANGE_DIRECT = 'COLOR_CHANGE_DIRECT';
const onlyFett263 = (define: string) => define.startsWith('FETT263_');

const CONFLICTS: Readonly<Record<string, readonly string[]>> = {
  [SPECIAL_ABILITIES]: ['FETT263_MULTI_PHASE', 'FETT263_SAVE_CHOREOGRAPHY'],
};

const nameOf = (define: string) => define.trim().split(/\s+/)[0]!;
const conflictsOf = (define: string) => CONFLICTS[define] ?? [];

/** The prop defines this design needs in config.h, or undefined for none. `others` is how many blades the saber has besides the main one. */
export function requiredPropDefines(config: BladeConfig, others = 0): string[] | undefined {
  // Code of one's own says nothing about what it needs.
  const looks = looksOf(config, others).filter((look) => !look.importedRawCode);
  if (looks.length === 0) return undefined;
  const styles = looks.flatMap((look) => [look, ...(phaseDesigns(look) ?? [])]).map((look) => look.style);
  const by = looks.map(phaseTrigger).find((trigger) => trigger !== null);
  const needed = [
    ...(styles.includes('twoSpells') || by === 'ability' ? [SPECIAL_ABILITIES] : []),
    ...(by === 'menu' ? [COLOR_CHANGE_DIRECT] : []),
  ];
  return needed.length > 0 ? needed : undefined;
}

function neededBy(presets: readonly PresetEntry[]): string[] {
  return [...new Set(presets.flatMap((preset) => preset.propDefines ?? []))];
}

/**
 * `defines` plus what the presets need, minus what can't be built with it.
 * Special abilities win over the chassis defaults, also when the user turned
 * them on without a preset that needs them.
 */
export function withRequiredDefines(
  defines: readonly string[],
  presets: readonly PresetEntry[],
  propFile: string | undefined,
): { defines: string[]; notes: string[] } {
  const wantedByPresets = neededBy(presets);
  const hasProp = propFile?.includes('fett263') ?? false;
  const useless = hasProp ? [] : wantedByPresets.filter(onlyFett263);
  const needed = wantedByPresets.filter((define) => !useless.includes(define));
  const wanted = [...new Set([...needed, ...defines.map(nameOf)])];
  const conflicts = new Set(wanted.flatMap(conflictsOf));
  const kept = defines.filter((define) => !conflicts.has(nameOf(define)));
  const dropped = defines.filter((define) => conflicts.has(nameOf(define))).map(nameOf);
  const present = new Set(kept.map(nameOf));
  return {
    defines: [...kept, ...needed.filter((define) => !present.has(define))],
    notes: [
      ...useless.map((define) => `A preset here needs ${define} of the Fett263 prop. With this prop its special abilities do nothing.`),
      ...[...new Set(dropped)].map((name) => `${name} is left out: it can't be combined with ${SPECIAL_ABILITIES}${needed.includes(SPECIAL_ABILITIES) ? ', which a preset here needs' : ''}.`),
    ],
  };
}

/**
 * The same for a config.h the user pasted. Their own lines are never removed:
 * where one is in the way, a comment says so instead.
 */
export function addRequiredDefines(config: string, presets: readonly PresetEntry[]): string {
  const code = config.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const hasProp = /#include\s+"[^"]*fett263[^"]*"/.test(code);
  const has = (define: string) => new RegExp(`^[ \\t]*#[ \\t]*define[ \\t]+${define}\\b`, 'm').test(code);
  const lines = neededBy(presets).filter((define) => (hasProp || !onlyFett263(define)) && !has(define)).map((define) => {
    const blocked = conflictsOf(define).filter(has);
    return blocked.length === 0
      ? `#define ${define}`
      : `// A preset here needs ${define}. To use it, replace ${blocked.join(' and ')} with it.`;
  });
  if (lines.length === 0) return config;
  return config.replace(/^[ \t]*#[ \t]*ifdef[ \t]+CONFIG_TOP\b.*$/m, (top) => [top.trimEnd(), ...lines].join('\n'));
}
