'use client';

// The retraction on the phone's Quick tab: its picture, its name and its time.

import { useBladeStore } from '@/stores/bladeStore';
import { RETRACTION_STYLES } from '@/lib/transitionCatalogs';
import { showTransition } from '@/lib/showTransition';
import { QuickTransitionPicker } from './QuickTransitionPicker';
import { RETRACTION_ITEMS } from './transitionItems';

// Back-compat alias for existing test imports.
export const QUICK_RETRACTION_STYLES = RETRACTION_STYLES;

export function QuickRetractionPicker() {
  const config = useBladeStore((s) => s.config);
  const setRetraction = useBladeStore((s) => s.setRetraction);
  const updateConfig = useBladeStore((s) => s.updateConfig);

  const ms = (config.retractionMs as number | undefined) ?? 500;

  return (
    <QuickTransitionPicker
      label="Retraction"
      items={RETRACTION_ITEMS}
      activeId={config.retraction}
      onSelect={setRetraction}
      ms={ms}
      onChangeMs={(next) => updateConfig({ retractionMs: next })}
      msTitle="How long the blade takes to go out"
      onShow={() => showTransition('retraction')}
      pickerAriaLabel="Retraction style picker"
    />
  );
}
