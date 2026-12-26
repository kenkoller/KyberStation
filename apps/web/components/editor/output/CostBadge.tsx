'use client';

import { useMemo } from 'react';
import type { BladeConfig } from '@kyberstation/engine';
import { costOfPart, kilobytes } from '@/lib/firmwareCost';
import { useBoardProfile } from '@/hooks/useBoardProfile';
import { useBladeStore } from '@/stores/bladeStore';
import { useUIStore } from '@/stores/uiStore';

/** Firmware space one layer, reaction or route takes. `without` makes the design that doesn't have it. */
export function CostBadge({ id, without }: { id: string; without: (config: BladeConfig, id: string) => BladeConfig }) {
  const config = useBladeStore((s) => s.config);
  const editMode = useUIStore((s) => s.editMode);
  const builds = useBoardProfile().boardId.startsWith('proffie');
  const bytes = useMemo(() => (builds && !config.importedRawCode ? costOfPart(config, without(config, id), editMode) : 0), [builds, config, without, id, editMode]);
  if (bytes < 50) return null;
  return (
    <span className="shrink-0 font-mono text-ui-xs tabular-nums text-text-secondary" title="About how much firmware space this takes. Put it on my saber, What it costs, shows the total.">
      {kilobytes(bytes)}
    </span>
  );
}
