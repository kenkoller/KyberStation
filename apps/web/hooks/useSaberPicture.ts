import { useMemo } from 'react';
import { useBladeStore } from '@/stores/bladeStore';
import { usePreviewSaberStore } from '@/stores/previewSaberStore';
import { useUIStore } from '@/stores/uiStore';
import { inferBladeInches } from '@/lib/bladeLengths';
import { USUAL_SABER } from '@/lib/blade/previewSaber';
import { bladeStartFor, inchesBehind, placeBlades } from '@/lib/blade/saberLayout';
import { hiltSize } from '@/lib/hilts';
import { useHilt } from '@/lib/hilts/choices';

/** The usual hilt gives way to one the saber's blades fit on. A hilt the user picked stays. */
const HILT_FOR: Record<string, string> = { staff: 'zabrak-staff', crossguard: 'ren-vent' };

/** The saber as the preview draws it, shared by the blade, the LED strip and the graphs. */
export function useSaberPicture() {
  const topology = useBladeStore((s) => s.topology);
  const inches = inferBladeInches(useBladeStore((s) => s.config.ledCount));
  const picked = usePreviewSaberStore((s) => s.hilt);
  const showHilt = useUIStore((s) => s.showHilt);
  const wanted = useUIStore((s) => s.bladeStartFrac);
  const hilt = useHilt(picked === USUAL_SABER.hilt ? HILT_FOR[topology.presetId] ?? picked : picked);

  return useMemo(() => {
    const size = hiltSize(hilt);
    const blades = placeBlades(topology, inches, size);
    /** How far the saber goes the other way from where the main blade starts. */
    const behind = inchesBehind(blades, showHilt ? size?.length ?? 0 : 0);
    return { hilt: showHilt ? hilt : null, hiltInches: size?.length ?? 0, blades, inches, behind, startFrac: bladeStartFor(wanted, behind) };
  }, [topology, inches, hilt, showHilt, wanted]);
}
