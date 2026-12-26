// The prop files a user can pick, and what each choice puts in config.h.
//
// A prop file is the part of ProffieOS that decides what buttons and gestures
// do. Everything here was read from the headers of ProffieOS 7.12
// (props/saber_*_buttons.h and props/saber.h); where a header's notes and its
// code differ, the code won.

import type { BladeConfig } from '@kyberstation/engine';
import { requiredPropDefines } from '@kyberstation/codegen';
import { byId as hardwareProfileById, type HardwareProfile } from '@kyberstation/hardware-profiles';
import {
  BC_DEFINES,
  CAIWYN_DEFINES,
  FETT263_DEFINES,
  SA22C_DEFINES,
  defineName,
  definesConflict,
  getDefineEntry,
  type PropDefine,
} from './propDefineCatalog';

export type PropFileId = 'fett263' | 'sa22c' | 'bc' | 'shtok' | 'default' | 'caiwyn';

/** What one press does, with the blade off and on. An empty text means nothing. */
export type ButtonAction = readonly [input: string, off: string, on: string];

export interface PropFile {
  id: PropFileId;
  label: string;
  header: string;
  tagline: string;
  /** How its own defines start; none for the props without any. */
  definePrefix?: string;
  defines: readonly PropDefine[];
  /** What is true of every gesture that turns the blade on. */
  gestureNote?: string;
  /** By number of buttons. No entry: the prop doesn't work with that many. */
  actions: { 1?: readonly ButtonAction[]; 2: readonly ButtonAction[] };
}

const SKIPS_PREON = 'A gesture skips the preon, the sound and flash just before the blade lights up.';

const FETT263: PropFile = {
  id: 'fett263',
  label: 'Fett263',
  header: 'saber_fett263_buttons.h',
  tagline: 'The most features: gestures, Battle Mode, and colors you can change on the saber.',
  definePrefix: 'FETT263_',
  defines: FETT263_DEFINES,
  actions: {
    2: [
      ['Click power', 'Turn on', 'Turn off'],
      ['Double-click power', 'Turn on without sound', ''],
      ['Hold power 1 s, then let go', 'Pointing up: play music. Level: music player', 'Force or quote. Pointing up: music on or off'],
      ['Keep holding power', 'Force or quote', ''],
      ['Click AUX', 'Next preset. Pointing down: previous', 'Blast'],
      ['Hold AUX 1 s, then let go', 'Scroll through presets by turning the hilt', 'Multi-Blast: each swing deflects a bolt'],
      ['Keep holding AUX', '', 'Battle Mode on or off'],
      ['Hold power, click AUX', 'Volume menu', 'Lightning block'],
      ['Hold AUX, click power', 'Battery level', 'Change color. Pointing up: power save'],
      ['Hold AUX, hold power 1 s, let go', 'Next font. Pointing down: previous', 'Next style. Pointing down: previous'],
      ['Hold AUX and power', 'Edit Mode, if it is on', ''],
      ['Hold power and hit', 'Gestures to sleep or awake', 'Lockup. Pointing down: drag'],
      ['Hold AUX and hit', '', 'Lockup. Pointing down: drag'],
      ['Hold either and stab', '', 'Melt. Pointing down: drag'],
      ['Stab something', '', 'Stab effect. In Battle Mode: melt'],
    ],
    1: [
      ['Click', 'Turn on', 'Blast'],
      ['Click, then hold 1 s and let go', 'Turn on without sound', ''],
      ['Double-click', 'Music player. Pointing up: music on or off', 'Blast, or stops music that is playing'],
      ['Triple-click', 'Force or quote', 'Blast'],
      ['Four clicks', '', 'Change color. Pointing up: power save'],
      ['Hold 1 s, then let go', 'Next preset. Pointing down: previous', 'Force or quote'],
      ['Keep holding', 'Scroll through presets by turning the hilt', 'Turn off'],
      ['Double-click and hold', 'Edit Mode, if it is on', 'Lightning block'],
      ['Double-click, then hold 1 s and let go', 'Battery level', ''],
      ['Triple-click and hold', '', 'Battle Mode on or off'],
      ['Hold and hit', 'Volume menu. Pointing down: gestures to sleep or awake', 'Lockup'],
      ['Hold and stab', '', 'Melt. Pointing down: drag'],
      ['Stab something', '', 'Stab effect. In Battle Mode: melt'],
      ['Hold and swing', '', 'Multi-Blast: each swing deflects a bolt'],
    ],
  },
};

const SA22C: PropFile = {
  id: 'sa22c',
  label: 'SA22C',
  header: 'saber_sa22c_buttons.h',
  tagline: 'Hold power to turn off, hold AUX for lockup. Has gestures and Battle Mode.',
  definePrefix: 'SA22C_',
  defines: SA22C_DEFINES,
  gestureNote: SKIPS_PREON,
  actions: {
    2: [
      ['Click power', 'Turn on', ''],
      ['Double-click power', '', 'Force'],
      ['Double-click and hold power', 'Turn on without sound', 'Lightning block'],
      ['Triple-click and hold power', '', 'Battle Mode on or off'],
      ['Hold power, then let go', 'Music on or off', ''],
      ['Keep holding power', 'Previous preset', 'Turn off'],
      ['Click AUX', 'Next preset', 'Blast'],
      ['Double-click and hold AUX', '', 'Multi-Blast: each swing deflects a bolt'],
      ['Hold AUX, then let go', 'Volume menu', ''],
      ['Keep holding AUX', 'Battery level', 'Lockup. Pointing down: drag'],
      ['Hold power, click AUX', '', 'Change color'],
      ['Hold power and stab', '', 'Melt'],
      ['Stab something', '', 'Stab effect. In Battle Mode: melt'],
    ],
    1: [
      ['Click', 'Turn on', 'Blast'],
      ['Double-click', 'Music on or off', 'Blast'],
      ['Triple-click', 'Battery level', 'Blast'],
      ['Double-click and hold', 'Turn on without sound', 'Lightning block'],
      ['Triple-click and hold', '', 'Battle Mode on or off'],
      ['Hold, then let go', 'Next preset', ''],
      ['Keep holding', 'Previous preset', 'Turn off'],
      ['Hold and hit', 'Volume menu', 'Lockup. Pointing down: drag'],
      ['Hold and stab', '', 'Melt'],
      ['Stab something', '', 'Stab effect. In Battle Mode: melt'],
      ['Hold and swing', '', 'Multi-Blast: each swing deflects a bolt'],
      ['Hold and twist', '', 'Force. Pointing down: change color'],
    ],
  },
};

const BC: PropFile = {
  id: 'bc',
  label: 'BC',
  header: 'saber_BC_buttons.h',
  tagline: 'By Brian Conner. Buttons do much the same with the blade on or off.',
  definePrefix: 'BC_',
  defines: BC_DEFINES,
  gestureNote: SKIPS_PREON,
  actions: {
    2: [
      ['Click power', 'Turn on. Pointing up: without preon', 'Blast'],
      ['Double-click power', 'Show the battery level, if the style can', 'Blast'],
      ['Triple-click power', 'Say the battery level in volts', 'Quote, or Force if the font has none'],
      ['Hold power, then let go', 'Next preset', ''],
      ['Keep holding power', '', 'Turn off. Pointing up: without postoff'],
      ['Click, then hold power', 'Previous preset', 'Lightning block'],
      ['Triple-click and hold power', 'Say the battery level in percent', ''],
      ['Four clicks, hold the last', 'Turn on without sound', ''],
      ['Hold AUX, then let go', 'Volume menu', ''],
      ['Hold power, click AUX', '', 'Battle Mode on or off. Pointing up: rapid blasts'],
      ['Hold AUX, double-click power', 'Music on or off', 'Music on or off'],
      ['Hold AUX, hold power, let go', '', 'Pointing up: next preset'],
      ['Hold AUX and hit', '', 'Lockup. Pointing down: drag'],
      ['Stab something', '', 'Melt'],
      ['Thrust forward', '', 'Stab effect'],
      ['Hold power and twist', '', 'Force. Pointing down: change color'],
    ],
    1: [
      ['Click', 'Turn on. Pointing up: without preon', 'Blast'],
      ['Double-click', 'Show the battery level, if the style can', 'Blast'],
      ['Triple-click', 'Say the battery level in volts', 'Quote, or Force if the font has none'],
      ['Four clicks', 'Music on or off', 'Music on or off'],
      ['Hold, then let go', 'Next preset', 'Pointing up: next preset'],
      ['Keep holding', '', 'Turn off. Pointing up: without postoff'],
      ['Click, then hold', 'Previous preset', 'Lightning block. Pointing up: previous preset'],
      ['Triple-click and hold', 'Say the battery level in percent', 'Battle Mode on or off. Pointing up: rapid blasts'],
      ['Four clicks, hold the last', 'Turn on without sound', 'Pointing up: power save'],
      ['Hold and hit', 'Volume menu', 'Lockup. Pointing down: drag'],
      ['Stab something', '', 'Melt'],
      ['Thrust forward', '', 'Stab effect'],
      ['Hold and twist', '', 'Force. Pointing down: change color'],
    ],
  },
};

const SHTOK: PropFile = {
  id: 'shtok',
  label: 'Shtok',
  header: 'saber_shtok_buttons.h',
  tagline: 'A swing or thrust always turns it on, a twist turns it off. You can’t switch that off.',
  defines: [],
  actions: {
    2: [
      ['Swing or thrust', 'Turn on', ''],
      ['Twist', '', 'Turn off, unless the blade points up'],
      ['Click power', 'Turn on', 'Force'],
      ['Double-click power', 'Turn on without sound', ''],
      ['Hold power, then let go', 'Music on or off', 'Music on or off'],
      ['Keep holding power', '', 'Turn off'],
      ['Click AUX', 'Next preset', 'Blast'],
      ['Hold AUX, then let go', 'Volume menu', ''],
      ['Keep holding AUX', 'Battery level', 'Lockup. Pointing down: drag'],
      ['Hold AUX, click power', 'Previous preset', 'Change color'],
      ['Hold power, click AUX', '', 'Lightning block'],
      ['Hold power and swing', 'Turn on in Battle Mode', 'Multi-Blast: each swing deflects a bolt'],
      ['Hold AUX and swing', '', 'Battle Mode on or off'],
      ['Hold either and stab', '', 'Melt'],
      ['Stab something', '', 'Stab effect. In Battle Mode: melt'],
      ['Push the hilt sideways', '', 'Force, or only the push sound if the font has one'],
    ],
    1: [
      ['Swing or thrust', 'Turn on', ''],
      ['Twist', '', 'Turn off, unless the blade points up'],
      ['Click', 'Turn on', 'Blast'],
      ['Double-click', 'Turn on without sound', ''],
      ['Triple-click', 'Battery level', ''],
      ['Hold, then let go', 'Next preset', 'Music on or off'],
      ['Keep holding', 'Previous preset', 'Turn off'],
      ['Double-click and hold', '', 'Lightning block'],
      ['Hold and hit', 'Volume menu', 'Lockup. Pointing down: drag'],
      ['Hold and stab', '', 'Melt'],
      ['Stab something', '', 'Stab effect. In Battle Mode: melt'],
      ['Hold and swing', 'Turn on in Battle Mode', 'Multi-Blast: each swing deflects a bolt'],
      ['Hold and twist', '', 'Change color'],
      ['Hold and push', '', 'Force'],
      ['Push the hilt sideways', '', 'Force, or only the push sound if the font has one'],
    ],
  },
};

const CAIWYN: PropFile = {
  id: 'caiwyn',
  label: 'Caiwyn',
  header: 'saber_caiwyn_buttons.h',
  tagline: 'Made for quick reactions, with few extras. Needs two buttons.',
  definePrefix: 'CAIWYN_',
  defines: CAIWYN_DEFINES,
  actions: {
    2: [
      ['Press power', 'Turn on', 'Lightning block'],
      ['Hold AUX, press power', 'Turn on and play music', 'Turn off'],
      ['Click AUX', 'Music on or off', 'Blast'],
      ['Hold AUX 1 s', 'Next preset. While music plays: next track', ''],
      ['Double-click and hold AUX 1 s', 'Battery level. While music plays: play mode', 'Volume menu'],
      ['Triple-click and hold AUX 1 s', '', 'Change color'],
      ['Hold AUX and hit', '', 'Lockup. Pointing down: drag'],
      ['Hold AUX and stab', '', 'Melt'],
      ['Stab something', '', 'Stab effect'],
    ],
  },
};

const STANDARD: PropFile = {
  id: 'default',
  label: 'ProffieOS standard',
  header: 'saber.h',
  tagline: 'The simple controls that ProffieOS uses when you don’t choose any. No gestures to turn on.',
  defines: [],
  actions: {
    2: [
      ['Click power', 'Turn on', 'Turn off'],
      ['Double-click power', 'Turn on without sound', ''],
      ['Hold power, then let go', 'Music on or off', 'Force'],
      ['Click AUX', 'Next preset', 'Blast'],
      ['Hold AUX, click power', 'Previous preset', 'Change color'],
      ['Hold power, click AUX', '', 'Lightning block'],
      ['Hold power and hit', 'Next preset', 'Lockup. Pointing down: drag'],
      ['Hold AUX and hit', '', 'Lockup. Pointing down: drag'],
      ['Hold either and stab', '', 'Melt'],
      ['Stab something', '', 'Stab effect'],
    ],
    1: [
      ['Click', 'Turn on', 'Turn off'],
      ['Double-click', 'Turn on without sound', ''],
      ['Hold, then let go', 'Music on or off', 'Force'],
      ['Hold and hit', 'Next preset', 'Lockup. Pointing down: drag'],
      ['Hold and stab', '', 'Melt'],
      ['Stab something', '', 'Stab effect'],
      ['Hold and twist', '', 'Change color'],
    ],
  },
};

export const PROP_FILES: readonly PropFile[] = [FETT263, SA22C, BC, SHTOK, CAIWYN, STANDARD];

export const getPropFile = (id: unknown): PropFile | undefined => PROP_FILES.find((p) => p.id === id);
const propByHeader = (header: string) => PROP_FILES.find((p) => p.header === header);

/** The part of a design that is about buttons. It counts for the whole config.h. */
export interface PropChoice {
  /** Unset: whatever the saber's profile uses. */
  propFileId?: string;
  gestureDefines?: string[];
}

export function propChoice(config: BladeConfig): PropChoice {
  return {
    propFileId: config.propFileId as string | undefined,
    gestureDefines: config.gestureDefines as string[] | undefined,
  };
}

export interface ResolvedProp {
  /** Undefined for a prop that comes with the saber instead of with ProffieOS. */
  prop?: PropFile;
  header: string;
  /** Every prop define for config.h, the saber's own first. */
  defines: string[];
  /** Those of them that come from the saber's profile. */
  setup: string[];
  /** What was left out and why, for a comment in config.h. */
  notes: string[];
}

// `ConfigBuilder` sorts these out itself, together with what the presets need.
const LEFT_TO_CODEGEN = new Set(['FETT263_SPECIAL_ABILITIES', 'FETT263_EDIT_SETTINGS_MENU']);
const cantCombine = (a: string, b: string) => !LEFT_TO_CODEGEN.has(a) && !LEFT_TO_CODEGEN.has(b) && definesConflict(a, b);

/**
 * The prop file and defines to export. The user's own switches win over the
 * profile's, a later switch wins over an earlier one, and a define of another
 * prop is left out.
 */
export function resolveProp(
  choice: PropChoice,
  profile?: Pick<HardwareProfile, 'propFile' | 'propDefines'>,
): ResolvedProp {
  const usual = profile?.propFile ?? FETT263.header;
  const picked = getPropFile(choice.propFileId);
  const header = picked?.header ?? usual;
  const prop = picked ?? propByHeader(usual);
  const notes: string[] = [];

  const own: string[] = [];
  for (const raw of [...(choice.gestureDefines ?? [])].reverse()) {
    const name = defineName(raw);
    if (!prop?.defines.some((d) => d.define === name) || own.some((d) => defineName(d) === name)) continue;
    const blocker = own.map(defineName).find((other) => cantCombine(name, other));
    if (blocker) notes.push(`${name} is left out: it can't be combined with ${blocker}.`);
    else own.unshift(raw.trim());
  }

  const prefixes = PROP_FILES.flatMap((p) => (p !== prop && p.definePrefix ? [p.definePrefix] : []));
  const setup = (profile?.propDefines ?? []).filter((raw) => {
    const name = defineName(raw);
    if (header !== usual && prefixes.some((prefix) => name.startsWith(prefix))) return false;
    if (own.some((d) => defineName(d) === name)) return false;
    const blocker = own.map(defineName).find((other) => cantCombine(name, other));
    if (blocker) notes.push(`${name} is left out: it can't be combined with ${blocker}.`);
    return !blocker;
  });

  const names = [...setup, ...own].map(defineName);
  const complete = own.filter((raw) => {
    const needs = getDefineEntry(defineName(raw))?.requiresAny;
    return !needs || needs.some((d) => names.includes(d));
  });
  return { prop, header, defines: [...setup, ...complete], setup, notes };
}

/** What the user should know before building with this choice. */
export function propWarnings(
  choice: PropChoice,
  profileId: string | undefined,
  designs: readonly BladeConfig[],
  /** How many other blades of the saber have looks of their own. */
  others = 0,
): string[] {
  if (profileId === 'custom-paste') {
    const ignored = choice.propFileId !== undefined || (choice.gestureDefines?.length ?? 0) > 0;
    return ignored
      ? ['You pasted your own config.h, so its prop file and defines stay as they are. The choices here are not added.']
      : [];
  }
  const profile = profileId ? hardwareProfileById(profileId) : undefined;
  const { prop, header } = resolveProp(choice, profile);
  const warnings: string[] = [];
  if (profile && !propByHeader(profile.propFile)) {
    warnings.push(
      prop
        ? `This saber was made for its own prop file, ${profile.propFile}. With ${prop.label} its buttons and lights may not all work.`
        : `This saber needs its own prop file, ${header}. It is not part of ProffieOS: get it from the maker and put it in the props folder, or the file won't compile.`,
    );
  }
  if (prop?.id !== 'fett263' && designs.some((d) => requiredPropDefines(d, others)?.includes('FETT263_SPECIAL_ABILITIES'))) {
    warnings.push('Two Spells, and phases you switch by twisting the hilt, need the Fett263 prop. With this one the blade lights up, but they never start.');
  }
  return warnings;
}
