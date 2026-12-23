// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ALL_PROFILES } from '@kyberstation/hardware-profiles';
import { TapSensitivity } from '@/components/editor/output/TapSensitivity';
import { buildChassisConfigFile, configPreset } from '@/lib/chassisConfig';
import { CANONICAL_DEFAULT_CONFIG as config } from '@/lib/sharePack/kyberGlyph';
import { parseTapThreshold, setTapThresholdInConfig } from '@/lib/tapSensitivity';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

const thresholds = (configH: string) =>
  [...configH.matchAll(/#define CLASH_THRESHOLD_G (\S+)/g)].map((m) => Number(m[1]));
const presets = [configPreset(config, { fontName: 'jedi', presetName: 'P' })];
const store = () => useSaberProfileStore.getState();

beforeEach(() => {
  localStorage.clear();
  useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
});
afterEach(cleanup);

describe('tap sensitivity in config.h', () => {
  it.each(ALL_PROFILES.map((p) => [p.id, p.clashThresholdG] as const))(
    '%s: uses the chosen value, or the chassis default',
    (hardwareProfileId, fallback) => {
      expect(thresholds(buildChassisConfigFile({ hardwareProfileId }, presets)!)).toEqual([fallback]);
      expect(
        thresholds(buildChassisConfigFile({ hardwareProfileId, tapThresholdG: 2.25 }, presets)!),
      ).toEqual([2.25]);
    },
  );

  it('changes only that line of a pasted config, and only when asked', () => {
    const pasted = '#ifdef CONFIG_TOP\n#define CLASH_THRESHOLD_G 4.5 // vendor\n#endif\n';
    expect(setTapThresholdInConfig(pasted, 3)).toBe(pasted.replace('4.5', '3'));
    expect(setTapThresholdInConfig('#ifdef CONFIG_TOP\n#endif\n', 3)).toBe(
      '#ifdef CONFIG_TOP\n#define CLASH_THRESHOLD_G 3\n#endif\n',
    );
    const customPasteConfig = `${pasted}Preset presets[] = {\n};\n`;
    const source = { hardwareProfileId: 'custom-paste', customPasteConfig };
    expect(thresholds(buildChassisConfigFile(source, presets)!)).toEqual([4.5]);
    expect(thresholds(buildChassisConfigFile({ ...source, tapThresholdG: 3 }, presets)!)).toEqual([3]);
  });
});

describe('tap sensitivity control', () => {
  it('needs a saber to save to', () => {
    render(<TapSensitivity id="tap" />);
    expect((screen.getByRole('slider') as HTMLInputElement).disabled).toBe(true);
  });

  it('starts at the chassis value, saves a choice, and can go back', () => {
    store().assignChassis('89sabers-v3.9', 'Mine');
    render(<TapSensitivity id="tap" />);
    const slider = screen.getByRole('slider') as HTMLInputElement;
    expect(slider.value).toBe('4.5');

    fireEvent.change(slider, { target: { value: '3' } });
    expect(store().getActiveProfile()?.tapThresholdG).toBe(3);

    fireEvent.click(screen.getByRole('button', { name: /use the default/i }));
    expect(store().getActiveProfile()?.tapThresholdG).toBeUndefined();
    expect(slider.value).toBe('4.5');
  });

  it('travels with an exported saber profile, and bad values are dropped', () => {
    const { id } = store().assignChassis('89sabers-v3.9', 'Mine');
    store().updateProfile(id, { tapThresholdG: 2.5 });
    expect(store().importProfile(store().exportProfile(id)!)?.tapThresholdG).toBe(2.5);
    for (const bad of [0, -1, 99, NaN, '3', null]) expect(parseTapThreshold(bad)).toBeUndefined();
  });
});
