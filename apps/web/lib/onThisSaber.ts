import type { BladeConfig } from '@kyberstation/engine';
import { readWorkingDesign } from '@/hooks/useDesignAutosave';
import { useBladeStore } from '@/stores/bladeStore';

/** Settings of the saber in your hand, not of the look on its blade. */
const SABER_SETTINGS = ['stripType', 'bladeType', 'propFileId', 'gestureDefines'] as const;

/** The open design, or the one from the last visit while none is open yet. */
function openDesign(): BladeConfig {
  const { config } = useBladeStore.getState();
  return config === useBladeStore.getInitialState().config ? readWorkingDesign() ?? config : config;
}

/**
 * Another look for the same saber: it keeps the number of LEDs, the strip and
 * the button layout, which no preset can know.
 */
export function onThisSaber(design: BladeConfig, current: BladeConfig = openDesign()): BladeConfig {
  const next: BladeConfig = { ...design, ledCount: current.ledCount };
  for (const key of SABER_SETTINGS) {
    if (next[key] === undefined && current[key] !== undefined) Object.assign(next, { [key]: current[key] });
  }
  return next;
}
