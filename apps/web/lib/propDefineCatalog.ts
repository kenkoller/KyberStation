// The #define switches of each prop file we offer, checked against the prop
// headers of ProffieOS 7.12 (props/saber_*_buttons.h). A define that isn't in
// the header does nothing, and some pairs don't compile: `conflicts` and
// `requiresAny` follow the headers' own #error lines.
// `tests/propDefineCatalog.test.ts` keeps the rules consistent, and
// scripts/compile-check builds one config per prop.

export type PropDefineCategory =
  | 'gesture-ignition'
  | 'gesture-controls'
  | 'battle-mode'
  | 'force-effects'
  | 'edit-mode'
  | 'sound-features'
  | 'blade-controls'
  | 'advanced';

export interface PropDefine {
  /** The name, without a value. */
  define: string;
  label: string;
  description: string;
  category: PropDefineCategory;
  type: 'boolean' | 'number';
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  /** Does nothing, or doesn't compile, without one of these. */
  requiresAny?: string[];
  /** Can't be combined with these. Holds in both directions. */
  conflicts?: string[];
}

export const PROP_CATEGORY_ORDER: PropDefineCategory[] = [
  'gesture-ignition',
  'gesture-controls',
  'battle-mode',
  'force-effects',
  'edit-mode',
  'sound-features',
  'blade-controls',
  'advanced',
];

export const PROP_CATEGORY_LABELS: Record<PropDefineCategory, string> = {
  'gesture-ignition': 'Turn on and off by gesture',
  'gesture-controls': 'Other gestures and buttons',
  'battle-mode': 'Battle Mode',
  'force-effects': 'Force effects',
  'edit-mode': 'Menus on the saber',
  'sound-features': 'Sound',
  'blade-controls': 'Switch off a control',
  advanced: 'More',
};

type Rules = Pick<PropDefine, 'requiresAny' | 'conflicts'>;

const flag = (category: PropDefineCategory, define: string, label: string, description: string, rules: Rules = {}): PropDefine => ({
  define,
  label,
  description,
  category,
  type: 'boolean',
  ...rules,
});

const amount = (
  category: PropDefineCategory,
  define: string,
  label: string,
  description: string,
  [defaultValue, min, max, step, unit]: [number, number, number, number, string?],
  rules: Rules = {},
): PropDefine => ({ define, label, description, category, type: 'number', defaultValue, min, max, step, unit, ...rules });

const BATTLE_FROM_START = ['FETT263_BATTLE_MODE_ALWAYS_ON', 'FETT263_BATTLE_MODE_START_ON'];

/** Fett263 has the same three switches for each way to turn on. */
const fettIgnition = (name: string, label: string, how: string): PropDefine[] => {
  const on = `FETT263_${name}_ON`;
  return [
    flag('gesture-ignition', on, `${label} On`, `${how} to turn the blade on. Also starts Battle Mode.`),
    flag('gesture-ignition', `${on}_PREON`, `${label} On with preon`, `The same, but the preon effect plays first.`, { conflicts: [on] }),
    flag('gesture-ignition', `${on}_NO_BM`, `${label} On without Battle Mode`, `Add this to ${label} On to stay out of Battle Mode.`, {
      requiresAny: [on, `${on}_PREON`],
      conflicts: BATTLE_FROM_START,
    }),
  ];
};

export const FETT263_DEFINES: PropDefine[] = [
  ...fettIgnition('SWING', 'Swing', 'Swing the saber'),
  amount('gesture-ignition', 'FETT263_SWING_ON_SPEED', 'Swing On speed', 'How fast a swing must be. Lower is easier. Fett263 suggests 250 to 500.', [250, 50, 1000, 10], {
    requiresAny: ['FETT263_SWING_ON', 'FETT263_SWING_ON_PREON'],
  }),
  ...fettIgnition('TWIST', 'Twist', 'Twist the hilt back and forth'),
  ...fettIgnition('STAB', 'Stab', 'Push the tip against something'),
  ...fettIgnition('THRUST', 'Thrust', 'Push the saber forward'),
  flag('gesture-ignition', 'FETT263_TWIST_OFF', 'Twist Off', 'Twist the hilt back and forth to turn the blade off.'),
  flag('gesture-ignition', 'FETT263_TWIST_OFF_NO_POSTOFF', 'Twist Off without postoff', 'The same, but the postoff effect is skipped.', { conflicts: ['FETT263_TWIST_OFF'] }),
  flag('gesture-ignition', 'FETT263_SAVE_GESTURE_OFF', 'Remember Gesture Sleep', 'If you put gestures to sleep on the saber, they stay asleep after a restart.'),

  flag('gesture-controls', 'FETT263_MULTI_PHASE', 'Multi-Phase', 'Change preset while the blade is on: hold AUX and twist for the next, hold power and twist for the previous.', {
    conflicts: ['FETT263_SPECIAL_ABILITIES'],
  }),
  flag('gesture-controls', 'FETT263_SPIN_MODE', 'Spin Mode', 'With the blade off, hold power and swing. Clash, stab and lockup then stay quiet, for spins and flourishes.', {
    conflicts: ['FETT263_SAVE_CHOREOGRAPHY', 'FETT263_HOLD_BUTTON_LOCKUP'],
  }),
  flag('gesture-controls', 'FETT263_HOLD_BUTTON_OFF', 'Hold to turn off', 'Hold power to turn the blade off, instead of a click.'),
  flag('gesture-controls', 'FETT263_HOLD_BUTTON_LOCKUP', 'Hold AUX for lockup', 'Holding AUX starts a lockup, without a hit. Battle Mode moves to AUX and a swing. Needs two buttons.', {
    conflicts: ['FETT263_SAVE_CHOREOGRAPHY'],
  }),
  flag('gesture-controls', 'FETT263_USE_BC_MELT_STAB', 'Melt without a button', 'Pushing the tip into something always melts. A thrust makes the stab effect.'),

  flag('battle-mode', 'FETT263_BATTLE_MODE_ALWAYS_ON', 'Always in Battle Mode', 'Lockups follow from how you hit. You can’t leave Battle Mode, and the normal clash and stab are gone.', {
    conflicts: ['FETT263_BATTLE_MODE_START_ON'],
  }),
  flag('battle-mode', 'FETT263_BATTLE_MODE_START_ON', 'Start in Battle Mode', 'Each time the blade turns on, it is in Battle Mode. You can leave it with the buttons.'),
  amount('battle-mode', 'FETT263_BM_CLASH_DETECT', 'Battle Mode clash level', 'Hits softer than this give a normal clash, harder ones a lockup. At 0 every hit starts as a lockup.', [0, 0, 8, 1]),
  amount('battle-mode', 'FETT263_LOCKUP_DELAY', 'Lockup delay', 'How long the blades must stay together before a clash becomes a lockup.', [200, 50, 1000, 50, 'ms']),
  flag('battle-mode', 'FETT263_BM_DISABLE_OFF_BUTTON', 'No power off in Battle Mode', 'The power button can’t turn the blade off during Battle Mode.'),
  flag('battle-mode', 'FETT263_SAVE_CHOREOGRAPHY', 'Rehearsals', 'Record a sequence of clashes and lockups, and play it back.', { conflicts: ['FETT263_SPECIAL_ABILITIES'] }),

  flag('force-effects', 'FETT263_FORCE_PUSH', 'Force Push', 'Push the hilt sideways for a force sound, in Battle Mode.'),
  flag('force-effects', 'FETT263_FORCE_PUSH_ALWAYS_ON', 'Force Push always', 'The same, but also outside Battle Mode.', { conflicts: ['FETT263_FORCE_PUSH'] }),
  amount('force-effects', 'FETT263_FORCE_PUSH_LENGTH', 'Force Push length', 'How long the push must be. 1 is the easiest.', [5, 1, 10, 1], {
    requiresAny: ['FETT263_FORCE_PUSH', 'FETT263_FORCE_PUSH_ALWAYS_ON'],
  }),
  flag('force-effects', 'FETT263_SPECIAL_ABILITIES', 'Special Abilities', 'Hold a button and turn the hilt for effects the blade style decides. Two Spells uses them.'),

  flag('edit-mode', 'FETT263_EDIT_MODE_MENU', 'Edit Mode', 'Change colors, styles and timing on the saber itself. Needs the menu sounds in the common folder on the card.'),
  flag('edit-mode', 'FETT263_EDIT_SETTINGS_MENU', 'Settings menu', 'Only volume, tap sensitivity, blade length and brightness. Edit Mode already includes this.', {
    conflicts: ['FETT263_EDIT_MODE_MENU'],
  }),
  flag('edit-mode', 'FETT263_QUICK_SELECT_ON_BOOT', 'Pick a preset at start', 'When the saber gets power, turn the hilt to choose a preset.'),
  flag('edit-mode', 'FETT263_SAY_COLOR_LIST', 'Say color names in Edit Mode', 'Needs the color name sounds on the card.'),
  flag('edit-mode', 'FETT263_SAY_COLOR_LIST_CC', 'Say color names in Color Change', 'Needs the color name sounds on the card.'),
  flag('edit-mode', 'FETT263_CIRCULAR_VOLUME_MENU', 'Round volume menu', 'After the loudest step comes the softest.'),
  flag('edit-mode', 'FETT263_CIRCULAR_DIM_MENU', 'Round brightness menu', 'After the brightest step comes the dimmest.'),

  flag('sound-features', 'FETT263_SAY_BATTERY_PERCENT', 'Say battery in percent', 'The battery check speaks. Needs the number sounds on the card.'),
  flag('sound-features', 'FETT263_SAY_BATTERY_VOLTS', 'Say battery in volts', 'The battery check speaks. Needs the number sounds on the card.'),
  flag('sound-features', 'FETT263_BC_SAY_BATTERY_VOLTS_PERCENT', 'Say battery both ways', 'Volts when the hilt points down, percent otherwise.', {
    conflicts: ['FETT263_SAY_BATTERY_VOLTS', 'FETT263_SAY_BATTERY_PERCENT'],
  }),
  flag('sound-features', 'FETT263_QUOTE_PLAYER_START_ON', 'Quotes first', 'The force control plays quotes from the font until you switch it.'),
  flag('sound-features', 'FETT263_RANDOMIZE_QUOTE_PLAYER', 'Quotes in random order', 'Instead of one after the other.'),
  flag('sound-features', 'FETT263_DISABLE_QUOTE_PLAYER', 'No quotes', 'The force control only plays force sounds.', {
    conflicts: ['FETT263_QUOTE_PLAYER_START_ON', 'FETT263_RANDOMIZE_QUOTE_PLAYER'],
  }),
  flag('sound-features', 'FETT263_TRACK_PLAYER_NO_PROMPTS', 'Track player without voice', 'No spoken prompts while you choose music.'),
  flag('sound-features', 'FETT263_DUAL_MODE_SOUND', 'Two ignition sounds', 'Odd numbered sounds when the hilt points up, even ones when it points down.'),
  flag('sound-features', 'FETT263_CLASH_STRENGTH_SOUND', 'Clash sound by strength', 'A harder hit plays a sound with a higher number.'),
  amount('sound-features', 'FETT263_MAX_CLASH', 'Hardest clash', 'The hit that plays the last clash sound.', [16, 8, 16, 1], { requiresAny: ['FETT263_CLASH_STRENGTH_SOUND'] }),

  flag('blade-controls', 'FETT263_DISABLE_CHANGE_FONT', 'No font change', 'Removes the buttons that change the sound font.'),
  flag('blade-controls', 'FETT263_DISABLE_CHANGE_STYLE', 'No style change', 'Removes the buttons that change the blade style.'),
  flag('blade-controls', 'FETT263_DISABLE_COPY_PRESET', 'No preset copy', 'Removes the buttons that copy a preset.'),
  flag('blade-controls', 'FETT263_DISABLE_BM_TOGGLE', 'No Battle Mode button', 'Battle Mode then starts only with a gesture.'),
  flag('blade-controls', 'FETT263_DISABLE_MULTI_BLAST', 'No Multi-Blast', 'Removes the mode where each swing deflects a bolt.'),
  flag('blade-controls', 'FETT263_DISABLE_MULTI_BLAST_TOGGLE', 'No Multi-Blast button', 'Only a blade style can then start Multi-Blast.'),

  flag('advanced', 'FETT263_MOTION_WAKE_POWER_BUTTON', 'First click wakes gestures', 'After the motion sensor has gone to sleep, the first click wakes it instead of turning the blade on.'),
];

/** SA22C and BC share these ways to turn on and off. */
const simpleGestures = (prefix: string, noBattle?: string): PropDefine[] => [
  flag('gesture-ignition', `${prefix}_SWING_ON`, 'Swing On', 'Swing the saber to turn the blade on.'),
  amount('gesture-ignition', `${prefix}_SWING_ON_SPEED`, 'Swing On speed', 'How fast a swing must be. Lower is easier.', [250, 50, 1000, 10], { requiresAny: [`${prefix}_SWING_ON`] }),
  flag('gesture-ignition', `${prefix}_TWIST_ON`, 'Twist On', 'Twist the hilt back and forth to turn the blade on.'),
  flag('gesture-ignition', `${prefix}_STAB_ON`, 'Stab On', 'Push the tip against something to turn the blade on.'),
  flag('gesture-ignition', `${prefix}_THRUST_ON`, 'Thrust On', 'Push the saber forward to turn the blade on.'),
  flag('gesture-ignition', `${prefix}_TWIST_OFF`, 'Twist Off', 'Twist the hilt back and forth to turn the blade off.'),
  amount('battle-mode', `${prefix}_LOCKUP_DELAY`, 'Lockup delay', 'In Battle Mode, how long the blades must stay together before a clash becomes a lockup.', [200, 50, 1000, 50, 'ms'], noBattle ? { conflicts: [noBattle] } : {}),
];

export const SA22C_DEFINES: PropDefine[] = [
  ...simpleGestures('SA22C'),
  flag('battle-mode', 'GESTURE_AUTO_BATTLE_MODE', 'Gestures start Battle Mode', 'Turning on with a gesture also starts Battle Mode.', {
    requiresAny: ['SA22C_SWING_ON', 'SA22C_TWIST_ON', 'SA22C_STAB_ON', 'SA22C_THRUST_ON'],
  }),
  flag('gesture-controls', 'SA22C_NO_LOCKUP_HOLD', 'Lockup only on a hit', 'Hold AUX and hit something for a lockup. Multi-Blast becomes AUX and a swing.'),
  flag('force-effects', 'SA22C_FORCE_PUSH', 'Force Push', 'Push the hilt sideways for a force sound, in Battle Mode.'),
  amount('force-effects', 'SA22C_FORCE_PUSH_LENGTH', 'Force Push length', 'How long the push must be. 1 is the easiest.', [5, 1, 10, 1], { requiresAny: ['SA22C_FORCE_PUSH'] }),
  flag('sound-features', 'VOLUME_MENU_CYCLE', 'Round volume menu', 'After the loudest step comes the softest.'),
];

export const BC_DEFINES: PropDefine[] = [
  ...simpleGestures('BC', 'BC_NO_BM'),
  flag('battle-mode', 'BC_GESTURE_AUTO_BATTLE_MODE', 'Gestures start Battle Mode', 'Turning on with a gesture also starts Battle Mode.', {
    requiresAny: ['BC_SWING_ON', 'BC_TWIST_ON', 'BC_STAB_ON', 'BC_THRUST_ON'],
  }),
  flag('battle-mode', 'BC_NO_BM', 'No Battle Mode', 'Removes Battle Mode.', { conflicts: ['BC_GESTURE_AUTO_BATTLE_MODE'] }),
  flag('gesture-controls', 'ENABLE_AUTO_SWING_BLAST', 'Swing after a blast', 'Swing within a second of a blast to deflect more. Stop swinging to end it.'),
  flag('force-effects', 'BC_FORCE_PUSH', 'Force Push', 'Push the hilt sideways for a force sound.'),
  amount('force-effects', 'BC_FORCE_PUSH_LENGTH', 'Force Push length', 'How long the push must be. 1 is the easiest.', [5, 1, 10, 1], { requiresAny: ['BC_FORCE_PUSH'] }),
  flag('sound-features', 'FEMALE_TALKIE_VOICE', 'Other built-in voice', 'A female voice for the spoken messages that need no sound files.'),
  flag('blade-controls', 'NO_VOLUME_MENU', 'No volume menu', 'Removes the volume menu.'),
];

export const CAIWYN_DEFINES: PropDefine[] = [
  flag('gesture-controls', 'CAIWYN_BUTTON_CLASH', 'Clash with the button', 'A click on power makes a clash without a hit. It replaces lightning block.'),
  flag('gesture-controls', 'CAIWYN_BUTTON_LOCKUP', 'Lockup with the button', 'Hold power for a lockup without a hit. It replaces lightning block.'),
  flag('sound-features', 'CAIWYN_SAVE_TRACKS', 'Remember the track', 'Each preset keeps the music you last chose for it.'),
  flag('sound-features', 'CAIWYN_SAVE_TRACK_MODE', 'Remember the play mode', 'Once, repeat one or repeat all is kept after a restart.'),
];

// ─── Lookup and rules ───

const ALL_DEFINES = new Map(
  [...FETT263_DEFINES, ...SA22C_DEFINES, ...BC_DEFINES, ...CAIWYN_DEFINES].map((d) => [d.define, d]),
);

export function getDefineEntry(define: string): PropDefine | undefined {
  return ALL_DEFINES.get(define);
}

/** `NAME 250` → `NAME`. */
export const defineName = (raw: string): string => raw.trim().split(/\s+/)[0]!;

export function defineValue(raw: string): number | undefined {
  const value = Number(raw.trim().slice(defineName(raw).length).trim() || NaN);
  return Number.isFinite(value) ? value : undefined;
}

/** A number always carries its value: a bare name would compile to nothing. */
export function formatDefine(define: string, value?: number): string {
  const entry = ALL_DEFINES.get(define);
  if (entry?.type !== 'number') return define;
  const { min = 0, max = 0, defaultValue = 0 } = entry;
  return `${define} ${Math.min(max, Math.max(min, Math.round(value ?? defaultValue)))}`;
}

export function definesConflict(a: string, b: string): boolean {
  return Boolean(ALL_DEFINES.get(a)?.conflicts?.includes(b) || ALL_DEFINES.get(b)?.conflicts?.includes(a));
}

export interface DefineProblems {
  /** One of these has to be on. Empty when nothing is missing. */
  needsOneOf: string[];
  conflictsWith: string[];
}

/** What is wrong with `define`, given the names that are on (`setup`: by the saber's own setup). */
export function defineProblems(define: string, active: readonly string[], setup: readonly string[] = []): DefineProblems {
  const needs = ALL_DEFINES.get(define)?.requiresAny ?? [];
  return {
    needsOneOf: needs.some((d) => active.includes(d) || setup.includes(d)) ? [] : needs,
    conflictsWith: active.filter((other) => other !== define && definesConflict(define, other)),
  };
}
