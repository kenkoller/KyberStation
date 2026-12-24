// ─── What each prop file can send to a style, and how ───

import { describe, expect, it } from 'vitest';
import type { PropFileEvent } from '@kyberstation/engine';
import { ROUTE_EVENTS } from '@kyberstation/codegen';
import { getDefineEntry } from '../../lib/propDefineCatalog';
import { PROP_FILE_PROFILES, propEvents } from '../../lib/propFileProfiles';
import { PROP_FILES, type PropFileId } from '../../lib/propFiles';

/** What a row of the button table says when it raises the effect of an event. */
const IN_TABLE: Partial<Record<PropFileEvent, RegExp>> = {
  click: /^Blast\b/,
  'double-click': /^Blast\b/,
  'triple-click': /^Blast\b/,
  'long-press': /^Force\b/,
  hold: /^Lockup\b/,
  'click-and-hold': /^Lightning block\b/,
  'held-plus-other-click': /^Lightning block\b/,
  stab: /^Stab effect\b/,
  thrust: /^Stab effect\b/,
};
const PROPS = PROP_FILES.map((p) => [p.id, p] as const);
const ids = (id: PropFileId, ...defines: string[]) => propEvents(id, defines).map((e) => e.id);
const how = (id: PropFileId, event: PropFileEvent, ...defines: string[]) =>
  propEvents(id, defines).find((e) => e.id === event)?.how;

describe.each(PROPS)('%s', (id, prop) => {
  const switches = Object.keys(PROP_FILE_PROFILES[id].switches ?? {});

  it('says the same as the table of what the buttons do', () => {
    const offered = propEvents(id);
    for (const [event, effect] of Object.entries(IN_TABLE)) {
      const rows = prop.actions[2].filter(([, , on]) => effect.test(on));
      const same = offered.filter((e) => ROUTE_EVENTS[e.id] === ROUTE_EVENTS[event]);
      expect(same, `${event}: ${rows.length} rows in the table`).toHaveLength(rows.length > 0 ? 1 : 0);
      for (const e of same) {
        expect(rows.some(([input]) => e.how.startsWith(input)) || /^Click \w+ (twice|three times)/.test(e.how), e.how).toBe(true);
      }
    }
  });

  it('offers each signal once, whatever the switches', () => {
    for (const defines of [[], switches, ...switches.map((name) => [name])]) {
      const signals = propEvents(id, defines).map((e) => ROUTE_EVENTS[e.id]);
      expect(signals).not.toContain(undefined);
      expect(new Set(signals).size, defines.join()).toBe(signals.length);
    }
  });

  it('always has the motions a style reads by itself', () => {
    expect(ids(id, ...switches)).toEqual(expect.arrayContaining(['swing', 'twist', 'shake']));
  });

  it('only follows switches this prop has, and each one changes something', () => {
    for (const name of switches) {
      expect(prop.defines, name).toContain(getDefineEntry(name));
      expect(propEvents(id, [name]), name).not.toEqual(propEvents(id));
    }
  });

  it('is written in plain sentences', () => {
    for (const defines of [[], ...switches.map((name) => [name])]) {
      for (const e of propEvents(id, defines)) expect(e.how).toMatch(/^[A-Z][^—]*\.$/);
    }
  });
});

describe('what differs between props', () => {
  it('Caiwyn has no Force, and its button switches take the lightning block', () => {
    expect(ids('caiwyn')).not.toContain('long-press');
    expect(ids('caiwyn')).toContain('click-and-hold');
    expect(ids('caiwyn', 'CAIWYN_BUTTON_CLASH')).not.toContain('click-and-hold');
    expect(ids('caiwyn', 'CAIWYN_BUTTON_LOCKUP')).not.toContain('click-and-hold');
    expect(how('caiwyn', 'hold', 'CAIWYN_BUTTON_LOCKUP')).toMatch(/^Press power/);
  });

  it('Shtok makes Force with a click, and warns that a twist turns it off', () => {
    expect(how('shtok', 'long-press')).toBe('Click power.');
    expect(how('shtok', 'twist')).toMatch(/turns the blade off, unless/);
  });

  it('a stab melts with BC, so its stab effect comes from a thrust', () => {
    expect(ids('bc')).toContain('thrust');
    expect(ids('bc')).not.toContain('stab');
    expect(ids('fett263')).toContain('stab');
    expect(ids('fett263', 'FETT263_USE_BC_MELT_STAB')).toContain('thrust');
    expect(ids('fett263', 'FETT263_BATTLE_MODE_ALWAYS_ON')).not.toContain('stab');
  });

  it('SA22C and BC count fast clicks as one block', () => {
    for (const id of ['sa22c', 'bc'] as const) expect(how(id, 'double-click')).toMatch(/Faster clicks count as one/);
    for (const id of ['fett263', 'shtok', 'caiwyn', 'default'] as const) expect(how(id, 'double-click')).toMatch(/within a second/);
  });

  it('reads the name of a switch that has a value', () => {
    expect(propEvents('fett263', ['FETT263_SWING_ON_SPEED 400', 'FETT263_HOLD_BUTTON_LOCKUP']).find((e) => e.id === 'hold')!.how).toMatch(/^Keep holding AUX/);
  });
});
