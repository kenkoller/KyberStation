import { useMemo } from 'react';
import { bladeStartFor } from '@/lib/blade/saberLayout';
import { hiltIdFor, saberPicture } from '@/lib/blade/saberPicture';
import { inferBladeInches } from '@/lib/bladeLengths';
import { useHilt } from '@/lib/hilts/choices';
import { useBladeStore } from '@/stores/bladeStore';
import { usePreviewSaberStore } from '@/stores/previewSaberStore';
import { useUIStore } from '@/stores/uiStore';

/** The saber as the preview draws it, shared by the blade, the LED strip and the graphs. */
export function useSaberPicture() {
  const topology = useBladeStore((s) => s.topology);
  const inches = inferBladeInches(useBladeStore((s) => s.config.ledCount));
  const picked = usePreviewSaberStore((s) => s.hilt);
  const showHilt = useUIStore((s) => s.showHilt);
  const wanted = useUIStore((s) => s.bladeStartFrac);
  const hilt = useHilt(hiltIdFor(picked, topology));

  return useMemo(() => {
    const picture = saberPicture(topology, inches, hilt, showHilt);
    return { ...picture, startFrac: bladeStartFor(wanted, picture.behind) };
  }, [topology, inches, hilt, showHilt, wanted]);
}
