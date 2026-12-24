// ─── The blades of a saber and how they are wired ───
//
// A chassis profile says how the maker wired the board. What the owner adds
// (a second blade, side blades, a crystal) goes on the wires that are left.
// In config.h each of them is a blade: ProffieOS runs a style on every one.
//
// Several blades on one data wire become `SubBlade`s of one strip. ProffieOS
// needs one of them to start at the first LED, or it shows nothing
// (`SubBladeWrapper::primary`), and only the first one listed defines the
// strip (`blades/sub_blade.h`).

import type { BladeRole, BladeSpec, HardwareProfile, WS2811DataPin } from './types.js';

export type SaberShape =
  | 'single'
  /** A blade at each end. */
  | 'staff'
  /** A main blade and two short ones. */
  | 'crossguard'
  /** A flat blade with one strip that runs up one edge and back down the other. */
  | 'folded';

export type OtherWiring =
  /** Each extra blade has a data wire to the board. */
  | 'own'
  /** Both side blades side by side on one data wire, so they show the same. */
  | 'shared'
  /** Both side blades on one data wire, one after the other. */
  | 'chained'
  /** On the main blade's wire, before the main blade. */
  | 'before'
  /** Soldered to the main blade's wire: they repeat it, and the board can't tell them apart. */
  | 'copies';

export interface BladeWire {
  dataPin: WS2811DataPin;
  powerPins: readonly string[];
}

export interface SaberLayout {
  shape: SaberShape;
  /** LEDs in the second blade, or in each side blade. */
  otherLeds?: number;
  wiring?: OtherWiring;
  /** The wires of the extra blades. Unset takes the ones that are free. */
  wires?: readonly BladeWire[];
}

export interface CrystalSetup {
  leds: number;
  /** `before`: on the main blade's wire, before the blade. Unset takes a free wire. */
  wire?: BladeWire | 'before';
}

/** What a blade is for, which decides the style it gets. */
export type BladeUse = BladeRole;

export interface SaberBlade {
  use: BladeUse;
  leds: number;
  dataPin: WS2811DataPin;
  powerPins: readonly string[];
  colorOrder?: string;
  /** Its LEDs on a strip it shares with other blades. */
  part?: { first: number; last: number; of: number; reverse?: boolean };
}

/** Data wires on V2 and V3 boards that can drive a blade. */
export const DATA_PINS: readonly WS2811DataPin[] = ['bladePin', 'blade2Pin', 'blade3Pin', 'blade4Pin'];
export const POWER_PINS = [1, 2, 3, 4, 5, 6].map((n) => `bladePowerPin${n}`);

export const MOST_OTHER_LEDS = 300;

/** How each shape can be wired, the usual way first. */
export const WIRINGS: Readonly<Record<SaberShape, readonly OtherWiring[]>> = {
  single: [],
  staff: ['own', 'copies'],
  crossguard: ['own', 'shared', 'chained', 'before', 'copies'],
  folded: [],
};

/** The layout's wiring, or the usual one for its shape. */
export function wiringOf(layout: SaberLayout): OtherWiring | undefined {
  const known = WIRINGS[layout.shape];
  return layout.wiring && known.includes(layout.wiring) ? layout.wiring : known[0];
}

/** How many other blades can look different from the main one, and from each other. */
export function separateBlades(layout: SaberLayout | undefined): number {
  const wiring = layout && wiringOf(layout);
  if (!wiring || wiring === 'copies') return 0;
  return layout!.shape === 'crossguard' && wiring !== 'shared' ? 2 : 1;
}

/** For each blade its number among the second and side blades, from 1. 0 for the main one and other lights. */
export function otherBladeNumbers(blades: readonly Pick<SaberBlade, 'use'>[]): number[] {
  let number = 0;
  return blades.map(({ use }) => (use === 'second' || use === 'side' ? ++number : 0));
}

/** How many data wires of their own the extra blades have. */
export function wiresNeeded(layout: SaberLayout | undefined): number {
  if (!layout) return 0;
  const wiring = wiringOf(layout);
  if (wiring === 'shared' || wiring === 'chained') return 1;
  if (wiring !== 'own') return 0;
  return layout.shape === 'crossguard' ? 2 : 1;
}

/** The next free wires. Two power pads for a full blade, one for a short one, as far as they go. */
function freeWires(count: number, taken: readonly Pick<BladeSpec, 'dataPin' | 'powerPins'>[], pads: number): BladeWire[] {
  const data = DATA_PINS.filter((pin) => !taken.some((b) => b.dataPin === pin));
  const used = new Set(taken.flatMap((b) => b.powerPins));
  // Pads 2 and 3 usually feed the main blade; the next ones are 4 and 5.
  const power = [4, 5, 6, 1, 2, 3].map((n) => `bladePowerPin${n}`).filter((pin) => !used.has(pin));
  return Array.from({ length: count }, (_, i) => ({
    dataPin: data[i] ?? DATA_PINS[DATA_PINS.length - 1]!,
    powerPins: power.splice(0, Math.max(1, Math.min(pads, Math.floor(power.length / (count - i))))),
  }));
}

export interface SaberSetup {
  mainLeds?: number;
  layout?: SaberLayout;
  crystal?: CrystalSetup;
}

/** The wires in use: the maker's, the extra blades' and the crystal's. */
export function saberWires(profile: Pick<HardwareProfile, 'blades'>, { layout, crystal }: SaberSetup): { others: BladeWire[]; crystal: BladeWire | null } {
  const needed = wiresNeeded(layout);
  const pads = layout?.shape === 'staff' || (needed === 1 && layout?.shape === 'crossguard') ? 2 : 1;
  const usual = freeWires(needed, profile.blades, pads);
  const others = usual.map((wire, i) => layout?.wires?.[i] ?? wire);
  if (!crystal || crystal.wire === 'before' || hasCrystal(profile)) return { others, crystal: null };
  const taken = [...profile.blades, ...others.map((w) => ({ ...w, powerPins: [...w.powerPins] }))];
  return { others, crystal: crystal.wire ?? freeWires(1, taken, 1)[0]! };
}

/** The maker's wiring has a crystal chamber already. */
export const hasCrystal = (profile: Pick<HardwareProfile, 'blades'>): boolean => profile.blades.some((b) => b.role === 'crystal');

/** One after the other on one data wire, from the board on. */
function onOneWire(wire: Pick<BladeSpec, 'dataPin' | 'powerPins' | 'colorOrder'>, parts: Array<{ use: BladeUse; leds: number; reverse?: boolean }>): SaberBlade[] {
  const { dataPin, powerPins, colorOrder } = wire;
  const of = parts.reduce((sum, p) => sum + p.leds, 0);
  let first = 0;
  return parts.map(({ use, leds, reverse }) => {
    const part = { first, last: first + leds - 1, of, ...(reverse && { reverse }) };
    first += leds;
    return { use, leds, dataPin, powerPins, ...(colorOrder && { colorOrder }), ...(parts.length > 1 && { part }) };
  });
}

/** Every blade for config.h, the main one first. */
export function saberBlades(profile: Pick<HardwareProfile, 'blades'>, setup: SaberSetup = {}): SaberBlade[] {
  const [main, ...makers] = profile.blades;
  if (!main) return [];
  const { layout, crystal } = setup;
  const mainLeds = setup.mainLeds ?? main.ledCount;
  const wiring = layout && wiringOf(layout);
  const otherLeds = layout?.otherLeds ?? (layout?.shape === 'staff' ? mainLeds : 0);
  const side = { use: 'side' as const, leds: otherLeds };
  const wires = saberWires(profile, setup);
  const known = hasCrystal(profile);

  const strip = onOneWire(main, [
    ...(crystal?.wire === 'before' && !known && crystal.leds > 0 ? [{ use: 'crystal' as const, leds: crystal.leds }] : []),
    ...(layout?.shape === 'crossguard' && wiring === 'before' && otherLeds > 0 ? [side, side] : []),
    { use: 'main', leds: mainLeds },
    ...(layout?.shape === 'folded' ? [{ use: 'main' as const, leds: mainLeds, reverse: true }] : []),
  ]);
  const at = strip.findIndex((b) => b.use === 'main');
  const blades: SaberBlade[] = [strip[at]!, ...strip.filter((_, i) => i !== at)];

  for (const blade of makers) {
    blades.push({ use: blade.role, leds: blade.ledCount, dataPin: blade.dataPin, powerPins: blade.powerPins, colorOrder: blade.colorOrder });
  }
  if (otherLeds > 0) {
    if (layout?.shape === 'staff' && wiring === 'own') blades.push(...onOneWire(spec(wires.others[0]!), [{ use: 'second', leds: otherLeds }]));
    if (layout?.shape === 'crossguard') {
      if (wiring === 'own') for (const wire of wires.others) blades.push(...onOneWire(spec(wire), [side]));
      if (wiring === 'shared') blades.push(...onOneWire(spec(wires.others[0]!), [side]));
      if (wiring === 'chained') blades.push(...onOneWire(spec(wires.others[0]!), [side, side]));
    }
  }
  if (wires.crystal && crystal && crystal.leds > 0) blades.push(...onOneWire(spec(wires.crystal), [{ use: 'crystal', leds: crystal.leds }]));
  return blades;
}

const spec = (wire: BladeWire) => ({ dataPin: wire.dataPin, powerPins: [...wire.powerPins] });

/** `blade2Pin` as people read it on the wiring diagrams. */
export const dataPinName = (pin: string): string => `Data ${/\d/.exec(pin)?.[0] ?? '1'}`;
export const powerPinName = (pin: string): string => `LED ${/\d+/.exec(pin)?.[0] ?? '?'}`;

/** What is wrong with a setup, in plain words. Empty when config.h can be made. */
export function setupProblems(profile: Pick<HardwareProfile, 'blades'>, setup: SaberSetup): string[] {
  const problems: string[] = [];
  const { layout, crystal } = setup;
  const wiring = layout && wiringOf(layout);
  if (layout?.shape === 'crossguard' && !layout.otherLeds && wiring !== 'copies') {
    problems.push('Say how many LEDs each side blade has.');
  }
  const blades = saberBlades(profile, setup);
  const wires = new Map<string, BladeUse>();
  for (const blade of blades) {
    if (blade.part && blade.part.first > 0) continue;
    const before = wires.get(blade.dataPin);
    if (before) problems.push(`${dataPinName(blade.dataPin)} has two things on it: the ${USE_NAMES[before]} and the ${USE_NAMES[blade.use]}. Pick another data wire for one of them.`);
    else wires.set(blade.dataPin, blade.use);
    if (blade.powerPins.length === 0) problems.push(`Pick a power pad for the ${USE_NAMES[blade.use]}.`);
  }
  if (crystal && !hasCrystal(profile) && crystal.leds < 1) problems.push('Say how many LEDs the crystal chamber has.');
  return problems;
}

export const USE_NAMES: Readonly<Record<BladeUse, string>> = {
  main: 'main blade',
  second: 'second blade',
  side: 'side blades',
  crystal: 'crystal chamber',
  accent: 'accent lights',
  pommel: 'pommel light',
};

/** Two strips on one power pad need `SHARED_POWER_PINS`, or one switches the other off. */
export function sharesPower(blades: readonly SaberBlade[]): boolean {
  const seen = new Map<string, string>();
  return blades.some(({ dataPin, powerPins }) =>
    powerPins.some((pin) => {
      const other = seen.get(pin);
      seen.set(pin, dataPin);
      return other !== undefined && other !== dataPin;
    }));
}
