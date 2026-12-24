'use client';

// The ignition on the phone's Quick tab: its picture, its name and its time.

import { useBladeStore } from '@/stores/bladeStore';
import { IGNITION_STYLES } from '@/lib/transitionCatalogs';
import { showTransition } from '@/lib/showTransition';
import { QuickTransitionPicker } from './QuickTransitionPicker';
import { IGNITION_ITEMS } from './transitionItems';

// Back-compat alias: test files imported `QUICK_IGNITION_STYLES` as a named
// export before the catalog was extracted. Re-export the canonical list
// under the old name so existing tests keep resolving without a rewrite.
export const QUICK_IGNITION_STYLES = IGNITION_STYLES;

export function QuickIgnitionPicker() {
  const config = useBladeStore((s) => s.config);
  const setIgnition = useBladeStore((s) => s.setIgnition);
  const updateConfig = useBladeStore((s) => s.updateConfig);

  const ms = (config.ignitionMs as number | undefined) ?? 300;

  return (
    <QuickTransitionPicker
      label="Ignition"
      items={IGNITION_ITEMS}
      activeId={config.ignition}
      onSelect={setIgnition}
      ms={ms}
      onChangeMs={(next) => updateConfig({ ignitionMs: next })}
      msTitle="How long the blade takes to light up"
      onShow={() => showTransition('ignition')}
      pickerAriaLabel="Ignition style picker"
    />
  );
}
