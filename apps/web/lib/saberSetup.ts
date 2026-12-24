// ─── What a saved saber is made of ───
//
// Its blades, how they are wired, its crystal chamber and its battery. Kept in
// the saber's profile, because none of it belongs to a design.

import {
  byId, DATA_PINS, hasCrystal, MOST_OTHER_LEDS, POWER_PINS, saberBlades, STOCK_PROFFIEBOARD_V3, wiringOf, WIRINGS,
  type BladeWire, type CrystalSetup, type HardwareProfile, type SaberLayout, type SaberSetup,
} from '@kyberstation/hardware-profiles';
import { saberTopology, type BladeConfig, type BladeTopology } from '@kyberstation/engine';
import type { SaberProfile } from '@/stores/saberProfileStore';
import { getStripCount } from './powerDraw';

/** Side blades of the length shops sell (5 inches), until the owner counts them. Only for the preview. */
const SIDE_LEDS_SHOWN = 20;

const PASTED = 'custom-paste';

// ─── Reading saved ones ───

const count = (value: unknown, most: number): number | undefined =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= most ? value : undefined;

function readWire(saved: unknown): BladeWire | undefined {
  const { dataPin, powerPins } = (typeof saved === 'object' && saved !== null ? saved : {}) as Partial<BladeWire>;
  const data = DATA_PINS.find((pin) => pin === dataPin);
  if (!data || !Array.isArray(powerPins)) return undefined;
  return { dataPin: data, powerPins: POWER_PINS.filter((pin) => powerPins.includes(pin)) };
}

export function readLayout(saved: unknown): SaberLayout | undefined {
  const { shape, otherLeds, wiring, wires } = (typeof saved === 'object' && saved !== null ? saved : {}) as Partial<SaberLayout>;
  if (!shape || shape === 'single' || !Object.hasOwn(WIRINGS, shape)) return undefined;
  const leds = count(otherLeds, MOST_OTHER_LEDS);
  const known = Array.isArray(wires) ? wires.map(readWire) : [];
  return {
    shape,
    ...(leds && { otherLeds: leds }),
    ...(wiring && WIRINGS[shape].includes(wiring) && { wiring }),
    ...(known.length > 0 && known.every((w) => w !== undefined) && { wires: known }),
  };
}

export function readCrystal(saved: unknown): CrystalSetup | undefined {
  const { leds, wire } = (typeof saved === 'object' && saved !== null ? saved : {}) as Partial<CrystalSetup>;
  const known = count(leds, MOST_OTHER_LEDS);
  if (!known) return undefined;
  const on = wire === 'before' ? wire : readWire(wire);
  return { leds: known, ...(on && { wire: on }) };
}

// ─── The saber in use ───

type Setup = Pick<SaberProfile, 'hardwareProfileId' | 'layout' | 'crystal' | 'bladeLeds' | 'blade'>;

/** The wiring to start from: the chassis's, or a plain board's. Null for a pasted config.h, which has its own. */
export function wiringProfile(saber: Pick<SaberProfile, 'hardwareProfileId'> | null | undefined): HardwareProfile | null {
  if (saber?.hardwareProfileId === PASTED) return null;
  return (saber?.hardwareProfileId && byId(saber.hardwareProfileId)) || STOCK_PROFFIEBOARD_V3;
}

export const setupOf = (saber: Setup | null | undefined, mainLeds?: number): SaberSetup => ({
  mainLeds: mainLeds ?? saber?.bladeLeds,
  layout: saber?.layout,
  crystal: saber?.crystal,
});

/** The saber has a crystal chamber that lights up, from its maker or its owner. */
export const saberHasCrystal = (saber: Setup | null | undefined): boolean =>
  Boolean(saber?.crystal) || Boolean(saber?.hardwareProfileId && byId(saber.hardwareProfileId) && hasCrystal(byId(saber.hardwareProfileId)!));

/** The saber's blades for the preview. */
export function topologyOf(layout: SaberLayout | undefined, mainLeds: number): BladeTopology {
  if (!layout || layout.shape === 'single' || layout.shape === 'folded') return saberTopology('single', { mainLeds });
  return saberTopology(layout.shape, {
    mainLeds,
    otherLeds: layout.otherLeds ?? (layout.shape === 'crossguard' ? SIDE_LEDS_SHOWN : mainLeds),
    copies: wiringOf(layout) === 'copies',
    shared: wiringOf(layout) === 'shared',
  });
}

export interface LightCount {
  /** Strips side by side in the main blade; both edges of a folded one count. */
  mainStrips: number;
  /** Strips side by side in the other blades. */
  otherStrips: number;
  /** LEDs in the crystal chamber. */
  crystalLeds: number;
}

/** LEDs in the whole saber that a design can light, every strip counted. `litPart` is how much of the long blades it uses. */
export function allLeds({ segments }: BladeTopology, { mainStrips, otherStrips, crystalLeds }: LightCount, litPart = 1): number {
  return segments.reduce((sum, s, i) => {
    const part = i === 0 || s.role === 'secondary-blade' || s.copiesMain ? litPart : 1;
    return sum + Math.round((s.endLED - s.startLED + 1) * part) * (i === 0 ? mainStrips : otherStrips);
  }, crystalLeds);
}

/** How many times each LED of the preview is really there. The power estimates count them all. */
export function lightsOf(saber: Setup | null | undefined, design: Pick<BladeConfig, 'stripType'>): LightCount {
  const strips = saber?.blade?.strips ?? getStripCount(design.stripType);
  const profile = wiringProfile(saber);
  const crystal = profile && saberBlades(profile, setupOf(saber)).find((b) => b.use === 'crystal');
  return {
    mainStrips: saber?.layout?.shape === 'folded' ? strips * 2 : strips,
    otherStrips: saber?.layout?.shape === 'staff' ? strips : 1,
    crystalLeds: crystal?.leds ?? 0,
  };
}
