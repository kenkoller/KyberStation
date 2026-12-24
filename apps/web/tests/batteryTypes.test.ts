// @vitest-environment jsdom
// The battery belongs to the saber, and every estimate goes by its numbers.
import { beforeEach, describe, expect, it } from 'vitest';
import {
  BATTERIES, BATTERY_WARNING_THRESHOLD, DEFAULT_BATTERY_ID, exceedsBatteryMargin, forgetOldBattery, oldBattery, OWN_BATTERY, readBattery, resolveBattery,
} from '@/lib/batteryTypes';
import { computePowerDraw } from '@/lib/powerDraw';

const OLD_KEY = 'kyberstation-battery-selection';
beforeEach(() => localStorage.clear());

describe('the list of batteries', () => {
  it('has each once, with numbers a lithium cell can have, and where they are from', () => {
    expect(new Set(BATTERIES.map((b) => b.id)).size).toBe(BATTERIES.length);
    for (const b of BATTERIES) {
      expect(b.capacityMah, b.id).toBeGreaterThanOrEqual(500);
      expect(b.capacityMah, b.id).toBeLessThanOrEqual(6000);
      expect(b.maxDischargeA, b.id).toBeGreaterThan(0);
      expect(b.maxDischargeA, b.id).toBeLessThanOrEqual(50);
      // The usual one stands for a kind, not for a product.
      if (b.id !== DEFAULT_BATTERY_ID) expect(b.source, b.id).toMatch(/^https:\/\//);
    }
  });

  it('starts at the one makers of pixel sabers ask for', () => {
    expect(resolveBattery(undefined)).toMatchObject({ capacityMah: 3000, maxDischargeA: 15, cells: 1, holds: 100 });
  });
});

describe('the battery as the estimates count it', () => {
  it('takes your own numbers', () => {
    expect(resolveBattery({ id: OWN_BATTERY, capacityMah: 2500, maxDischargeA: 20 })).toMatchObject({ capacityMah: 2500, maxDischargeA: 20 });
  });

  it('adds up cells side by side, and takes off for age', () => {
    expect(resolveBattery({ id: '18650', cells: 2 })).toMatchObject({ capacityMah: 6000, maxDischargeA: 30 });
    expect(resolveBattery({ id: '18650', holds: 80 })).toMatchObject({ capacityMah: 2400, maxDischargeA: 15 });
  });

  it('checks a saved one', () => {
    expect(readBattery(undefined)).toBeUndefined();
    expect(readBattery({ id: 4 })).toBeUndefined();
    expect(readBattery({ id: 'gone' })).toEqual({ id: DEFAULT_BATTERY_ID });
    expect(readBattery({ id: OWN_BATTERY, capacityMah: 9e9, maxDischargeA: 'a lot', cells: 99, holds: 1 }))
      .toEqual({ id: OWN_BATTERY, capacityMah: 20000, maxDischargeA: 15, cells: 4, holds: 40 });
  });
});

describe('the battery picked before each saber had its own', () => {
  it('is read, with the numbers it had', () => {
    localStorage.setItem(OLD_KEY, JSON.stringify({ id: 'custom', custom: { capacityMah: 2200, maxDischargeA: 12, voltageNominal: 3.7 } }));
    expect(oldBattery()).toEqual({ id: OWN_BATTERY, capacityMah: 2200, maxDischargeA: 12 });
    localStorage.setItem(OLD_KEY, JSON.stringify({ id: '18650-basic' }));
    expect(resolveBattery(oldBattery())).toMatchObject({ capacityMah: 3000, maxDischargeA: 10 });
    forgetOldBattery();
    expect(oldBattery()).toBeUndefined();
  });
});

describe('the warning', () => {
  it('comes above nine tenths of what the battery can give', () => {
    expect(BATTERY_WARNING_THRESHOLD).toBe(0.9);
    expect(exceedsBatteryMargin(13.5, 15)).toBe(false);
    expect(exceedsBatteryMargin(13.6, 15)).toBe(true);
    expect(exceedsBatteryMargin(5, 0)).toBe(false);
  });

  it('counts every strip', () => {
    const peak = (stripType: string) => computePowerDraw({ ledCount: 132, stripType, baseColor: { r: 0, g: 0, b: 255 }, brightnessPct: 100 }).peakMA / 1000;
    expect(exceedsBatteryMargin(peak('single'), 15)).toBe(false);
    expect(exceedsBatteryMargin(peak('dual-neo'), 15)).toBe(true);
  });
});
