// ─── Batteries ───
//
// Read 2026-12-24, links in docs/research/BLADES_ON_THE_MARKET.md. The current
// is what the maker says a battery can give without a break. A protected one
// stops there by itself; many cells can give more for a moment.

export interface BatteryType {
  id: string;
  label: string;
  capacityMah: number;
  /** What it can give without a break, in amps. */
  maxDischargeA: number;
  notes?: string;
  /** Where the numbers come from. */
  source?: string;
}

const LYGTE = 'https://lygte-info.dk/review/batteries2012/';

export const BATTERIES: readonly BatteryType[] = [
  { id: '18650', label: '18650, 3000 mAh, 15 A (not sure? pick this)', capacityMah: 3000, maxDischargeA: 15, notes: 'What makers of pixel sabers usually ask for.' },
  { id: '18650-p1831r', label: '18650 KeepPower P1831R, 3000 mAh, 15 A', capacityMah: 3000, maxDischargeA: 15, source: 'https://www.keeppower.com/product/max-15a-discharge-keeppower-18650-3120mah-protected-li-ion-rechargeable-battery-p1831r-2/' },
  { id: '18650-vtc6', label: '18650 Sony VTC6, 3000 mAh, 15 A', capacityMah: 3000, maxDischargeA: 15, notes: 'Rated for 30 A only while it stays under 80 °C, so we count with 15 A.', source: `${LYGTE}Sony%20US18650VTC6%203000mAh%20(Green)%20UK.html` },
  { id: '18650-30q', label: '18650 Samsung 30Q, 3000 mAh, 15 A', capacityMah: 3000, maxDischargeA: 15, source: `${LYGTE}Samsung%20INR18650-30Q%203000mAh%20(Pink)%20UK.html` },
  { id: '18650-hg2', label: '18650 LG HG2, 3000 mAh, 20 A', capacityMah: 3000, maxDischargeA: 20, source: `${LYGTE}LG%2018650%20HG2%203000mAh%20(Brown)%20UK.html` },
  { id: '18650-8a', label: '18650 with ordinary protection, 3500 mAh, 8 A', capacityMah: 3500, maxDischargeA: 8, notes: 'The protection switches it off when the blade asks for more.', source: 'https://www.keeppower.com.cn/UploadFiles/20160227155232.pdf' },
  { id: '21700-keeppower', label: '21700 KeepPower, 5000 mAh, 15 A', capacityMah: 5000, maxDischargeA: 15, source: 'https://www.thecustomsabershop.com/Electronics/Batteries-and-Packs/Li-ion-37V/Keeppower-Li-Ion-21700-37V-15A-5000mAh-PCB-Protected-Rechargeable-Battery' },
  { id: '21700-p42a', label: '21700 Molicel P42A, 4000 mAh, 45 A', capacityMah: 4000, maxDischargeA: 45, source: 'https://www.rcscomponents.kiev.ua/datasheets/INR21700P42A-V4-80092.pdf' },
  { id: '21700-40t', label: '21700 Samsung 40T, 3900 mAh, 35 A', capacityMah: 3900, maxDischargeA: 35, source: `${LYGTE}Samsung%20INR21700-40T%204000mAh%20(Cyan)%20UK.html` },
  { id: '21700-50e', label: '21700 Samsung 50E, 4900 mAh, 9.8 A', capacityMah: 4900, maxDischargeA: 9.8, source: `${LYGTE}Samsung%20INR21700-50E%205000mAh%20(Cyan)%20UK.html` },
  { id: '18500-p18500r', label: '18500 KeepPower P18500R, 1400 mAh, 15 A', capacityMah: 1400, maxDischargeA: 15, source: 'https://www.keeppower.com/product/max-15a-discharge-keeppower-18500-1500mah-protected-li-ion-rechargeable-battery-p18500r/' },
  { id: '18350-p18350r', label: '18350 KeepPower P18350R, 1150 mAh, 10 A', capacityMah: 1150, maxDischargeA: 10, source: 'https://keeppower.com/product/max-10a-discharge-keeppower-18350-1200mah-protected-li-ion-rechargeable-battery-p18350r/' },
  { id: '18350-f14', label: '18350 Vapcell F14, 1350 mAh, 3 A', capacityMah: 1350, maxDischargeA: 3, source: `${LYGTE}Vapcell%20INR18350%201400mAh%20F14%20%28Green%29%202021%20UK.html` },
  { id: '14500-h10', label: '14500 Vapcell H10, 900 mAh, 10 A', capacityMah: 900, maxDischargeA: 10, source: `${LYGTE}Vapcell%20INR14500%20H10%201000mAh%20(Purple)%202020%20UK.html` },
  { id: '14500-p1450c', label: '14500 KeepPower P1450C, 800 mAh, 4 A', capacityMah: 800, maxDischargeA: 4, source: 'https://www.keeppower.com.cn/UploadFiles/20160227155232.pdf' },
];

export const DEFAULT_BATTERY_ID = '18650';
export const OWN_BATTERY = 'custom';

/** The battery in one saber. */
export interface SaberBattery {
  /** One of `BATTERIES`, or `custom` with numbers of its own. */
  id: string;
  /** Of one cell, for `custom`. */
  capacityMah?: number;
  maxDischargeA?: number;
  /** Cells side by side: each adds its capacity and its current. */
  cells?: number;
  /** What it still holds, as a percentage of what it held when it was new. */
  holds?: number;
}

export const USUAL_BATTERY: SaberBattery = { id: DEFAULT_BATTERY_ID };
export const MOST_CELLS = 4;
export const LEAST_HOLDS = 40;

/** The battery as the estimates count it: all cells together, as old as they are. */
export interface Battery {
  label: string;
  capacityMah: number;
  maxDischargeA: number;
  cells: number;
  holds: number;
  notes?: string;
  source?: string;
}

const number = (value: unknown, low: number, high: number): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : undefined;

// In lists before 0.25, with the numbers they had.
const EARLIER: Readonly<Record<string, SaberBattery>> = {
  '18650-basic': { id: OWN_BATTERY, capacityMah: 3000, maxDischargeA: 10 },
  '18650-p26a': { id: OWN_BATTERY, capacityMah: 2600, maxDischargeA: 35 },
  '21700-30t': { id: OWN_BATTERY, capacityMah: 3000, maxDischargeA: 35 },
};

/** A saved battery, checked. Undefined when there is none. */
export function readBattery(saved: unknown): SaberBattery | undefined {
  if (typeof saved !== 'object' || saved === null) return undefined;
  const s = saved as Partial<SaberBattery>;
  if (typeof s.id !== 'string') return undefined;
  if (EARLIER[s.id]) return EARLIER[s.id];
  const cells = Math.round(number(s.cells, 1, MOST_CELLS) ?? 1);
  const holds = Math.round(number(s.holds, LEAST_HOLDS, 100) ?? 100);
  const more = { ...(cells > 1 && { cells }), ...(holds < 100 && { holds }) };
  if (s.id === OWN_BATTERY) {
    return { id: OWN_BATTERY, capacityMah: number(s.capacityMah, 100, 20000) ?? 3000, maxDischargeA: number(s.maxDischargeA, 0.5, 100) ?? 15, ...more };
  }
  return { id: BATTERIES.some((b) => b.id === s.id) ? s.id : DEFAULT_BATTERY_ID, ...more };
}

const OLD_KEY = 'kyberstation-battery-selection';

/** The battery picked before 0.25, when all sabers shared one. */
export function oldBattery(): SaberBattery | undefined {
  try {
    const { id, custom } = JSON.parse(localStorage.getItem(OLD_KEY) ?? 'null') ?? {};
    return readBattery({ id, ...custom });
  } catch {
    return undefined;
  }
}

/** It has moved into the saved sabers. */
export function forgetOldBattery(): void {
  try {
    localStorage.removeItem(OLD_KEY);
  } catch {
    // It stays, and no saber without a battery is left to take it.
  }
}

export function resolveBattery(chosen: SaberBattery | undefined): Battery {
  const { id, capacityMah = 3000, maxDischargeA = 15, cells = 1, holds = 100 } = chosen ?? USUAL_BATTERY;
  const one = id === OWN_BATTERY
    ? { label: 'Your own battery', capacityMah, maxDischargeA }
    : BATTERIES.find((b) => b.id === id) ?? BATTERIES.find((b) => b.id === DEFAULT_BATTERY_ID)!;
  return {
    label: one.label.split(',')[0]!,
    capacityMah: Math.round(one.capacityMah * cells * (holds / 100)),
    maxDischargeA: Math.round(one.maxDischargeA * cells * 10) / 10,
    cells, holds,
    ...('notes' in one && { notes: one.notes }),
    ...('source' in one && { source: one.source }),
  };
}

/** Warn when the blade can ask for more than this share of what the battery gives. */
export const BATTERY_WARNING_THRESHOLD = 0.9;

export function exceedsBatteryMargin(peakDrawA: number, maxA: number): boolean {
  if (maxA <= 0) return false;
  return peakDrawA > maxA * BATTERY_WARNING_THRESHOLD;
}
