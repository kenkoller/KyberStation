// The photo of one swing, and the pictures people put into it.
import type { AirDesign } from '@kyberstation/codegen';
import { unpackPicture } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';
import { describe, expect, it } from 'vitest';
import { findPaper, pictureDesign, readSource } from '@/lib/air/draw';
import { aroundTheWord, fitStraight, fitSwing, FRAME_DEGREES, SWING_REACH, takePhoto, WHOLE_SWING, writesInTheAir } from '@/lib/air/photo';
import { DEFAULT_CONFIG } from '@/stores/bladeStore';

const RED = { r: 255, g: 0, b: 0 };
const blade = (air?: AirDesign, more: Partial<BladeConfig> = {}): BladeConfig => ({ ...DEFAULT_CONFIG, style: 'inTheAir', baseColor: RED, ledCount: 100, air, ...more });
/** Which LEDs are lit when the blade is at this angle. */
function lit(photo: NonNullable<ReturnType<typeof takePhoto>>, angle: number): number[] {
  const i = Math.floor((angle + SWING_REACH) / FRAME_DEGREES);
  return Array.from({ length: photo.leds }, (_, led) => led).filter((led) => photo.colors[(i * photo.leds + led) * 3]! > 20);
}

describe('the photo of a word', () => {
  it('is as wide as the swing it asks for, in its part of the blade, and dark around it', () => {
    const photo = takePhoto(blade({ show: 'words', text: 'HI', degrees: 60, from: 40, to: 90 }))!;
    expect(photo.lit!.from).toBeCloseTo(-30, -1);
    expect(photo.lit!.to).toBeCloseTo(30, -1);
    expect(photo.lit!.low).toBeCloseTo(0.4, 1);
    expect(photo.lit!.high).toBeCloseTo(0.9, 1);
    expect(lit(photo, -50)).toEqual([]);
    expect(lit(photo, 50)).toEqual([]);
  });

  it('starts on the left with its feet toward the hilt, and Mirror turns it around', () => {
    // An L is a tall stroke first, then only its foot.
    const L: AirDesign = { show: 'words', text: 'L', degrees: 60, from: 40, to: 90 };
    const [plain, mirrored] = [takePhoto(blade(L))!, takePhoto(blade({ ...L, mirror: true }))!];
    for (const [photo, side] of [[plain, 1], [mirrored, -1]] as const) {
      expect(lit(photo, -22 * side).length).toBeGreaterThan(40);
      const foot = lit(photo, 20 * side);
      expect(foot.length).toBeGreaterThan(3);
      expect(Math.max(...foot)).toBeLessThan(60);
    }
  });

  it('shows the blade’s own style behind a layer, all through the swing', () => {
    const layers = [{ id: 'a', kind: 'air' as const, air: { show: 'words' as const, text: 'I' }, color: { r: 255, g: 255, b: 255 }, strength: 100, from: 0, to: 100, softness: 0 }];
    const photo = takePhoto(blade(undefined, { style: 'stable', layers }))!;
    expect(lit(photo, -70)).toHaveLength(100);
    expect(writesInTheAir(blade())).toBe(true);
    expect(writesInTheAir({ ...DEFAULT_CONFIG, layers })).toBe(false);
  });

  it('is dark without words', () => {
    expect(takePhoto(blade({ show: 'words', text: ' ' }))!.lit).toBeNull();
  });

  it('fits into its frame, as an arc or in a line', () => {
    const around = aroundTheWord(takePhoto(blade())!);
    expect(around.to - around.from).toBeLessThan(WHOLE_SWING.to - WHOLE_SWING.from);
    const view = fitSwing(400, 200, WHOLE_SWING, 10);
    // The tip in the middle of the swing.
    expect(view.x).toBeCloseTo(200);
    expect(view.y - view.blade * 1.25).toBeGreaterThanOrEqual(9.9);
    expect(fitStraight(320, 72, around).blade).toBeGreaterThan(fitSwing(320, 72, around).blade);
  });
});

/** Pictures as a browser gives them: rows from the top, four numbers a pixel. */
const picture = (rows: string[], colors: Record<string, readonly number[]>) =>
  new Uint8ClampedArray(rows.flatMap((row) => [...row].flatMap((dot) => [...colors[dot]!])));
const ON_PAPER = ['wwwwww', 'wkkkkw', 'wkwwkw', 'wkkkkw', 'wwwwww', 'wwwwww'];
const INK = { w: [255, 255, 255, 255], k: [0, 0, 0, 255], r: [255, 0, 0, 255], ' ': [0, 0, 0, 0] };

describe('a picture from a file', () => {
  it('has a background when one color surrounds it, and holes stay part of the drawing', () => {
    const paper = findPaper(picture(ON_PAPER, INK), 6, 6)!;
    expect(paper[0]).toBe(1);
    expect(paper[7]).toBe(0);
    expect(paper[2 * 6 + 2]).toBe(0);
  });

  it('has none when it is see-through, dark, or different along its edge', () => {
    expect(findPaper(picture(['    ', ' rr ', '    '], INK), 4, 3)).toBeNull();
    expect(findPaper(picture(['kkkk', 'krrk', 'kkkk'], INK), 4, 3)).toBeNull();
    expect(findPaper(picture(['wwrr', 'wwrr', 'wwrr'], INK), 4, 3)).toBeNull();
  });

  it('black lines on white light up as a shape, and the paper stays dark', () => {
    const source = readSource('drawing', picture(ON_PAPER, INK), 6, 6);
    expect(source.ink).toBe(true);
    const { picture: made, pictureDegrees } = pictureDesign(source, 0, true);
    expect(made.colors).toEqual([]);
    expect(pictureDegrees).toBeGreaterThan(20);
    const dots = unpackPicture(made);
    const at = (x: number, y: number) => dots[Math.floor(x * made.columns) * made.rows + Math.floor(y * made.rows)]!;
    // Bent for the swing, it comes in from the sides. Its left line, the paper to the left of it, and below it: there is more paper below than above.
    expect(at(0.31, 0.6)).toBeGreaterThan(0);
    expect(at(0.03, 0.6)).toBe(0);
    expect(at(0.5, 0.1)).toBe(0);
    expect(at(0.5, 0.72)).toBeGreaterThan(0);
  });

  it('keeps its colors when asked, no more than that', () => {
    const source = readSource('red', picture(['rrww', 'rrww', 'rrkk', 'rrkk'], INK), 4, 4);
    const { picture: made } = pictureDesign(source, 3, false);
    expect(made.colors.length).toBeGreaterThan(0);
    expect(made.colors.length).toBeLessThanOrEqual(3);
    expect(made.colors.some((c) => c.r > 200 && c.g < 40)).toBe(true);
  });
});
