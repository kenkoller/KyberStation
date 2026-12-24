import { describe, expect, it } from 'vitest';
import { all as allProfiles, byId } from '@kyberstation/hardware-profiles';
import { buildChassisConfigFile, configPreset } from '@/lib/chassisConfig';
import { PROP_FILES, propWarnings, resolveProp } from '@/lib/propFiles';
import { DEFAULT_CONFIG } from '@/stores/bladeStore';

const BT = '89sabers-v3.9-bt';
const preset = (style = 'stable') => configPreset({ ...DEFAULT_CONFIG, style }, { fontName: 'font', presetName: style });
const file = (source: Parameters<typeof buildChassisConfigFile>[0], style?: string) => buildChassisConfigFile(source, [preset(style)])!;
const definesOf = (config: string) => [...config.matchAll(/^#define (\S+)/gm)].map((m) => m[1]!);

describe('the prop file in config.h', () => {
  it('is the profile’s own until the user picks one', () => {
    for (const profile of allProfiles()) {
      expect(file({ hardwareProfileId: profile.id })).toContain(`#include "../props/${profile.propFile}"`);
      expect(resolveProp({}, profile)).toMatchObject({ header: profile.propFile, defines: profile.propDefines, notes: [] });
    }
  });

  it.each(PROP_FILES.map((p) => [p.id, p] as const))('%s: reaches the file, with only its own defines', (id, prop) => {
    const everything = PROP_FILES.flatMap((p) => p.defines.map((d) => d.define));
    const config = file({ hardwareProfileId: BT, propFileId: id, gestureDefines: everything, editMode: true });
    expect(config).toContain(`#include "../props/${prop.header}"`);
    const foreign = PROP_FILES.filter((p) => p !== prop).flatMap((p) => p.defines.map((d) => d.define));
    expect(definesOf(config).filter((d) => foreign.includes(d))).toEqual([]);
    // The board's own setup stays.
    expect(config).toContain('#define DISABLE_DIAGNOSTIC_COMMANDS');
    expect(config).toContain('#define ENABLE_SERIAL');
    expect(config.includes('FETT263_')).toBe(id === 'fett263');
  });

  it('writes a define once, and the user’s value wins', () => {
    const config = file({ hardwareProfileId: BT, gestureDefines: ['FETT263_SWING_ON_SPEED 300', 'FETT263_TWIST_ON'] });
    expect(config).toContain('#define FETT263_SWING_ON_SPEED 300');
    expect(config).not.toContain('SWING_ON_SPEED 500');
    expect(definesOf(config).filter((d) => d === 'FETT263_TWIST_ON')).toHaveLength(1);
  });

  it('leaves out what the prop refuses to build, and says so in the file', () => {
    const config = file({ hardwareProfileId: BT, gestureDefines: ['FETT263_BATTLE_MODE_START_ON', 'FETT263_BATTLE_MODE_ALWAYS_ON', 'FETT263_SWING_ON_PREON'] });
    const defines = definesOf(config);
    expect(defines).toContain('FETT263_BATTLE_MODE_ALWAYS_ON');
    for (const gone of ['FETT263_BATTLE_MODE_START_ON', 'FETT263_SWING_ON', 'FETT263_SWING_ON_NO_BM']) expect(defines).not.toContain(gone);
    expect(config).toContain("// FETT263_SWING_ON is left out: it can't be combined with FETT263_SWING_ON_PREON.");
  });

  it('drops switches from old designs that ProffieOS never had', () => {
    expect(resolveProp({ gestureDefines: ['FETT263_BATTLE_MODE', 'FETT263_QUOTE_PLAYER', 'FETT263_FORCE_PUSH'] }).defines).toEqual(['FETT263_FORCE_PUSH']);
  });

  it('adds Edit Mode only to the prop that has it', () => {
    expect(file({ hardwareProfileId: '89sabers-v3.9', editMode: true })).toContain('FETT263_EDIT_MODE_MENU');
    const other = file({ hardwareProfileId: '89sabers-v3.9', editMode: true, propFileId: 'bc' });
    expect(other).not.toContain('EDIT_MODE');
    expect(other).not.toContain('ENABLE_ALL_EDIT_OPTIONS');
  });

  it('never touches a pasted config.h', () => {
    const pasted = file({ hardwareProfileId: 'stock-proffieboard-v3' });
    const source = { hardwareProfileId: 'custom-paste', customPasteConfig: pasted };
    expect(file({ ...source, propFileId: 'bc', gestureDefines: ['BC_SWING_ON'] })).toBe(file(source));
  });

  it('says in the file that Two Spells needs another prop', () => {
    expect(file({ hardwareProfileId: BT, propFileId: 'sa22c' }, 'twoSpells')).toMatch(/\/\/ A preset here needs FETT263_SPECIAL_ABILITIES of the Fett263 prop/);
  });
});

describe('prop warnings', () => {
  const two = { ...DEFAULT_CONFIG, style: 'twoSpells' };

  it('says nothing for a normal choice', () => {
    for (const { id } of PROP_FILES) expect(propWarnings({ propFileId: id }, BT, [DEFAULT_CONFIG])).toEqual([]);
    expect(propWarnings({}, BT, [two])).toEqual([]);
  });

  it('says that Sabertrio needs its own prop', () => {
    const vendor = byId('sabertrio-standard')!.propFile;
    expect(propWarnings({}, 'sabertrio-standard', [])[0]).toMatch(new RegExp(`needs its own prop file, ${vendor}`));
    expect(propWarnings({ propFileId: 'bc' }, 'sabertrio-standard', [])[0]).toMatch(/made for its own prop file/);
  });

  it('says that Two Spells won’t work, and that a pasted file stays as it is', () => {
    expect(propWarnings({ propFileId: 'bc' }, BT, [DEFAULT_CONFIG, two])[0]).toMatch(/Two Spells, .* need the Fett263 prop/);
    expect(propWarnings({ propFileId: 'bc' }, 'custom-paste', [two])).toHaveLength(1);
    expect(propWarnings({}, 'custom-paste', [two])).toEqual([]);
  });
});

describe('the button maps', () => {
  it.each(PROP_FILES.map((p) => [p.id, p] as const))('%s: each press is listed once and does something', (_, { actions }) => {
    for (const rows of [actions[1], actions[2]]) {
      if (!rows) continue;
      expect(new Set(rows.map(([input]) => input)).size).toBe(rows.length);
      for (const [input, off, on] of rows) expect(off + on, input).not.toBe('');
      // The basics everyone looks for.
      const all = rows.flatMap(([, off, on]) => [off, on]).join('\n');
      for (const word of ['Turn on', 'Turn off', 'Next preset', 'Lockup', 'Melt', 'Change color']) expect(all.toLowerCase(), word).toContain(word.toLowerCase());
    }
  });

  it('a click on power turns a Fett263 blade off, and AUX is the blast', () => {
    const rows = PROP_FILES.find((p) => p.id === 'fett263')!.actions[2];
    expect(rows).toContainEqual(['Click power', 'Turn on', 'Turn off']);
    expect(rows.find(([input]) => input === 'Click AUX')![2]).toBe('Blast');
  });
});
