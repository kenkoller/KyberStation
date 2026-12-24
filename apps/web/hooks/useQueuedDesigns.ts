import { useMemo } from 'react';
import { queuedDesigns, type NamedDesign } from '@/lib/saberPaths';
import { usePresetListStore } from '@/stores/presetListStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

const NONE: Array<NamedDesign & { id: string }> = [];

/** The presets an export of the active saber carries. Empty when only the open design is left. */
export function useQueuedDesigns(): Array<NamedDesign & { id: string }> {
  const saber = useSaberProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));
  const list = usePresetListStore((s) => s.entries);
  return useMemo(() => queuedDesigns(saber, list) ?? NONE, [saber, list]);
}
