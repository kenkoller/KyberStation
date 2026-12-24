// ─── Which events each prop file can send to a blade style ───
//
// A style on the saber sees effects and motion, not buttons. So a route
// "from a click" really waits for the effect that this prop raises on that
// click (`ROUTE_EVENTS` in codegen says which). This file knows, for every
// prop, which of those effects the user can set off and how.
//
// Read from the code of ProffieOS 7.12, for two buttons and the blade on.
// `propFiles.ts` lists everything the buttons do; `propFileProfiles.test.ts`
// checks that the two agree.

import type { PropFileEvent } from '@kyberstation/engine';
import { ROUTE_EVENTS } from '@kyberstation/codegen';
import { defineName } from './propDefineCatalog';
import type { PropFileId } from './propFiles';

type HowTo = Partial<Record<PropFileEvent, string>>;

export interface PropFileProfile {
  /** How to set each event off. An event that isn't here never comes. */
  events: HowTo;
  /** Switches of the prop that change this. Null: the event no longer comes. */
  switches?: Readonly<Record<string, Partial<Record<PropFileEvent, string | null>>>>;
}

/** The style reads these from the motion sensor itself, whatever the prop does. */
const FROM_MOTION = ['swing', 'twist', 'shake'] as const;

const BLOCKS_BY_CLICK: HowTo = {
  click: 'Click AUX.',
  'double-click': 'Click AUX twice within a second.',
  'triple-click': 'Click AUX three times, each within a second of the last.',
};
/** These props wait to see if another click follows, and then block once. */
const blocksBySlowClick = (button: string): HowTo => ({
  click: `Click ${button}.`,
  'double-click': `Click ${button} twice, half a second apart. Faster clicks count as one.`,
  'triple-click': `Click ${button} three times, half a second apart. Faster clicks count as one.`,
});

const ALL_LOCKUPS = 'Drag, melt and lightning block count too.';
const STAB_OR_MELT = 'Stab something without holding a button. In Battle Mode that melts instead.';
const TWIST_TURNS_OFF = { twist: 'Twist the hilt quickly. Back and forth turns the blade off.' };

export const PROP_FILE_PROFILES: Readonly<Record<PropFileId, PropFileProfile>> = {
  fett263: {
    events: {
      ...BLOCKS_BY_CLICK,
      'long-press': 'Hold power 1 s, then let go, not pointing up. Pointing straight down switches to quotes and back.',
      hold: `Hold power and hit, or hold AUX and hit. ${ALL_LOCKUPS}`,
      'held-plus-other-click': 'Hold power, click AUX.',
      stab: STAB_OR_MELT,
    },
    switches: {
      FETT263_HOLD_BUTTON_LOCKUP: { hold: `Keep holding AUX, or hold power and hit. ${ALL_LOCKUPS}` },
      FETT263_BATTLE_MODE_ALWAYS_ON: { stab: null },
      FETT263_USE_BC_MELT_STAB: { stab: null, thrust: 'Thrust forward without hitting anything.' },
      FETT263_QUOTE_PLAYER_START_ON: {
        'long-press': 'Hold power 1 s, then let go, not pointing up. Quotes come first: do it once pointing straight down to switch.',
      },
      FETT263_DISABLE_QUOTE_PLAYER: { 'long-press': 'Hold power 1 s, then let go, not pointing up.' },
      FETT263_TWIST_OFF: TWIST_TURNS_OFF,
      FETT263_TWIST_OFF_NO_POSTOFF: TWIST_TURNS_OFF,
    },
  },
  sa22c: {
    events: {
      ...blocksBySlowClick('AUX'),
      'long-press': 'Double-click power.',
      hold: `Keep holding AUX. In Battle Mode, hit something instead. ${ALL_LOCKUPS}`,
      'click-and-hold': 'Double-click and hold power. Not in Battle Mode.',
      stab: STAB_OR_MELT,
    },
    switches: {
      SA22C_NO_LOCKUP_HOLD: { hold: `Hold AUX and hit. ${ALL_LOCKUPS}` },
      SA22C_TWIST_OFF: TWIST_TURNS_OFF,
    },
  },
  bc: {
    events: {
      ...blocksBySlowClick('power'),
      'long-press': 'Hold power and twist, not pointing up or down.',
      hold: `Hold AUX and hit. ${ALL_LOCKUPS}`,
      'click-and-hold': 'Click, then hold power.',
      // Stabbing something always melts here.
      thrust: 'Thrust forward without hitting anything.',
    },
    switches: { BC_TWIST_OFF: TWIST_TURNS_OFF },
  },
  shtok: {
    events: {
      ...BLOCKS_BY_CLICK,
      'long-press': 'Click power.',
      hold: `Keep holding AUX. ${ALL_LOCKUPS}`,
      'held-plus-other-click': 'Hold power, click AUX.',
      stab: STAB_OR_MELT,
      twist: 'Twist the hilt quickly. Back and forth turns the blade off, unless it points up.',
    },
  },
  caiwyn: {
    // No Force: this prop never raises that effect.
    events: {
      ...BLOCKS_BY_CLICK,
      hold: `Hold AUX and hit. ${ALL_LOCKUPS}`,
      'click-and-hold': 'Press power. It lasts until you let go.',
      stab: 'Stab something without holding a button.',
    },
    switches: {
      CAIWYN_BUTTON_CLASH: { 'click-and-hold': null },
      CAIWYN_BUTTON_LOCKUP: { 'click-and-hold': null, hold: `Press power, or hold AUX and hit. ${ALL_LOCKUPS}` },
    },
  },
  default: {
    events: {
      ...BLOCKS_BY_CLICK,
      'long-press': 'Hold power, then let go.',
      hold: `Hold power and hit, or hold AUX and hit. ${ALL_LOCKUPS}`,
      'held-plus-other-click': 'Hold power, click AUX.',
      stab: 'Stab something without holding a button.',
    },
  },
};

export interface PropEvent {
  id: PropFileEvent;
  category: 'button' | 'gesture';
  how: string;
}

const ORDER: ReadonlyArray<readonly [PropFileEvent, PropEvent['category']]> = [
  ['click', 'button'],
  ['double-click', 'button'],
  ['triple-click', 'button'],
  ['long-press', 'button'],
  ['hold', 'button'],
  ['click-and-hold', 'button'],
  ['held-plus-other-click', 'button'],
  ['stab', 'gesture'],
  ['thrust', 'gesture'],
  ['swing', 'gesture'],
  ['twist', 'gesture'],
  ['shake', 'gesture'],
];

/** What this prop can set off, with these defines in config.h. */
export function propEvents(id: PropFileId, defines: readonly string[] = []): PropEvent[] {
  const { events, switches = {} } = PROP_FILE_PROFILES[id];
  const how: Partial<Record<PropFileEvent, string | null>> = {
    ...Object.fromEntries(FROM_MOTION.map((event) => [event, ROUTE_EVENTS[event]!.says])),
    ...events,
  };
  const names = defines.map(defineName);
  for (const [name, changes] of Object.entries(switches)) if (names.includes(name)) Object.assign(how, changes);
  return ORDER.flatMap(([event, category]) => {
    const text = how[event];
    return text ? [{ id: event, category, how: text }] : [];
  });
}
