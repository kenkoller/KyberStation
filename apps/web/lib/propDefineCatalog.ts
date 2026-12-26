// The #define switches of each prop file we offer, checked against the prop
// headers of ProffieOS 7.12 (props/saber_*_buttons.h). A define that isn't in
// the header does nothing, and some pairs don't compile: `conflicts` and
// `requiresAny` follow the headers' own #error lines.
// `tests/propDefineCatalog.test.ts` keeps the rules consistent, and
// scripts/compile-check builds one config per prop.

/** Where a switch is on the page: turning on, turning off, fighting, everything else. */
export type PropGroup = 'on' | 'off' | 'fight' | 'rest';
/** The headings inside "everything else". */
export type PropTopic = 'presets' | 'menus' | 'sound' | 'less';

export interface PropDefine {
  /** The name, without a value. */
  define: string;
  label: string;
  /** For a list of what is on, under a heading that says the rest. */
  short?: string;
  description: string;
  group: PropGroup;
  /** Only in `rest`. */
  topic?: PropTopic;
  /** The switch this is an option of. It shows up there, once that one is on. */
  under?: string;
  /** An option that is written in place of `under`, not next to it. */
  instead?: boolean;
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

export const PROP_GROUPS: ReadonlyArray<{ id: PropGroup; label: string }> = [
  { id: 'on', label: 'Turning on' },
  { id: 'off', label: 'Turning off' },
  { id: 'fight', label: 'Fighting' },
  { id: 'rest', label: 'Everything else' },
];

export const PROP_TOPICS: ReadonlyArray<{ id: PropTopic; label: string }> = [
  { id: 'presets', label: 'Presets and abilities' },
  { id: 'menus', label: 'Menus on the saber' },
  { id: 'sound', label: 'Sound' },
  { id: 'less', label: 'Take a control away' },
];

type More = Partial<Pick<PropDefine, 'requiresAny' | 'conflicts' | 'under' | 'instead' | 'short'>>;
type Place = PropGroup | PropTopic;

const place = (where: Place): Pick<PropDefine, 'group' | 'topic'> =>
  PROP_TOPICS.some((t) => t.id === where) ? { group: 'rest', topic: where as PropTopic } : { group: where as PropGroup };

const flag = (where: Place, define: string, label: string, description: string, more: More = {}): PropDefine => ({
  define,
  label,
  description,
  ...place(where),
  type: 'boolean',
  ...more,
});

const amount = (
  where: Place,
  define: string,
  label: string,
  description: string,
  [defaultValue, min, max, step, unit]: [number, number, number, number, string?],
  more: More = {},
): PropDefine => ({ define, label, description, ...place(where), type: 'number', defaultValue, min, max, step, unit, ...more });

const BATTLE_FROM_START = ['FETT263_BATTLE_MODE_ALWAYS_ON', 'FETT263_BATTLE_MODE_START_ON'];

const SWING = ['Swing', 'A swing turns the blade on.'] as const;
const TWIST = ['Twist', 'Twisting the hilt back and forth turns the blade on.'] as const;
const STAB = ['Stab', 'Pushing the tip against something turns the blade on.'] as const;
const THRUST = ['Thrust', 'Pushing the saber forward turns the blade on.'] as const;

/** Fett263 has the same two options for each way to turn on. */
const fettIgnition = (name: string, [gesture, about]: readonly [string, string]): PropDefine[] => {
  const on = `FETT263_${name}_ON`;
  return [
    flag('on', on, `${gesture} to turn on`, about, { short: gesture }),
    flag('on', `${on}_PREON`, 'Play the preon first', 'The preon is the sound and flash just before the blade lights up. Without this, a gesture skips it.', {
      under: on,
      instead: true,
      conflicts: [on],
    }),
    flag('on', `${on}_NO_BM`, 'Don’t start Battle Mode', 'Without this, the gesture starts it too. In Battle Mode a hit becomes a lockup while the blades stay together.', {
      under: on,
      requiresAny: [on, `${on}_PREON`],
      conflicts: BATTLE_FROM_START,
    }),
  ];
};

const swingSpeed = (prefix: string, about: string, requiresAny: string[]) =>
  amount('on', `${prefix}_SWING_ON_SPEED`, 'How fast the swing must be', about, [250, 50, 1000, 10], { under: `${prefix}_SWING_ON`, requiresAny });

const pushLength = (prefix: string, requiresAny: string[]) =>
  amount('fight', `${prefix}_FORCE_PUSH_LENGTH`, 'How long the push must be', '1 is the easiest, 10 the hardest.', [5, 1, 10, 1], { under: `${prefix}_FORCE_PUSH`, requiresAny });

export const FETT263_DEFINES: PropDefine[] = [
  ...fettIgnition('SWING', SWING),
  swingSpeed('FETT263', 'Lower is easier. Fett263 suggests 250 to 500.', ['FETT263_SWING_ON', 'FETT263_SWING_ON_PREON']),
  ...fettIgnition('TWIST', TWIST),
  ...fettIgnition('STAB', STAB),
  ...fettIgnition('THRUST', THRUST),
  flag('on', 'FETT263_SAVE_GESTURE_OFF', 'Remember when gestures sleep', 'If you put gestures to sleep on the saber, they stay asleep after a restart.'),
  flag('on', 'FETT263_MOTION_WAKE_POWER_BUTTON', 'First click wakes gestures', 'The motion sensor sleeps when the saber lies still for a while. The first click then wakes it instead of turning the blade on.'),

  flag('off', 'FETT263_TWIST_OFF', 'Twist to turn off', 'Twisting the hilt back and forth turns the blade off.', { short: 'Twist' }),
  flag('off', 'FETT263_TWIST_OFF_NO_POSTOFF', 'Skip the postoff', 'The postoff is the effect that plays after the blade has gone out.', {
    under: 'FETT263_TWIST_OFF',
    instead: true,
    conflicts: ['FETT263_TWIST_OFF'],
  }),
  flag('off', 'FETT263_HOLD_BUTTON_OFF', 'Hold to turn off', 'Hold power to turn the blade off, instead of a click.', { short: 'Hold power' }),
  flag('off', 'FETT263_BM_DISABLE_OFF_BUTTON', 'Not during Battle Mode', 'The power button can’t turn the blade off while Battle Mode is on, so a fight can’t end by accident.'),

  flag('fight', 'FETT263_BATTLE_MODE_START_ON', 'Start in Battle Mode', 'Each time the blade turns on, a hit becomes a lockup while the blades stay together. The buttons can leave Battle Mode.'),
  flag('fight', 'FETT263_BATTLE_MODE_ALWAYS_ON', 'And stay in it', 'You can’t leave Battle Mode, and the normal clash and stab are gone.', {
    under: 'FETT263_BATTLE_MODE_START_ON',
    instead: true,
    conflicts: ['FETT263_BATTLE_MODE_START_ON'],
  }),
  amount('fight', 'FETT263_BM_CLASH_DETECT', 'Battle Mode: clash or lockup', 'Hits softer than this give a normal clash, harder ones a lockup. At 0 every hit starts as a lockup.', [0, 0, 8, 1]),
  amount('fight', 'FETT263_LOCKUP_DELAY', 'Battle Mode: time until a lockup', 'How long the blades must stay together before a clash becomes a lockup.', [200, 50, 1000, 50, 'ms']),
  flag('fight', 'FETT263_HOLD_BUTTON_LOCKUP', 'Hold AUX for lockup', 'Holding AUX starts a lockup, without a hit. Battle Mode moves to AUX and a swing. Needs two buttons.', {
    conflicts: ['FETT263_SAVE_CHOREOGRAPHY'],
  }),
  flag('fight', 'FETT263_USE_BC_MELT_STAB', 'Melt without a button', 'Pushing the tip into something always melts. A thrust makes the stab effect.'),
  flag('fight', 'FETT263_CLASH_STRENGTH_SOUND', 'Clash sound by strength', 'A harder hit plays a clash sound with a higher number.'),
  amount('fight', 'FETT263_MAX_CLASH', 'Hardest clash', 'How hard you must hit for the last clash sound, in g.', [16, 8, 16, 1], {
    under: 'FETT263_CLASH_STRENGTH_SOUND',
    requiresAny: ['FETT263_CLASH_STRENGTH_SOUND'],
  }),
  flag('fight', 'FETT263_FORCE_PUSH', 'Force Push', 'Pushing the hilt sideways makes a force sound, in Battle Mode.'),
  flag('fight', 'FETT263_FORCE_PUSH_ALWAYS_ON', 'Also outside Battle Mode', 'Then it works whenever the blade is on.', {
    under: 'FETT263_FORCE_PUSH',
    instead: true,
    conflicts: ['FETT263_FORCE_PUSH'],
  }),
  pushLength('FETT263', ['FETT263_FORCE_PUSH', 'FETT263_FORCE_PUSH_ALWAYS_ON']),
  flag('fight', 'FETT263_SPIN_MODE', 'Spin Mode', 'With the blade off, hold power and swing. Clash, stab and lockup then stay quiet, for spins and flourishes.', {
    conflicts: ['FETT263_SAVE_CHOREOGRAPHY', 'FETT263_HOLD_BUTTON_LOCKUP'],
  }),
  flag('fight', 'FETT263_SAVE_CHOREOGRAPHY', 'Rehearsals', 'Record a sequence of clashes and lockups, and play it back.', { conflicts: ['FETT263_SPECIAL_ABILITIES'] }),

  flag('presets', 'FETT263_MULTI_PHASE', 'Change preset while the blade is on', 'Hold AUX and twist for the next one, hold power and twist for the one before. Fett263 calls it Multi-Phase.', {
    conflicts: ['FETT263_SPECIAL_ABILITIES'],
  }),
  flag('presets', 'FETT263_SPECIAL_ABILITIES', 'Special Abilities', 'Hold a button and turn the hilt for effects the blade style decides. Two Spells uses them.'),
  flag('presets', 'FETT263_QUICK_SELECT_ON_BOOT', 'Pick a preset at start', 'When the saber gets power, turn the hilt to choose a preset.'),

  flag('menus', 'FETT263_EDIT_MODE_MENU', 'Edit Mode', 'Change colors, styles and timing on the saber itself. Needs the menu sounds in the common folder on the card.'),
  flag('menus', 'FETT263_EDIT_SETTINGS_MENU', 'Settings menu', 'Only volume, tap sensitivity, blade length and brightness. Edit Mode already includes this.', {
    conflicts: ['FETT263_EDIT_MODE_MENU'],
  }),
  flag('menus', 'FETT263_SAY_COLOR_LIST', 'Say color names in Edit Mode', 'Needs the color name sounds on the card.'),
  flag('menus', 'FETT263_SAY_COLOR_LIST_CC', 'Say color names in Color Change', 'Needs the color name sounds on the card.'),
  flag('menus', 'FETT263_CIRCULAR_VOLUME_MENU', 'Round volume menu', 'After the loudest step comes the softest.'),
  flag('menus', 'FETT263_CIRCULAR_DIM_MENU', 'Round brightness menu', 'After the brightest step comes the dimmest.'),

  flag('sound', 'FETT263_SAY_BATTERY_PERCENT', 'Say battery in percent', 'The battery check speaks. Needs the number sounds on the card.'),
  flag('sound', 'FETT263_SAY_BATTERY_VOLTS', 'Say battery in volts', 'The battery check speaks. Needs the number sounds on the card.'),
  flag('sound', 'FETT263_BC_SAY_BATTERY_VOLTS_PERCENT', 'Say battery both ways', 'Volts when the hilt points down, percent otherwise.', {
    conflicts: ['FETT263_SAY_BATTERY_VOLTS', 'FETT263_SAY_BATTERY_PERCENT'],
  }),
  flag('sound', 'FETT263_QUOTE_PLAYER_START_ON', 'Quotes first', 'The force control plays quotes, the spoken lines of the font, until you switch it.'),
  flag('sound', 'FETT263_RANDOMIZE_QUOTE_PLAYER', 'Quotes in random order', 'Instead of one after the other.'),
  flag('sound', 'FETT263_DISABLE_QUOTE_PLAYER', 'No quotes', 'The force control only plays force sounds.', {
    conflicts: ['FETT263_QUOTE_PLAYER_START_ON', 'FETT263_RANDOMIZE_QUOTE_PLAYER'],
  }),
  flag('sound', 'FETT263_TRACK_PLAYER_NO_PROMPTS', 'Music player without voice', 'No spoken prompts while you choose music.'),
  flag('sound', 'FETT263_DUAL_MODE_SOUND', 'Two ignition sounds', 'Odd numbered sounds when the hilt points up, even ones when it points down.'),

  flag('less', 'FETT263_DISABLE_CHANGE_FONT', 'No font change', 'Removes the buttons that change the sound font.'),
  flag('less', 'FETT263_DISABLE_CHANGE_STYLE', 'No style change', 'Removes the buttons that change the blade style.'),
  flag('less', 'FETT263_DISABLE_COPY_PRESET', 'No preset copy', 'Removes the buttons that copy a preset.'),
  flag('less', 'FETT263_DISABLE_BM_TOGGLE', 'No Battle Mode button', 'Battle Mode then starts only with a gesture.'),
  flag('less', 'FETT263_DISABLE_MULTI_BLAST', 'No Multi-Blast', 'Removes the mode where each swing deflects a bolt.'),
  flag('less', 'FETT263_DISABLE_MULTI_BLAST_TOGGLE', 'No Multi-Blast button', 'Only a blade style can then start Multi-Blast.'),
];

/** SA22C and BC share these ways to turn on and off. */
const simpleGestures = (prefix: string, noBattle?: string): PropDefine[] => [
  flag('on', `${prefix}_SWING_ON`, `${SWING[0]} to turn on`, SWING[1], { short: SWING[0] }),
  swingSpeed(prefix, 'Lower is easier.', [`${prefix}_SWING_ON`]),
  ...([['TWIST', TWIST], ['STAB', STAB], ['THRUST', THRUST]] as const).map(([name, [gesture, about]]) =>
    flag('on', `${prefix}_${name}_ON`, `${gesture} to turn on`, about, { short: gesture })),
  flag('off', `${prefix}_TWIST_OFF`, 'Twist to turn off', 'Twisting the hilt back and forth turns the blade off.', { short: 'Twist' }),
  amount('fight', `${prefix}_LOCKUP_DELAY`, 'Battle Mode: time until a lockup', 'In Battle Mode a hit becomes a lockup by itself. This is how long the blades must stay together for it.', [200, 50, 1000, 50, 'ms'], noBattle ? { conflicts: [noBattle] } : {}),
];

const autoBattle = (define: string, prefix: string): PropDefine =>
  flag('on', define, 'Gestures start Battle Mode', 'Turning on with a gesture also starts Battle Mode, where a hit becomes a lockup while the blades stay together.', {
    requiresAny: ['SWING', 'TWIST', 'STAB', 'THRUST'].map((name) => `${prefix}_${name}_ON`),
  });

export const SA22C_DEFINES: PropDefine[] = [
  ...simpleGestures('SA22C'),
  autoBattle('GESTURE_AUTO_BATTLE_MODE', 'SA22C'),
  flag('fight', 'SA22C_NO_LOCKUP_HOLD', 'Lockup only on a hit', 'Hold AUX and hit something for a lockup. Multi-Blast becomes AUX and a swing.'),
  flag('fight', 'SA22C_FORCE_PUSH', 'Force Push', 'Pushing the hilt sideways makes a force sound, in Battle Mode.'),
  pushLength('SA22C', ['SA22C_FORCE_PUSH']),
  flag('sound', 'VOLUME_MENU_CYCLE', 'Round volume menu', 'After the loudest step comes the softest.'),
];

export const BC_DEFINES: PropDefine[] = [
  ...simpleGestures('BC', 'BC_NO_BM'),
  autoBattle('BC_GESTURE_AUTO_BATTLE_MODE', 'BC'),
  flag('fight', 'BC_NO_BM', 'No Battle Mode', 'Removes the mode where a hit becomes a lockup by itself.', { conflicts: ['BC_GESTURE_AUTO_BATTLE_MODE'] }),
  flag('fight', 'ENABLE_AUTO_SWING_BLAST', 'Swing after a blast', 'Swing within a second of a blast to deflect more. Stop swinging to end it.'),
  flag('fight', 'BC_FORCE_PUSH', 'Force Push', 'Pushing the hilt sideways makes a force sound.'),
  pushLength('BC', ['BC_FORCE_PUSH']),
  flag('sound', 'FEMALE_TALKIE_VOICE', 'Other built-in voice', 'A female voice for the spoken messages that need no sound files.'),
  flag('less', 'NO_VOLUME_MENU', 'No volume menu', 'Removes the volume menu.'),
];

export const CAIWYN_DEFINES: PropDefine[] = [
  flag('fight', 'CAIWYN_BUTTON_CLASH', 'Clash with the button', 'A click on power makes a clash without a hit. It replaces lightning block.'),
  flag('fight', 'CAIWYN_BUTTON_LOCKUP', 'Lockup with the button', 'Hold power for a lockup without a hit. It replaces lightning block.'),
  flag('sound', 'CAIWYN_SAVE_TRACKS', 'Remember the track', 'Each preset keeps the music you last chose for it.'),
  flag('sound', 'CAIWYN_SAVE_TRACK_MODE', 'Remember the play mode', 'Once, repeat one or repeat all is kept after a restart.'),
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
