import { useEffect, useRef } from 'react';
import type { BladeConfig } from '@kyberstation/engine';
import { useBoardProfile } from '@/hooks/useBoardProfile';
import { stripTypeOf } from '@/lib/bladeCatalogue';
import { onBladesThereAre } from '@/lib/blades';
import { topologyOf } from '@/lib/saberSetup';
import { useBladeStore } from '@/stores/bladeStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

/** The preview has the blades of the saber in use, and follows when that changes. */
export function useSaberShape(): void {
  const saber = useSaberProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));
  const { id, layout } = saber ?? {};
  const { boardId } = useBoardProfile();
  const before = useRef(id);

  useEffect(() => {
    const { config, topology, setTopology } = useBladeStore.getState();
    if (layout || topology.presetId !== 'single') setTopology(topologyOf(layout, config.ledCount));
  }, [layout]);

  // The blade that was being edited may be gone.
  useEffect(() => {
    const { config, setConfig } = useBladeStore.getState();
    const next = onBladesThereAre(config);
    if (next !== config) setConfig(next);
  }, [id, layout, boardId, saber?.hardwareProfileId]);

  // Taking up another saber: the open design goes on its blade.
  useEffect(() => {
    if (before.current === id) return;
    before.current = id;
    const own: Partial<BladeConfig> = {
      ...(saber?.bladeLeds && { ledCount: saber.bladeLeds }),
      ...(saber?.blade?.strips && { stripType: stripTypeOf(saber.blade.strips) }),
    };
    if (Object.keys(own).length > 0) useBladeStore.getState().updateConfig(own);
    // Only when the saber changes, not with every change to it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
}
