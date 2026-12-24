// What the LEDs of the saber in use draw right now, all blades and the crystal.
// The header of the LED strip and the graphs show the same number.

import type { BladeEngine } from '@kyberstation/engine';
import { saberMilliamps } from '@/lib/batteryEstimate';
import { allLeds, lightsOf, type LightCount } from '@/lib/saberSetup';
import { useBladeStore } from '@/stores/bladeStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { useUIStore } from '@/stores/uiStore';

let source: (() => BladeEngine | null) | null = null;

export function setPowerSource(read: (() => BladeEngine | null) | null): void {
  source = read;
}

function lights(): LightCount {
  const { profiles, activeProfileId } = useSaberProfileStore.getState();
  return lightsOf(profiles.find((p) => p.id === activeProfileId), useBladeStore.getState().config);
}

/** Every LED of the saber in use, all strips counted. */
export const saberLedCount = (): number => allLeds(useBladeStore.getState().topology, lights());

/** In amps, without the board. Null while there is no blade. */
export function liveAmps(): number | null {
  const engine = source?.();
  if (!engine) return null;
  return (saberMilliamps(engine, useBladeStore.getState().config.stripType, lights()) * useUIStore.getState().brightness) / 100_000;
}
