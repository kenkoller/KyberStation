import { describe, expect, it } from 'vitest';
import { generateStyleCode, parseStyleCode, reconstructConfig } from '@kyberstation/codegen';
import { applyReconstructedConfig } from '@/components/editor/CodeOutput';
import { INTERACTIVE_STYLES } from '@/components/editor/blade-style/styleCatalog';
import { honestConfidence, importCoverage } from '@/lib/import/importCoverage';
import { DEFAULT_CONFIG } from '@/stores/bladeStore';

function imported(code: string) {
  const found = reconstructConfig(parseStyleCode(code).ast!);
  const design = applyReconstructedConfig(found, 144, code);
  return { style: found.style, confidence: honestConfidence(found, code, design).confidence, ...importCoverage(code, design) };
}
const own = (style: string) => imported(generateStyleCode({ ...DEFAULT_CONFIG, style }, { comments: false }));

describe('import confidence', () => {
  it('is high for a style that comes back as it was', () => {
    for (const style of ['stable', 'fire', 'plasma', 'rotoscope', 'darksaber']) {
      expect(own(style), style).toMatchObject({ style, same: true, lost: [] });
      expect(own(style).confidence, style).toBeGreaterThanOrEqual(0.9);
    }
  });

  it('is never high for an interactive style, which the importer can’t name', () => {
    for (const { id } of INTERACTIVE_STYLES) {
      expect(own(id).same, id).toBe(false);
      expect(own(id).confidence, id).toBeLessThan(0.5);
    }
  });

  it('names what Duality would lose', () => {
    const duality = own('duality');
    expect(duality.style).toBe('custom');
    expect(duality.lost).toEqual(expect.arrayContaining(['BladeAngle', 'InvertF']));
  });

  it('counts an Edit Mode color as the color it stands for', () => {
    const plain = generateStyleCode({ ...DEFAULT_CONFIG, style: 'stable' }, { comments: false });
    const editable = plain.replace(/Rgb<[\d,\s]+>/, (rgb) => `RgbArg<BASE_COLOR_ARG,${rgb}>`);
    expect(editable).not.toBe(plain);
    expect(imported(editable).same).toBe(true);
  });
});
