// What KyberStation exports, it can read back without losing anything.

import { describe, expect, it } from 'vitest';
import { readDesigns, splicePresetsIntoConfig } from '@kyberstation/codegen';
import { ALL_PROFILES } from '@kyberstation/hardware-profiles';
import { ALL_PRESETS } from '@kyberstation/presets';
import { buildChassisConfigFile, configPreset } from '@/lib/chassisConfig';
import { extractPresets, styleOnly } from '@/lib/import/configShapeDetect';
import { savedDesignFor } from '@/lib/import/savedDesign';
import { presetBladeConfig } from './presetRenderHarness';

const configs = ALL_PRESETS.map((preset) => presetBladeConfig(preset));
const entries = configs.map((config, i) => configPreset(config, { fontName: `font${i}`, presetName: `Preset ${i}` }));

function reimport(configH: string) {
  const designs = readDesigns(configH);
  return extractPresets(designs.code).map((p) => ({ name: p.displayLabel, code: p.styleBlock, design: savedDesignFor(designs, p.styleBlock) }));
}

describe('pasting an exported config.h back in', () => {
  it.each(ALL_PROFILES.map((p) => p.id).filter((id) => id !== 'custom-paste'))(
    'restores every preset for %s',
    (hardwareProfileId) => {
      const file = buildChassisConfigFile({ hardwareProfileId }, entries)!;
      const back = reimport(file);
      expect(back.map((p) => p.name)).toEqual(entries.map((e) => e.presetName));
      // A design written as code has no saved settings: the code is the design.
      expect(back.map((p) => p.design)).toEqual(configs.map((c) => (c.importedRawCode ? null : c)));
      const bare = (code: string) => code.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '').replace(/\s+/g, '');
      configs.forEach((c, i) => c.importedRawCode && expect(bare(back[i]!.code)).toContain(bare(c.importedRawCode)));
    },
  );

  it('works inside a factory config too', () => {
    const factory = '#ifdef CONFIG_PRESETS\nPreset presets[] = {\n  { "a", "b", StylePtr<Red>(), "c" },\n};\n#endif';
    expect(reimport(splicePresetsIntoConfig(factory, entries.slice(0, 3))).map((p) => p.design)).toEqual(configs.slice(0, 3));
  });

  it('keeps only the style of a config.h with one preset, so the next export is one config', () => {
    const file = buildChassisConfigFile({ hardwareProfileId: 'stock-proffieboard-v3' }, entries.slice(0, 1))!;
    const importedRawCode = styleOnly(readDesigns(file).code);
    const again = buildChassisConfigFile({ hardwareProfileId: 'stock-proffieboard-v3' }, [
      configPreset({ ...configs[0]!, importedRawCode }, { fontName: 'a', presetName: 'b' }),
    ])!;
    expect(again.match(/#ifdef CONFIG_TOP/g)).toHaveLength(1);
    expect(again).toContain(importedRawCode.trim().split('\n')[0]);
    expect(styleOnly('StylePtr<Red>()')).toBe('StylePtr<Red>()');
  });

  it('falls back to the code once it was edited', () => {
    const edited = entries[0]!.styleCodes[0]!.replace(/Rgb<\d+/, 'Rgb<77');
    expect(savedDesignFor(readDesigns(`${edited}\n${entries[0]!.design}`), edited)).toBeNull();
  });
});
