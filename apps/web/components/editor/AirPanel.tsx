'use client';

import { useMemo } from 'react';
import type { AirDesign } from '@kyberstation/codegen';
import type { BladeConfig, RGB } from '@kyberstation/engine';
import { AirSettings } from '@/components/air/AirSettings';
import { secondColor } from '@/lib/secondColor';
import { useBladeStore } from '@/stores/bladeStore';

/** The settings of the style that writes in the air, for the blade that is open. */
export function AirPanel({ simple, onChange }: { simple?: boolean; onChange?: (change: Partial<BladeConfig>) => void }) {
  const config = useBladeStore((s) => s.config);
  const update = useBladeStore((s) => s.updateConfig);
  const updateConfig = onChange ?? update;
  // Only the look that is being edited.
  const design = useMemo(() => ({ ...config, phases: undefined, otherBlades: undefined }), [config]);
  const second: RGB = secondColor({ ...config, air: { show: 'words', fill: 'two' } })!.color;
  return (
    <AirSettings air={config.air as AirDesign | undefined} onAir={(air) => updateConfig({ air })} design={design} simple={simple}
      first={config.baseColor} second={second} onFirst={(baseColor) => updateConfig({ baseColor })} onSecond={(gradientEnd) => updateConfig({ gradientEnd })} />
  );
}
