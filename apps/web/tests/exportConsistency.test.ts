// config.h and the files around it must describe the same saber: same
// hardware whichever panel exports it, one style per blade, and the same
// font name in config.h as on the folder.

import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { ALL_PROFILES } from '@kyberstation/hardware-profiles';
import { buildChassisConfigFile, configPreset, type ChassisConfigSource } from '@/lib/chassisConfig';
import { resolveExportFont } from '@/lib/fontNames';
import { CANONICAL_DEFAULT_CONFIG as config } from '@/lib/sharePack/kyberGlyph';
import { exportMultiPresetZip, type BoardId } from '@/lib/zipExporter';

async function exportZip(
  fontNames: Array<string | undefined>,
  extra: { boardId?: BoardId; chassis?: ChassisConfigSource; foldersOnCard?: string[] } = {},
) {
  const blob = await exportMultiPresetZip({
    boardId: 'proffie',
    presets: fontNames.map((fontName, i) => ({ name: `P${i}`, config, fontName })),
    ...extra,
  });
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  return {
    text: (name: string) => zip.file(name)!.async('string'),
    folders: Object.values(zip.files).filter((f) => f.dir).map((f) => f.name.replace(/\/$/, '')),
  };
}

const stylesIn = (configH: string) => (configH.match(/StylePtr</g) ?? []).length;
const numBlades = (configH: string) => Number(/#define NUM_BLADES (\d+)/.exec(configH)![1]);

describe('config.h hardware section', () => {
  it.each(ALL_PROFILES.map((p) => [p.id, p] as const))(
    '%s: the exporter matches CodeOutput and has one style per blade',
    async (id, profile) => {
      const chassis = { hardwareProfileId: id, editMode: true };
      const configH = await (await exportZip(['jedi', 'sith'], { chassis })).text('config.h');
      expect(configH).toBe(
        buildChassisConfigFile(chassis, [
          configPreset(config, { fontName: 'jedi', presetName: 'P0' }, true),
          configPreset(config, { fontName: 'sith', presetName: 'P1' }, true),
        ]),
      );
      expect(numBlades(configH)).toBe(profile.numBlades);
      expect(stylesIn(configH)).toBe(2 * profile.numBlades);
    },
  );

  it('custom paste: keeps the pasted hardware and pads to its NUM_BLADES', async () => {
    const customPasteConfig = [
      '#ifdef CONFIG_TOP',
      '// #define NUM_BLADES 1',
      '#define NUM_BLADES 3',
      '#endif',
      'Preset presets[] = {',
      '};',
      '// vendor tail',
    ].join('\n');
    const { text } = await exportZip(['jedi'], {
      chassis: { hardwareProfileId: 'custom-paste', customPasteConfig },
    });
    const configH = await text('config.h');
    expect(configH).toContain('// vendor tail');
    expect(stylesIn(configH)).toBe(3);
  });

  it('no chassis: still uses the chosen tap sensitivity', async () => {
    const configH = await (await exportZip(['jedi'], { chassis: { tapThresholdG: 2.25 } })).text('config.h');
    expect(configH).toContain('#define CLASH_THRESHOLD_G 2.25\n');
  });

  it('no chassis: keeps the generic single-blade config', async () => {
    const configH = await (await exportZip(['jedi'], { chassis: {} })).text('config.h');
    expect(numBlades(configH)).toBe(1);
    expect(stylesIn(configH)).toBe(1);
  });
});

describe('font names', () => {
  it.each([
    ['Dark Sith', 'Dark_Sith'],
    ['SmthJedi', 'SmthJedi'],
    ['', 'font1'],
    [undefined, 'font1'],
  ])('%j is the same in config.h and on the folder', async (fontName, expected) => {
    const { text, folders } = await exportZip([fontName]);
    expect(await text('config.h')).toContain(`{ "${expected}",`);
    expect(folders).toEqual([expected]);
  });

  it('keeps a ProffieOS search path and makes a folder for its first entry', async () => {
    const { text, folders } = await exportZip(['Graflex;common']);
    expect(await text('config.h')).toContain('{ "Graflex;common",');
    expect(folders).toEqual(['Graflex']);
  });

  it('a font already on the card keeps its own name and gets no placeholder', async () => {
    const { text, folders } = await exportZip(['dark sith', 'New One'], { foldersOnCard: ['Dark Sith'] });
    const configH = await text('config.h');
    expect(configH).toContain('{ "Dark Sith",');
    expect(configH).toContain('{ "New_One",');
    expect(folders).toEqual(['New_One']);
  });

  it('runtime presets name the folder already on the card, with a fallback when empty', async () => {
    const { text, folders } = await exportZip(['Dark Sith', ''], { boardId: 'proffie_runtime' });
    const ini = await text('presets.ini');
    expect(ini).toContain('font=Dark Sith\n');
    expect(ini).toContain('font=font2\ntrack=tracks/font2.wav\n');
    expect(folders).toEqual([]);
  });

  it('resolveExportFont never returns a path', () => {
    expect(resolveExportFont('../../x', 0).folder).toBe('______x');
  });
});
