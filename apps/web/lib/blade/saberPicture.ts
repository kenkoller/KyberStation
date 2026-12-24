import type { BladeTopology } from '@kyberstation/engine';
import { USUAL_SABER } from '@/lib/blade/previewSaber';
import { inchesBehind, placeBlades } from '@/lib/blade/saberLayout';
import { inferBladeInches } from '@/lib/bladeLengths';
import { hiltSize, type HiltDesign } from '@/lib/hilts';
import { resolveHilt } from '@/lib/hilts/choices';
import { useBladeStore } from '@/stores/bladeStore';
import { usePreviewSaberStore } from '@/stores/previewSaberStore';

/**
 * The usual hilt gives way to one the saber's blades fit on. A hilt the user
 * picked stays. Minimal was the usual one until 0.25, and was saved without
 * anybody picking it.
 */
const HILT_FOR: Record<string, string> = { staff: 'zabrak-staff', crossguard: 'ren-vent' };

export const hiltIdFor = (picked: string, topology: BladeTopology): string =>
  picked === USUAL_SABER.hilt || picked === 'minimal' ? HILT_FOR[topology.presetId] ?? picked : picked;

/** Everything on a saber and where it is, in inches from the point where the main blade starts. */
export function saberPicture(topology: BladeTopology, inches: number, hilt: HiltDesign, showHilt = true) {
  const size = hiltSize(hilt);
  const hiltInches = size?.length ?? 0;
  const blades = placeBlades(topology, inches, size);
  return {
    hilt: showHilt ? hilt : null,
    hiltInches,
    /** Across the picture of the hilt. */
    hiltAcross: size?.picture ?? 0,
    blades,
    inches,
    /** How far the saber goes the other way from there. */
    behind: inchesBehind(blades, showHilt ? hiltInches : 0),
  };
}

/** The user's saber with a main blade of this many LEDs, outside of components. */
export function currentSaberPicture(ledCount: number) {
  const { topology } = useBladeStore.getState();
  const hilt = resolveHilt(hiltIdFor(usePreviewSaberStore.getState().hilt, topology));
  return { topology, ...saberPicture(topology, inferBladeInches(ledCount), hilt) };
}
