// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { decodeBMP, encodeBMP } from '@kyberstation/engine';
import { OLEDEditor } from '@/components/editor/OLEDEditor';
import { buildChassisConfigFile } from '@/lib/chassisConfig';
import { decodeScreenImage, emptyPixels, encodeScreenImage, packPixels, unpackPixels, SCREEN_IMAGES } from '@/lib/screenImages';
import { useFontExtrasStore } from '@/stores/fontExtrasStore';

const dots = (...lit: Array<[number, number]>) => {
  const pixels = emptyPixels();
  for (const [x, y] of lit) pixels[y][x] = true;
  return pixels;
};

describe('screen pictures', () => {
  it('are written the way ProffieOS shows them: bit 0 is a lit dot', () => {
    // display/monoframe.h ignores the color table and inverts every byte.
    const file = encodeScreenImage([packPixels(dots([0, 0], [9, 31]))]);
    const at = new DataView(file.buffer).getUint32(10, true);
    // Rows run from the bottom up.
    expect(file[at + 1]).toBe(0b10111111);
    expect(file[at + 31 * 16]).toBe(0b01111111);
    expect(file[at + 5]).toBe(0xff);
    // Other programs see the same picture, from the color table.
    expect([...file.slice(54, 62)]).toEqual([255, 255, 255, 0, 0, 0, 0, 0]);
  });

  it('a film is one file, first picture on top, and comes back the same', () => {
    const film = [dots([3, 4]), dots([100, 20]), emptyPixels()];
    const file = encodeScreenImage(film.map(packPixels));
    expect(decodeBMP(file)).toMatchObject({ width: 128, height: 96 });
    expect(decodeScreenImage(file)).toEqual(film);
    expect(film.map(packPixels).map(unpackPixels)).toEqual(film);
  });

  it('reads files with the colors the other way round', () => {
    const file = encodeBMP(dots([5, 5]), 128, 32);
    const at = new DataView(file.buffer).getUint32(10, true);
    file.set([0, 0, 0, 0, 255, 255, 255, 0], 54);
    for (let i = at; i < file.length; i++) file[i] ^= 0xff;
    expect(decodeBMP(file).pixels).toEqual(dots([5, 5]));
  });
});

describe('the screen in config.h', () => {
  const preset = { fontName: 'a', presetName: 'A', styleCodes: ['StyleNormalPtr<RED,WHITE,300,800>()'] };
  const count = (code: string | null) => code?.match(/^\s*#define ENABLE_SSD1306\s*$/gm)?.length ?? 0;

  it.each(['stock-proffieboard-v3', '89sabers-v3.9', 'sabertrio-standard'])('%s: turned on once when asked', (hardwareProfileId) => {
    expect(count(buildChassisConfigFile({ hardwareProfileId, screen: true }, [preset]))).toBe(1);
  });

  it('not without asking, and a pasted config that has it stays as it is', () => {
    expect(count(buildChassisConfigFile({ hardwareProfileId: '89sabers-v3.9' }, [preset]))).toBe(0);
    const pasted = '#ifdef CONFIG_TOP\n#define NUM_BLADES 1\n#endif\n#ifdef CONFIG_PRESETS\nPreset presets[] = {\n};\n#endif\n';
    const source = { hardwareProfileId: 'custom-paste', screen: true, volume: 900 };
    const out = buildChassisConfigFile({ ...source, customPasteConfig: pasted }, [preset]);
    expect(count(out)).toBe(1);
    expect(out).toContain('#define VOLUME 900\n');
    const has = pasted.replace('#endif', '#define ENABLE_SSD1306\n#define VOLUME 1500 // loud\n#endif');
    const again = buildChassisConfigFile({ ...source, customPasteConfig: has }, [preset]);
    expect(count(again)).toBe(1);
    expect(again).toContain('#define VOLUME 900 // loud\n');
  });
});

describe('the editor', () => {
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
  beforeEach(() => useFontExtrasStore.setState({ fonts: { kylo: { folder: 'Kylo', tuned: {} } } }));
  afterEach(cleanup);
  const images = () => useFontExtrasStore.getState().fonts.kylo.images ?? {};

  it('saves what is drawn for the chosen moment, and takes it back', () => {
    render(<OLEDEditor />);
    fireEvent.change(screen.getByLabelText('Font folder'), { target: { value: 'Kylo' } });
    fireEvent.change(screen.getByLabelText('Shown at'), { target: { value: 'clsh' } });
    fireEvent.click(screen.getByRole('button', { name: 'Swap light and dark' }));
    expect(unpackPixels(images().clsh![0]).flat().every(Boolean)).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Copy as next picture' }));
    expect(images().clsh).toHaveLength(2);
    expect(useFontExtrasStore.getState().fonts.kylo.framesPerSecond).toBe(8);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(images().clsh).toBeUndefined();
  });

  it('offers only pictures ProffieOS looks for', () => {
    // The names in display/ssd1306.h that a saber without blaster parts uses.
    expect(Object.keys(SCREEN_IMAGES).sort()).toEqual(
      ['blst', 'boot', 'clsh', 'font', 'force', 'idle', 'in', 'lock', 'lowbatt', 'on', 'out', 'preon', 'pstoff'],
    );
  });
});
