import { describe, expect, it } from 'vitest';
import { DEFAULT_TOPOLOGY } from '@kyberstation/engine';
import { TYPICAL_MINUTE, estimateBattery, hoursFrom } from '@/lib/batteryEstimate';
import { BATTERY_DERATING, BOARD_IDLE_MA, MAX_MA_PER_LED, computePowerDraw, ledMilliamps } from '@/lib/powerDraw';
import { useBladeStore } from '@/stores/bladeStore';

const config = useBladeStore.getState().config;
const run = (importedRawCode: string, extra = {}) => estimateBattery({ ...config, importedRawCode, ...extra }, DEFAULT_TOPOLOGY);

describe('ledMilliamps', () => {
  it('agrees with the power math of the Hardware page', () => {
    const baseColor = { r: 255, g: 128, b: 0 };
    const pixels = Array.from({ length: 144 }, () => [255, 128, 0]).flat();
    for (const stripType of ['single', 'tri-neo', 'quad-cree']) {
      const { colorMA } = computePowerDraw({ ledCount: 144, stripType, baseColor, brightnessPct: 50, batteryIdx: 0 });
      expect(Math.round(ledMilliamps(pixels, stripType, 50) + BOARD_IDLE_MA)).toBe(colorMA);
    }
  });
});

describe('estimateBattery', () => {
  it('covers one minute', () => {
    expect(TYPICAL_MINUTE.reduce((sum, m) => sum + m.share, 0)).toBe(60);
  });

  it('is exact for a blade that never changes', () => {
    const { averageMa, peakMa, overBoard } = run('StylePtr<Rgb<255,0,0>>()');
    const expected = (132 * MAX_MA_PER_LED) / 3 + BOARD_IDLE_MA;
    expect(averageMa).toBeCloseTo(expected, 0);
    expect(peakMa).toBeCloseTo(expected, 0);
    expect(overBoard).toBe(false);
    expect(run('StylePtr<Rgb<255,0,0>>()', { stripType: 'dual-neo' }).averageMa).toBeCloseTo((expected - BOARD_IDLE_MA) * 2 + BOARD_IDLE_MA, 0);
  });

  it('counts swings and clashes', () => {
    const swing = run('StylePtr<Layers<Rgb<255,0,0>,AlphaL<White,SwingSpeed<250>>>>()');
    expect(swing.peakAt).toBe('swinging');
    expect(swing.moments[1]!.ma).toBeGreaterThan(swing.moments[0]!.ma * 1.2);
    const clash = run('StylePtr<Layers<Rgb<255,0,0>,SimpleClashL<White,100>>>()');
    expect(clash.peakAt).toBe('4 clashes');
    expect(clash.overBoard).toBe(true);
  });

  it('turns current into hours', () => {
    expect(hoursFrom(3000, 1000)).toBeCloseTo(3 * BATTERY_DERATING);
  });
});
