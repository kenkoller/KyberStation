// What KyberStation exports, it can read back without losing anything.

import { describe, expect, it } from 'vitest';
import { readDesigns, splicePresetsIntoConfig } from '@kyberstation/codegen';
import { ALL_PROFILES } from '@kyberstation/hardware-profiles';
import { ALL_PRESETS } from '@kyberstation/presets';
import { buildChassisConfigFile, configPreset } from '@/lib/chassisConfig';
import { extractPresets } from '@/lib/import/configShapeDetect';
import { savedDesignFor } from '@/lib/import/savedDesign';
import { presetBladeConfig } from './presetRenderHarness';

const configs = ALL_PRESETS.map((preset) => presetBladeConfig(preset));
const entries = configs.map((config, i) => configPreset(config, { fontName: `font${i}`, presetName: `Preset ${i}` }));

function reimport(configH: string) {
  const designs = readDesigns(configH);
  return extractPresets(designs.code).map((p) => ({ name: p.displayLabel, design: savedDesignFor(designs, p.styleBlock) }));
}

describe('pasting an exported config.h back in', () => {
  it.each(ALL_PROFILES.map((p) => p.id).filter((id) => id !== 'custom-paste'))(
    'restores every preset for %s',
    (hardwareProfileId) => {
      const file = buildChassisConfigFile({ hardwareProfileId }, entries)!;
      const back = reimport(file);
      expect(back.map((p) => p.name)).toEqual(entries.map((e) => e.presetName));
      expect(back.map((p) => p.design)).toEqual(configs);
    },
  );

  it('works inside a factory config too', () => {
    const factory = '#ifdef CONFIG_PRESETS\nPreset presets[] = {\n  { "a", "b", StylePtr<Red>(), "c" },\n};\n#endif';
    expect(reimport(splicePresetsIntoConfig(factory, entries.slice(0, 3))).map((p) => p.design)).toEqual(configs.slice(0, 3));
  });

  it('falls back to the code once it was edited', () => {
    const edited = entries[0]!.styleCodes[0]!.replace(/Rgb<\d+/, 'Rgb<77');
    expect(savedDesignFor(readDesigns(`${edited}\n${entries[0]!.design}`), edited)).toBeNull();
  });
});
