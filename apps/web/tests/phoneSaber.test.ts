import { describe, expect, it } from 'vitest';
import { saberTopology } from '@kyberstation/engine';
import { phoneSaber } from '@/lib/blade/phoneSaber';
import { bladeBody, USUAL_SABER } from '@/lib/blade/previewSaber';
import { saberPicture } from '@/lib/blade/saberPicture';
import { allAssemblies } from '@/lib/hilts';

const SHAPES = {
  single: saberTopology('single', { mainLeds: 132 }),
  staff: saberTopology('staff', { mainLeds: 132 }),
  uneven: saberTopology('staff', { mainLeds: 132, otherLeds: 60 }),
  crossguard: saberTopology('crossguard', { mainLeds: 132, otherLeds: 22 }),
};
/** Long and across: small and large phones, and a tablet. */
const SCREENS = [[640, 360], [805, 400], [932, 430], [1180, 820]] as const;
const CLEAR = 152;

const place = (shape: keyof typeof SHAPES, inches: number, [long, across]: readonly [number, number], hilt = allAssemblies()[0]!, clear = 92) => {
  const picture = saberPicture(SHAPES[shape], inches, hilt);
  return { picture, at: phoneSaber({ ...picture, showsHilt: true }, long, across, clear) };
};

describe('the saber on a phone that is its hilt', () => {
  it.each(Object.keys(SHAPES) as Array<keyof typeof SHAPES>)('shows every blade whole, with its tip: %s', (shape) => {
    for (const screen of SCREENS) {
      for (const inches of [20, 28, 36, 40]) {
        for (const hilt of allAssemblies()) {
          const { picture, at } = place(shape, inches, screen, hilt, CLEAR);
          const what = `${hilt.id}, ${inches} inches, ${screen}`;
          for (const b of picture.blades) {
            if (b.heading === 'right') {
              expect(at.startX + b.length * at.along, what).toBeLessThanOrEqual(screen[0] * 0.925);
              expect(b.length * at.along, what).toBeGreaterThan(screen[0] * 0.2);
            } else if (b.heading === 'left') {
              expect(at.startX + b.x * at.inch - b.length * at.along, what).toBeGreaterThan(screen[0] * 0.07);
            } else {
              expect((Math.abs(b.y) + b.length) * at.inch, what).toBeLessThan(screen[1] / 2);
              expect(at.startX + b.x * at.inch, what).toBeGreaterThanOrEqual(CLEAR - 0.01);
            }
          }
        }
      }
    }
  });

  it('gives one blade most of the screen, wide enough for its glow, with the top of the hilt below', () => {
    const { at } = place('single', 36, [805, 400]);
    expect(at.startX).toBeCloseTo(100, -1);
    expect(36 * at.along).toBeGreaterThan(620);
    expect(bladeBody(USUAL_SABER).halfWidth * 2 * at.inch * at.wider).toBeCloseTo(29, 0);
  });

  it('keeps a short blade short', () => {
    const { at } = place('single', 12, [805, 400]);
    expect(at.along).toBe(at.inch);
  });

  it('starts at the end of the screen when the hilt is hidden', () => {
    const picture = saberPicture(SHAPES.single, 36, allAssemblies()[0]!, false);
    expect(phoneSaber({ ...picture, showsHilt: false }, 805, 400, 92).startX).toBe(0);
  });
});
