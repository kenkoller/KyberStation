import { describe, expect, it } from 'vitest';
import { saberTopology } from '@kyberstation/engine';
import { areaSeen, bladeStartFor, inchPx, inchesAside, inchesBehind, placeBlades, shareOfWidth, turnedTo, type Heading } from '@/lib/blade/saberLayout';
import { AUTO_FIT_FILL, computeBladeRenderMetrics } from '@/lib/bladeRenderMetrics';
import { inferBladeInches } from '@/lib/bladeLengths';
import { allAssemblies, hiltSize, type HiltSize } from '@/lib/hilts';

const HILT: HiltSize = { length: 11, picture: 2, widest: 1.6, emitter: 1.4 };
const single = saberTopology('single', { mainLeds: 132 });
const staff = saberTopology('staff', { mainLeds: 132 });
const guard = saberTopology('crossguard', { mainLeds: 132, otherLeds: 22 });

describe('where the blades of a saber are', () => {
  it('puts one blade at the end of the hilt', () => {
    expect(placeBlades(single, 36, HILT)).toEqual([{ segment: 0, heading: 'right', x: 0, y: 0, length: 36 }]);
  });

  it('puts a second blade on the other end of the hilt', () => {
    expect(placeBlades(staff, 36, HILT)[1]).toEqual({ segment: 1, heading: 'left', x: -11, y: 0, length: 36 });
  });

  it('gives a shorter second blade its own length', () => {
    const [, second] = placeBlades(saberTopology('staff', { mainLeds: 132, otherLeds: 66 }), 36, HILT);
    expect(second!.length).toBe(18);
  });

  it('puts side blades on the arms of the hilt, in the main blade’s scale', () => {
    const [, up, down] = placeBlades(guard, 36, { ...HILT, guard: { at: 2, reach: 1.5 } });
    expect(up).toEqual({ segment: 1, heading: 'up', x: -2, y: -1.5, length: 6 });
    expect(down).toEqual({ segment: 2, heading: 'down', x: -2, y: 1.5, length: 6 });
  });

  it('knows how far side blades stick out', () => {
    expect(inchesAside(placeBlades(guard, 36, { ...HILT, guard: { at: 2, reach: 1.5 } }))).toBe(7.5);
    expect(inchesAside(placeBlades(staff, 36, HILT))).toBe(0);
  });

  it('puts side blades on the hilt itself when it has no arms', () => {
    const [, up, down] = placeBlades(guard, 36, HILT);
    expect(up!.y).toBe(-0.7);
    expect(down!.y).toBe(0.7);
    expect(up!.x).toBeLessThan(0);
  });
});

describe('how big the saber is drawn', () => {
  /** Left and right end of the saber, as a share of the width. */
  const ends = (topology: typeof single, inches: number, hilt: number) => {
    const blades = placeBlades(topology, inches, { ...HILT, length: hilt });
    const behind = inchesBehind(blades, hilt);
    const frac = bladeStartFor(210, behind);
    const inch = inchPx(1, frac);
    return { left: frac / 1000 - behind * inch, right: frac / 1000 + inches * inch, frac };
  };

  it('makes a saber with side blades smaller in a low picture, until they fit', () => {
    const blades = placeBlades(guard, 36, HILT);
    const share = shareOfWidth(blades, 210, 1200, 130);
    expect(share).toBeLessThan(0.6);
    expect(2 * inchesAside(blades) * inchPx(1200 * share, 210)).toBeCloseTo(130 - 28, 6);
    expect(shareOfWidth(blades, 210, 1200, 600)).toBe(1);
    // One blade, or one at each end, keeps the whole width however low it is.
    expect(shareOfWidth(placeBlades(single, 36, HILT), 210, 1200, 40)).toBe(1);
    expect(shareOfWidth(placeBlades(staff, 36, HILT), 210, 1200, 40)).toBe(1);
  });

  it('leaves the blade where the user put it when the hilt fits', () => {
    expect(ends(single, 36, 11).frac).toBe(210);
    expect(bladeStartFor(300, 11)).toBe(300);
  });

  it('makes room for a long hilt', () => {
    const { left, frac } = ends(single, 40, 13);
    expect(frac).toBeGreaterThan(210);
    expect(left).toBeGreaterThan(0);
  });

  it.each([[20, 9], [36, 11], [40, 13]])('shows both blades of a staff with %i" blades', (inches, hilt) => {
    const { left, right } = ends(staff, inches, hilt);
    expect(left).toBeGreaterThan(0.05);
    expect(right).toBeLessThanOrEqual(AUTO_FIT_FILL + 1e-9);
  });

  it('fits every hilt we have', () => {
    for (const design of allAssemblies()) {
      const { left } = ends(single, 40, hiltSize(design)!.length);
      expect(left, design.id).toBeGreaterThanOrEqual(0);
    }
  });

  // The LED strip and the graphs under the blade use computeBladeRenderMetrics.
  it.each([73, 88, 103, 117, 132, 144, 288])('lines up with the LED strip below, %i LEDs', (ledCount) => {
    for (const bladeStartFrac of [80, 210, 350, 532]) {
      const strip = computeBladeRenderMetrics({ containerWidthPx: 1200, ledCount, bladeStartFrac });
      expect(inferBladeInches(ledCount) * inchPx(1200, bladeStartFrac)).toBeCloseTo(strip.bladeWidthPx, 6);
      expect((1200 * bladeStartFrac) / 1000).toBeCloseTo(strip.bladeLeftPx, 6);
    }
  });
});

describe('turning the picture for a blade that points another way', () => {
  const towards: Record<Heading, [number, number]> = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] };
  it.each(Object.keys(towards) as Heading[])('%s', (heading) => {
    const { matrix: [a, b, c, d, e, f], at, width, height } = turnedTo(heading, 300, 100);
    const back = (x: number, y: number) => [a * x + c * y + e, b * x + d * y + f];
    // The same point, whichever way round.
    const [x, y] = at(120, 30);
    expect(back(x, y)).toEqual([120, 30]);
    // Further along the turned picture is further towards the tip.
    expect(back(x + 10, y)).toEqual([120 + 10 * towards[heading][0], 30 + 10 * towards[heading][1]]);
    // The turned picture covers all of it, so the glow has no edge.
    const [x1, y1] = back(0, 0);
    const [x2, y2] = back(width, height);
    expect([Math.min(x1!, x2!), Math.max(x1!, x2!), Math.min(y1!, y2!), Math.max(y1!, y2!)]).toEqual([0, 300, 0, 100]);
  });
});

describe('the part of a turned blade that shows', () => {
  const turned = (degrees: number, x: number, y: number) => {
    const [cos, sin] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
    // Turned around x, y, as Simple turns the saber around the end of its hilt.
    return { a: cos, b: sin, c: -sin, d: cos, e: x - cos * x + sin * y, f: y - sin * x - cos * y };
  };

  it('is the canvas itself when nothing is turned, to the pixel', () => {
    expect(areaSeen(turned(0, 200, 170), 1100, 376)).toEqual({ x: 0, y: 0, width: 1100, height: 376 });
  });

  it.each([-13, -4, 5, 13, 90, 180])('covers every corner of the canvas at %f degrees', (degrees) => {
    const m = turned(degrees, 200, 170);
    const area = areaSeen(m, 1100, 376);
    for (const [px, py] of [[0, 0], [1100, 0], [0, 376], [1100, 376]] as const) {
      // Back from the canvas into the drawing: the inverse of a rotation.
      const x = m.a * (px - m.e) + m.b * (py - m.f);
      const y = m.c * (px - m.e) + m.d * (py - m.f);
      expect(x).toBeGreaterThan(area.x - 0.001);
      expect(x).toBeLessThan(area.x + area.width + 0.001);
      expect(y).toBeGreaterThan(area.y - 0.001);
      expect(y).toBeLessThan(area.y + area.height + 0.001);
    }
  });
});
