import { describe, expect, it } from 'vitest';
import {
  FETT263_DEFINES,
  PROP_CATEGORY_LABELS,
  PROP_CATEGORY_ORDER,
  defineName,
  defineProblems,
  defineValue,
  formatDefine,
  getDefineEntry,
} from '@/lib/propDefineCatalog';
import { PROP_FILES } from '@/lib/propFiles';

const everything = PROP_FILES.flatMap((p) => p.defines);

describe('the catalog', () => {
  it('has each define once, in a category with a name', () => {
    expect(new Set(everything.map((d) => d.define)).size).toBe(everything.length);
    for (const d of everything) {
      expect(PROP_CATEGORY_ORDER, d.define).toContain(d.category);
      expect(PROP_CATEGORY_LABELS[d.category]).toBeTruthy();
      expect(d.label + d.description).not.toContain('—');
    }
  });

  it('only refers to switches of the same prop', () => {
    for (const { defines } of PROP_FILES) {
      const names = defines.map((d) => d.define);
      for (const d of defines) for (const other of [...(d.requiresAny ?? []), ...(d.conflicts ?? [])]) expect(names, d.define).toContain(other);
    }
  });

  it('gives every number a sensible range', () => {
    for (const d of everything.filter((e) => e.type === 'number')) {
      expect(d.min!, d.define).toBeLessThan(d.max!);
      expect(d.defaultValue!).toBeGreaterThanOrEqual(d.min!);
      expect(d.defaultValue!).toBeLessThanOrEqual(d.max!);
    }
  });

  it('leaves out names that ProffieOS 7.12 does not have', () => {
    for (const name of ['BATTLE_MODE', 'BLADE_DETECT_PIN', 'HOLD_ENTRY_PLAYER', 'QUOTE_PLAYER', 'SAVE_GESTURE', 'SAY_BATTERY', 'TRACK_PLAYER']) {
      expect(FETT263_DEFINES.map((d) => d.define)).not.toContain(`FETT263_${name}`);
    }
  });
});

describe('rules', () => {
  it('No Battle Mode goes with its gesture, not instead of it', () => {
    expect(defineProblems('FETT263_SWING_ON_NO_BM', ['FETT263_SWING_ON_NO_BM', 'FETT263_SWING_ON'])).toEqual({ needsOneOf: [], conflictsWith: [] });
    expect(defineProblems('FETT263_SWING_ON_NO_BM', ['FETT263_SWING_ON_NO_BM']).needsOneOf).toEqual(['FETT263_SWING_ON', 'FETT263_SWING_ON_PREON']);
  });

  it('counts what the saber’s own setup turns on', () => {
    expect(defineProblems('FETT263_SWING_ON_SPEED', ['FETT263_SWING_ON_SPEED'], ['FETT263_SWING_ON']).needsOneOf).toEqual([]);
  });

  it('sees a conflict from both sides', () => {
    const on = ['FETT263_FORCE_PUSH', 'FETT263_FORCE_PUSH_ALWAYS_ON'];
    expect(defineProblems(on[0]!, on).conflictsWith).toEqual([on[1]]);
    expect(defineProblems(on[1]!, on).conflictsWith).toEqual([on[0]]);
  });
});

describe('defines as text', () => {
  it('splits a name and its value', () => {
    expect([defineName(' FETT263_SWING_ON_SPEED 300 '), defineValue(' FETT263_SWING_ON_SPEED 300 ')]).toEqual(['FETT263_SWING_ON_SPEED', 300]);
    expect(defineValue('FETT263_SWING_ON')).toBeUndefined();
    expect(getDefineEntry('NOPE')).toBeUndefined();
  });

  it('always writes a number, inside its range', () => {
    expect(formatDefine('FETT263_SWING_ON_SPEED')).toBe('FETT263_SWING_ON_SPEED 250');
    expect(formatDefine('FETT263_MAX_CLASH', 99)).toBe('FETT263_MAX_CLASH 16');
    expect(formatDefine('FETT263_SWING_ON')).toBe('FETT263_SWING_ON');
  });
});
